"use client";

import React, { useEffect, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/context/AuthContext";
import PublicAnnouncementBanner from "@/components/public/PublicAnnouncementBanner";
import PublicHeaderNav from "@/components/public/PublicHeaderNav";
import PublicFooter from "@/components/public/PublicFooter";
import BreakpointIndicator from "@/components/portal/BreakpointIndicator";

const EXEMPT_PUBLIC_PATHS = ["/login", "/claim"];

function isExemptPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return EXEMPT_PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
}

function shouldGateBetaPublicSite(): boolean {
  const override = process.env.NEXT_PUBLIC_REQUIRE_PUBLIC_AUTH;
  if (override === "true") return true;
  if (override === "false") return false;

  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase();

  // Production custom domain is always open to the public unless overridden above.
  if (host === "eagleburgerband.com" || host === "www.eagleburgerband.com") {
    return false;
  }

  // Gate beta hostname and deployments pointed at the beta Firebase project.
  if (
    host.startsWith("beta.") ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID === "eagleburger-band-beta"
  ) {
    return true;
  }

  return false;
}

const emptySubscribe = () => () => {};

export default function BetaPublicAuthGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { firebaseUser, loading } = useAuth();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const gateActive = mounted && shouldGateBetaPublicSite();
  const exempt = isExemptPath(pathname);

  useEffect(() => {
    if (!gateActive || exempt || loading || firebaseUser) return;
    const redirectTarget = pathname && pathname !== "/login" ? pathname : "/";
    router.replace(`/login?redirect=${encodeURIComponent(redirectTarget)}`);
  }, [gateActive, exempt, loading, firebaseUser, pathname, router]);

  // Avoid flashing public site content before client mount/auth check when beta env var is set
  const possiblyBeta =
    process.env.NEXT_PUBLIC_REQUIRE_PUBLIC_AUTH === "true" ||
    (process.env.NEXT_PUBLIC_REQUIRE_PUBLIC_AUTH !== "false" &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID === "eagleburger-band-beta");

  if (!mounted && possiblyBeta && !exempt) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-400 text-xs font-mono">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-yellow-400 animate-ping" />
          <span>Checking member access...</span>
        </div>
      </div>
    );
  }

  // Beta gated view: unauthenticated users on /login or /claim see ONLY the login/claim screen
  if (gateActive && !firebaseUser) {
    if (exempt) {
      return (
        <main className="flex-1 flex flex-col justify-center" suppressHydrationWarning>
          {children}
        </main>
      );
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-400 text-xs font-mono">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-yellow-400 animate-ping" />
          <span>{loading ? "Checking member access..." : "Redirecting to sign in..."}</span>
        </div>
      </div>
    );
  }

  // Normal full public site (Production, or authenticated Beta member)
  return (
    <>
      <PublicAnnouncementBanner />
      <PublicHeaderNav />
      <main className="flex-1" suppressHydrationWarning>
        {children}
      </main>
      <PublicFooter />
      {gateActive && <BreakpointIndicator scope="beta-public" />}
    </>
  );
}
