"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { DONORBOX_EMBED_URL } from "@/src/lib/sanity";

declare global {
  interface Window {
    donorbox?: {
      resizeDonationWidget?: (target?: string | HTMLIFrameElement) => void;
    };
  }
}

type DonorboxContextValue = {
  openDonorbox: () => void;
  closeDonorbox: () => void;
};

const DonorboxContext = createContext<DonorboxContextValue | null>(null);

export function useDonorbox(): DonorboxContextValue {
  const value = useContext(DonorboxContext);
  if (!value) {
    throw new Error("useDonorbox must be used inside DonorboxPopupRoot");
  }
  return value;
}

export function DonorboxPopupRoot({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [donorboxHeight, setDonorboxHeight] = useState(900);
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const donorboxRef = useRef<HTMLIFrameElement>(null);

  const openDonorbox = useCallback(() => {
    setOpen(true);
  }, []);

  const closeDonorbox = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeDonorbox();
      }
    };

    document.addEventListener("keydown", onKeyDown, { capture: true });
    return () => {
      document.removeEventListener("keydown", onKeyDown, { capture: true });
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [open, closeDonorbox]);

  useEffect(() => {
    if (!open) return;

    const ensureWidget = () => {
      if (document.querySelector('script[data-donorbox-widget="1"]')) return;
      const script = document.createElement("script");
      script.src = "https://donorbox.org/widget.js";
      script.async = true;
      script.dataset.donorboxWidget = "1";
      document.body.appendChild(script);
    };

    const requestResize = () => {
      const frame = donorboxRef.current;
      if (!frame?.contentWindow) return;
      frame.contentWindow.postMessage({ action: "please-resize-me" }, "*");
      window.donorbox?.resizeDonationWidget?.(frame);
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== "https://donorbox.org") return;
      if (event.source !== donorboxRef.current?.contentWindow) return;
      const data = event.data as { height?: unknown } | null;
      const height = Number.parseInt(String(data?.height ?? ""), 10);
      if (!Number.isFinite(height) || height < 200 || height > 5000) return;
      setDonorboxHeight(height + 3);
    };

    ensureWidget();
    window.addEventListener("message", onMessage);
    const timers = [80, 400, 1200, 2500].map((ms) =>
      window.setTimeout(requestResize, ms),
    );
    return () => {
      window.removeEventListener("message", onMessage);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [open]);

  return (
    <DonorboxContext.Provider value={{ openDonorbox, closeDonorbox }}>
      {children}
      {open ? (
        <div className="fixed inset-0 z-[10000] flex items-end justify-center p-3 sm:items-center sm:p-6">
          <button
            type="button"
            aria-label="Close Donorbox donation form"
            className="absolute inset-0 bg-brand-dark/70"
            onClick={closeDonorbox}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="relative flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <div>
                <h2 id={titleId} className="text-base font-bold text-slate-900">
                  Quick Donate · Donorbox
                </h2>
                <p className="text-xs text-slate-500">
                  Card, ACH, or monthly support for Operations or Property
                  Acquisition
                </p>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={closeDonorbox}
                className="shrink-0 rounded-xl px-3 py-1.5 text-sm font-semibold text-slate-700 transition-all duration-200 hover:bg-slate-100"
              >
                ✕ Close
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto bg-brand-bg p-3 sm:p-4">
              <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
                <iframe
                  ref={donorboxRef}
                  name="donorbox"
                  title="Donate to Imaan Masjid on Donorbox"
                  src={DONORBOX_EMBED_URL}
                  allow="payment"
                  scrolling="no"
                  className="mx-auto block w-full max-w-[480px] border-0 bg-white"
                  style={{
                    height: donorboxHeight,
                    maxHeight: "none",
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </DonorboxContext.Provider>
  );
}

export function DonorboxButton({
  onClick,
  children,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type">) {
  const { openDonorbox } = useDonorbox();

  return (
    <button
      type="button"
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          openDonorbox();
        }
      }}
      {...props}
    >
      {children}
    </button>
  );
}
