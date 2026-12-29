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
  "--disp-bg": "#f7f7f5",
  "--disp-card": "#ffffff",
  "--disp-card-soft": "rgba(247, 247, 245, 0.92)",
  "--disp-card-border": "rgba(212, 163, 115, 0.85)",
  "--disp-subcard": "#f4f4f1",
  "--disp-subcard-border": "rgba(226, 224, 218, 0.95)",
  "--disp-text": "#17191c",
  "--disp-text-secondary": "#475059",
  "--disp-text-muted": "#646d75",
  "--disp-accent": "#2e6575",
  "--disp-accent-soft": "rgba(46, 101, 117, 0.1)",
  "--disp-accent-border": "rgba(46, 101, 117, 0.22)",
  "--disp-accent-text": "#2e6575",
  "--disp-anchor": "#17191c",
  "--disp-anchor-soft": "rgba(255, 255, 255, 0.06)",
  "--disp-anchor-border": "#2c3136",
  "--disp-footer-bg": "rgba(255, 255, 255, 0.94)",
  "--disp-flyer-frame-bg": "rgba(244, 244, 241, 0.8)",
  "--disp-flyer-frame-border": "rgba(226, 224, 218, 0.8)",
  "--disp-pill-bg": "#f2f1ed",
  "--disp-pill-border": "#e2e0da",
  "--disp-pill-text": "#374151",
  "--disp-deadline-bg": "#fef3c7",
  "--disp-deadline-text": "#78350f",
  "--disp-remaining": "#b91c1c",
  "--disp-progress-track": "#e2e0da",
  "--disp-edge-bg": "rgba(255, 255, 255, 0.78)",
  "--disp-edge-text": "#374151",
  "--disp-backdrop": "rgba(23, 25, 28, 0.55)",
  "--disp-qr-pad": "#ffffff",
  "--disp-qr-pad-border": "rgba(226, 224, 218, 0.95)",
  "--disp-cta-bg": "#2e6575",
  "--disp-cta-text": "#ffffff",
  "--disp-callout-bg": "rgba(46, 101, 117, 0.1)",
  "--disp-callout-border": "rgba(46, 101, 117, 0.22)",
  "--disp-callout-kicker": "#2e6575",
  "--disp-callout-text": "#17191c",
};

const NIGHT_VARS: Record<string, string> = {
  "--disp-bg": "#101214",
  "--disp-card": "#17191c",
  "--disp-card-soft": "rgba(16, 18, 20, 0.86)",
  "--disp-card-border": "#2c3136",
  "--disp-subcard": "#101214",
  "--disp-subcard-border": "#343940",
  "--disp-text": "#f8fafc",
  "--disp-text-secondary": "#d1d5db",
  "--disp-text-muted": "#9ca3af",
  "--disp-accent": "#d4a373",
  "--disp-accent-soft": "rgba(212, 163, 115, 0.14)",
  "--disp-accent-border": "rgba(212, 163, 115, 0.35)",
  "--disp-accent-text": "#d4a373",
  "--disp-anchor": "#17191c",
  "--disp-anchor-soft": "rgba(255, 255, 255, 0.05)",
  "--disp-anchor-border": "#2c3136",
  "--disp-footer-bg": "rgba(23, 25, 28, 0.94)",
  "--disp-flyer-frame-bg": "rgba(16, 18, 20, 0.72)",
  "--disp-flyer-frame-border": "#2c3136",
  "--disp-pill-bg": "rgba(255, 255, 255, 0.08)",
  "--disp-pill-border": "rgba(255, 255, 255, 0.14)",
  "--disp-pill-text": "#e5e7eb",
  "--disp-deadline-bg": "rgba(212, 163, 115, 0.18)",
  "--disp-deadline-text": "#fde68a",
  "--disp-remaining": "#fca5a5",
  "--disp-progress-track": "rgba(255, 255, 255, 0.14)",
  "--disp-edge-bg": "rgba(23, 25, 28, 0.82)",
  "--disp-edge-text": "#f8fafc",
  "--disp-backdrop": "rgba(0, 0, 0, 0.65)",
  "--disp-qr-pad": "#ffffff",
  "--disp-qr-pad-border": "rgba(255, 255, 255, 0.18)",
  "--disp-cta-bg": "#d4a373",
  "--disp-cta-text": "#101214",
  "--disp-callout-bg": "rgba(212, 163, 115, 0.1)",
  "--disp-callout-border": "rgba(212, 163, 115, 0.3)",
  "--disp-callout-kicker": "#d4a373",
  "--disp-callout-text": "#f8fafc",
};

export function displayThemeVars(mode: DisplayThemeMode): CSSProperties {
  return (mode === "day" ? DAY_VARS : NIGHT_VARS) as CSSProperties;
}
