import type { CSSProperties } from "react";

export type DisplayThemeMode = "day" | "night";

/**
 * Returns "day" between sunrise (inclusive) and sunset (exclusive),
 * and "night" otherwise.
 */
export function getDisplayThemeMode(
  now: Date,
  sunrise: Date,
  sunset: Date,
): DisplayThemeMode {
  const nowMs = now.getTime();
  return nowMs >= sunrise.getTime() && nowMs < sunset.getTime()
    ? "day"
    : "night";
}

/**
 * Optional URL override (`?theme=day` or `?theme=night`) for previewing
 * both display modes without waiting for sunrise or sunset.
 */
export function readDisplayThemeOverride(): DisplayThemeMode | null {
  if (typeof window === "undefined") return null;
  const param = new URLSearchParams(window.location.search)
    .get("theme")
    ?.trim()
    .toLowerCase();
  if (param === "day" || param === "night") return param;
  return null;
}

const DAY_VARS: Record<string, string> = {
  "--disp-bg": "#f7f9fb",
  "--disp-card": "#ffffff",
  "--disp-card-soft": "rgba(248, 250, 252, 0.92)",
  "--disp-card-border": "rgba(226, 232, 240, 0.9)",
  "--disp-subcard": "#f8fafc",
  "--disp-subcard-border": "rgba(226, 232, 240, 0.9)",
  "--disp-text": "#0f172a",
  "--disp-text-secondary": "#475569",
  "--disp-text-muted": "#64748b",
  "--disp-accent": "#2e6575",
  "--disp-accent-soft": "rgba(46, 101, 117, 0.1)",
  "--disp-accent-border": "rgba(46, 101, 117, 0.22)",
  "--disp-accent-text": "#2e6575",
  "--disp-anchor": "#0f2432",
  "--disp-anchor-soft": "rgba(15, 23, 42, 0.78)",
  "--disp-anchor-border": "#1e293b",
  "--disp-footer-bg": "rgba(255, 255, 255, 0.92)",
  "--disp-flyer-frame-bg": "rgba(241, 245, 249, 0.75)",
  "--disp-flyer-frame-border": "rgba(226, 232, 240, 0.7)",
  "--disp-pill-bg": "#f1f5f9",
  "--disp-pill-border": "#e2e8f0",
  "--disp-pill-text": "#334155",
  "--disp-deadline-bg": "#fef3c7",
  "--disp-deadline-text": "#78350f",
  "--disp-remaining": "#b91c1c",
  "--disp-progress-track": "#e2e8f0",
  "--disp-edge-bg": "rgba(255, 255, 255, 0.75)",
  "--disp-edge-text": "#334155",
  "--disp-backdrop": "rgba(15, 23, 42, 0.45)",
  "--disp-qr-pad": "#ffffff",
  "--disp-qr-pad-border": "rgba(226, 232, 240, 0.9)",
  "--disp-cta-bg": "#2e6575",
  "--disp-cta-text": "#ffffff",
  "--disp-callout-bg": "rgba(46, 101, 117, 0.1)",
  "--disp-callout-border": "rgba(46, 101, 117, 0.22)",
  "--disp-callout-kicker": "#2e6575",
  "--disp-callout-text": "#0f172a",
};

const NIGHT_VARS: Record<string, string> = {
  "--disp-bg": "#0b1924",
  "--disp-card": "#0f2432",
  "--disp-card-soft": "rgba(11, 25, 36, 0.82)",
  "--disp-card-border": "#1e3a4f",
  "--disp-subcard": "#0b1924",
  "--disp-subcard-border": "#29485f",
  "--disp-text": "#f8fafc",
  "--disp-text-secondary": "#cbd5e1",
  "--disp-text-muted": "#94a3b8",
  "--disp-accent": "#d4a373",
  "--disp-accent-soft": "rgba(212, 163, 115, 0.14)",
  "--disp-accent-border": "rgba(212, 163, 115, 0.35)",
  "--disp-accent-text": "#d4a373",
  "--disp-anchor": "#0f2432",
  "--disp-anchor-soft": "rgba(11, 25, 36, 0.72)",
  "--disp-anchor-border": "#1e3a4f",
  "--disp-footer-bg": "rgba(15, 36, 50, 0.92)",
  "--disp-flyer-frame-bg": "rgba(11, 25, 36, 0.72)",
  "--disp-flyer-frame-border": "#1e3a4f",
  "--disp-pill-bg": "rgba(255, 255, 255, 0.08)",
  "--disp-pill-border": "rgba(255, 255, 255, 0.14)",
  "--disp-pill-text": "#e2e8f0",
  "--disp-deadline-bg": "rgba(212, 163, 115, 0.18)",
  "--disp-deadline-text": "#fde68a",
  "--disp-remaining": "#fca5a5",
  "--disp-progress-track": "rgba(255, 255, 255, 0.14)",
  "--disp-edge-bg": "rgba(15, 36, 50, 0.78)",
  "--disp-edge-text": "#f8fafc",
  "--disp-backdrop": "rgba(0, 0, 0, 0.65)",
  "--disp-qr-pad": "#ffffff",
  "--disp-qr-pad-border": "rgba(255, 255, 255, 0.18)",
  "--disp-cta-bg": "#d4a373",
  "--disp-cta-text": "#0b1924",
  "--disp-callout-bg": "rgba(212, 163, 115, 0.1)",
  "--disp-callout-border": "rgba(212, 163, 115, 0.3)",
  "--disp-callout-kicker": "#d4a373",
  "--disp-callout-text": "#f8fafc",
};

export function displayThemeVars(mode: DisplayThemeMode): CSSProperties {
  return (mode === "day" ? DAY_VARS : NIGHT_VARS) as CSSProperties;
}
