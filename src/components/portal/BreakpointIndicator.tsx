"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/context/AuthContext";
import { isAdmin } from "@/lib/auth/permissions";
import { MonitorSmartphone, X } from "lucide-react";

type BreakpointKey = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";

const BREAKPOINT_META: Record<
  BreakpointKey,
  { label: string; range: string; badgeClass: string }
> = {
  xs: {
    label: "xs",
    range: "<640px",
    badgeClass: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  },
  sm: {
    label: "sm",
    range: "640–767px",
    badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  },
  md: {
    label: "md",
    range: "768–1023px",
    badgeClass: "bg-sky-500/20 text-sky-300 border-sky-500/40",
  },
  lg: {
    label: "lg",
    range: "1024–1279px",
    badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  },
  xl: {
    label: "xl",
    range: "1280–1535px",
    badgeClass: "bg-indigo-500/20 text-indigo-300 border-indigo-500/40",
  },
  "2xl": {
    label: "2xl",
    range: "≥1536px",
    badgeClass: "bg-purple-500/20 text-purple-300 border-purple-500/40",
  },
};

function getBreakpoint(width: number): BreakpointKey {
  if (width >= 1536) return "2xl";
  if (width >= 1280) return "xl";
  if (width >= 1024) return "lg";
  if (width >= 768) return "md";
  if (width >= 640) return "sm";
  return "xs";
}

export default function BreakpointIndicator() {
  const { profile, isRealAdmin } = useAuth();
  const allowed = Boolean(isRealAdmin || (profile && isAdmin(profile)));

  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [minimized, setMinimized] = useState(false);

  useEffect(() => {
    if (!allowed) return;
    const update = () => {
      setSize({ width: window.innerWidth, height: window.innerHeight });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [allowed]);

  if (!allowed || !size) return null;

  const bp = getBreakpoint(size.width);
  const meta = BREAKPOINT_META[bp];

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        title={`Breakpoint: ${meta.label} (${size.width}×${size.height}px) — click to expand`}
        className="fixed bottom-3 right-3 z-[90] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-slate-950/90 border border-slate-700/80 shadow-xl backdrop-blur-md text-[10px] font-mono font-bold text-slate-200 hover:border-yellow-400/50 transition cursor-pointer"
      >
        <span className={`px-1.5 py-0.5 rounded border ${meta.badgeClass}`}>
          {meta.label}
        </span>
      </button>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-3 right-3 z-[90] flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/92 border border-slate-700/80 shadow-2xl backdrop-blur-md text-[11px] font-mono text-slate-200 select-none"
    >
      <MonitorSmartphone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      <span className={`px-1.5 py-0.5 rounded border font-bold uppercase ${meta.badgeClass}`}>
        {meta.label}
      </span>
      <span className="text-slate-100 font-semibold">
        {size.width}&times;{size.height}
      </span>
      <span className="hidden sm:inline text-[10px] text-slate-500">
        {meta.range}
      </span>
      <button
        type="button"
        onClick={() => setMinimized(true)}
        aria-label="Minimize breakpoint indicator"
        title="Minimize"
        className="text-slate-500 hover:text-white p-0.5 rounded transition cursor-pointer"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}
