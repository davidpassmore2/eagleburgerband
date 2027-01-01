"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/context/AuthContext";
import { isAdmin } from "@/lib/auth/permissions";
import { MonitorSmartphone, X, ChevronUp, ChevronDown } from "lucide-react";

type BreakpointKey = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";

const BREAKPOINT_ORDER: BreakpointKey[] = ["xs", "sm", "md", "lg", "xl", "2xl"];

const BREAKPOINT_META: Record<
  BreakpointKey,
  { label: string; range: string; typical: string; badgeClass: string }
> = {
  xs: {
    label: "xs",
    range: "< 640px",
    typical: "Compact mobile portrait",
    badgeClass: "bg-rose-500/20 text-rose-300 border-rose-500/40",
  },
  sm: {
    label: "sm",
    range: "640px – 767px",
    typical: "Large phone / small tablet",
    badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  },
  md: {
    label: "md",
    range: "768px – 1023px",
    typical: "Tablet portrait",
    badgeClass: "bg-sky-500/20 text-sky-300 border-sky-500/40",
  },
  lg: {
    label: "lg",
    range: "1024px – 1279px",
    typical: "Tablet landscape / laptop",
    badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  },
  xl: {
    label: "xl",
    range: "1280px – 1535px",
    typical: "Standard desktop",
    badgeClass: "bg-indigo-500/20 text-indigo-300 border-indigo-500/40",
  },
  "2xl": {
    label: "2xl",
    range: "≥ 1536px",
    typical: "Wide desktop monitor",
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

interface ViewportMetrics {
  viewportWidth: number;
  viewportHeight: number;
  availableWidth: number;
  sidebarWidth: number;
}

function measureMetrics(measureSidebar: boolean): ViewportMetrics {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  if (!measureSidebar) {
    return {
      viewportWidth,
      viewportHeight,
      availableWidth: viewportWidth,
      sidebarWidth: 0,
    };
  }

  const mainEl = document.querySelector("main");
  const sidebarEl = document.querySelector("aside.portal-sidebar") as HTMLElement | null;

  let sidebarWidth = 0;
  if (sidebarEl) {
    const style = window.getComputedStyle(sidebarEl);
    if (style.display !== "none" && style.position !== "fixed") {
      sidebarWidth = Math.round(sidebarEl.getBoundingClientRect().width);
    }
  }

  const availableWidth =
    mainEl && sidebarWidth > 0
      ? Math.round(mainEl.getBoundingClientRect().width)
      : Math.max(0, viewportWidth - sidebarWidth);

  return { viewportWidth, viewportHeight, availableWidth, sidebarWidth };
}

interface BreakpointIndicatorProps {
  scope?: "portal" | "beta-public";
}

export default function BreakpointIndicator({
  scope = "portal",
}: BreakpointIndicatorProps) {
  const { profile, isRealAdmin } = useAuth();
  const allowed = Boolean(isRealAdmin || (profile && isAdmin(profile)));
  const measureSidebar = scope === "portal";

  const [metrics, setMetrics] = useState<ViewportMetrics | null>(null);
  const [minimized, setMinimized] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!allowed) return;
    const update = () => {
      setMetrics(measureMetrics(measureSidebar));
    };
    update();

    window.addEventListener("resize", update);

    const observers: ResizeObserver[] = [];
    if (measureSidebar && typeof ResizeObserver !== "undefined") {
      const mainEl = document.querySelector("main");
      const sidebarEl = document.querySelector("aside.portal-sidebar");
      const ro = new ResizeObserver(update);
      if (mainEl) ro.observe(mainEl);
      if (sidebarEl) ro.observe(sidebarEl);
      observers.push(ro);
    }

    const onStorage = () => setTimeout(update, 50);
    if (measureSidebar) {
      window.addEventListener("storage", onStorage);
    }

    return () => {
      window.removeEventListener("resize", update);
      if (measureSidebar) {
        window.removeEventListener("storage", onStorage);
      }
      observers.forEach((ro) => ro.disconnect());
    };
  }, [allowed, measureSidebar]);

  if (!allowed || !metrics) return null;

  const { viewportWidth, viewportHeight, availableWidth, sidebarWidth } = metrics;
  const bp = getBreakpoint(availableWidth);
  const vpBp = getBreakpoint(viewportWidth);
  const meta = BREAKPOINT_META[bp];

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        title={`Breakpoint: ${meta.label} (${availableWidth}×${viewportHeight}px) — click to expand`}
        className="fixed bottom-3 right-3 z-[90] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-slate-950/90 border border-slate-700/80 shadow-xl backdrop-blur-md text-[10px] font-mono font-bold text-slate-200 hover:border-yellow-400/50 transition cursor-pointer"
      >
        <span className={`px-1.5 py-0.5 rounded border ${meta.badgeClass}`}>
          {meta.label}
        </span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-3 right-3 z-[90] flex flex-col items-end gap-2 select-none">
      {/* Reference Guide Popover */}
      {showGuide && (
        <div
          role="dialog"
          aria-label="Tailwind Breakpoint Reference Guide"
          className="w-72 rounded-2xl bg-slate-950/95 border border-slate-700/90 shadow-2xl backdrop-blur-md p-3.5 space-y-2.5 text-[11px] font-mono text-slate-200"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div>
              <div className="font-bold text-white text-xs">
                Breakpoint Reference Guide
              </div>
              <div className="text-[10px] text-slate-400">
                {scope === "beta-public" ? "Beta Public Site" : "Portal Workspace"}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              aria-label="Close reference guide"
              className="text-slate-500 hover:text-white p-1 rounded-lg transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1">
            {BREAKPOINT_ORDER.map((key) => {
              const item = BREAKPOINT_META[key];
              const isActive = key === bp;
              return (
                <div
                  key={key}
                  className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border transition ${
                    isActive
                      ? "bg-yellow-400/10 border-yellow-400/40"
                      : "bg-slate-900/50 border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 rounded border font-bold uppercase text-[10px] w-9 text-center shrink-0 ${item.badgeClass}`}
                    >
                      {item.label}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[10px] text-slate-200 font-semibold leading-tight">
                        {item.range}
                      </div>
                      <div className="text-[9px] text-slate-500 truncate">
                        {item.typical}
                      </div>
                    </div>
                  </div>
                  {isActive && (
                    <span className="text-[9px] font-bold uppercase text-yellow-400 shrink-0">
                      Active
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-400 space-y-0.5">
            <div className="flex justify-between">
              <span>Viewport:</span>
              <span className="text-slate-200 font-semibold">
                {vpBp.toUpperCase()} ({viewportWidth}&times;{viewportHeight}px)
              </span>
            </div>
            {sidebarWidth > 0 && (
              <>
                <div className="flex justify-between">
                  <span>Pinned Sidebar:</span>
                  <span className="text-slate-300">&minus;{sidebarWidth}px</span>
                </div>
                <div className="flex justify-between">
                  <span>Available Width:</span>
                  <span className="text-yellow-400 font-bold">
                    {bp.toUpperCase()} ({availableWidth}px)
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Floating Pill Toggle */}
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-slate-950/92 border border-slate-700/80 shadow-2xl backdrop-blur-md text-[11px] font-mono text-slate-200"
      >
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          title={
            showGuide
              ? "Hide breakpoint reference guide"
              : "Show breakpoint reference guide"
          }
          className="flex items-center gap-2 hover:text-white transition cursor-pointer pr-1"
        >
          <MonitorSmartphone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span
            className={`px-1.5 py-0.5 rounded border font-bold uppercase ${meta.badgeClass}`}
          >
            {meta.label}
          </span>
          <span className="text-slate-100 font-semibold">
            {availableWidth}&times;{viewportHeight}
          </span>
          {sidebarWidth > 0 ? (
            <span className="hidden md:inline text-[10px] text-slate-500">
              vw {vpBp} {viewportWidth} &minus; {sidebarWidth}
            </span>
          ) : (
            <span className="hidden sm:inline text-[10px] text-slate-500">
              {meta.range}
            </span>
          )}
          {showGuide ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setShowGuide(false);
            setMinimized(true);
          }}
          aria-label="Minimize breakpoint indicator"
          title="Minimize"
          className="text-slate-500 hover:text-white p-0.5 rounded transition cursor-pointer border-l border-slate-800 pl-1.5"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}
