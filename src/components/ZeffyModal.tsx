"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";

declare module "react" {
  interface ButtonHTMLAttributes<T> {
    "zeffy-form-link"?: string;
  }
}

export const ZEFFY_SCRIPT_SRC =
  "https://zeffy-scripts.s3.ca-central-1.amazonaws.com/embed-form-script.min.js";

const ZEFFY_OPERATIONS_MODAL_URL =
  "https://www.zeffy.com/embed/donation-form/7ee3d4a2-6e81-471d-8255-06f0d1f9be08?modal=true";

export function isZeffyUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const host = new URL(url.trim()).hostname.toLowerCase();
    return host === "zeffy.com" || host.endsWith(".zeffy.com");
  } catch {
    return url.toLowerCase().includes("zeffy.com");
  }
}

export function toZeffyModalUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return ZEFFY_OPERATIONS_MODAL_URL;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host !== "zeffy.com" && !host.endsWith(".zeffy.com")) {
      return trimmed;
    }
    const match = parsed.pathname.match(/\/donation-form\/([^/?#]+)/i);
    if (match?.[1]) {
      parsed.pathname = `/embed/donation-form/${match[1]}`;
    }
    parsed.searchParams.set("modal", "true");
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

function buildIframeSrc(modalUrl: string): string {
  try {
    const parsed = new URL(modalUrl);
    parsed.searchParams.set("cachebust", String(Date.now()));
    return parsed.toString();
  } catch {
    const separator = modalUrl.includes("?") ? "&" : "?";
    return `${modalUrl}${separator}cachebust=${Date.now()}`;
  }
}

type ZeffyContextValue = {
  openZeffy: (url: string) => void;
  closeZeffy: () => void;
};

const ZeffyContext = createContext<ZeffyContextValue | null>(null);

export function useZeffy(): ZeffyContextValue {
  const value = useContext(ZeffyContext);
  if (!value) {
    throw new Error("useZeffy must be used inside ZeffyPopupRoot");
  }
  return value;
}

export function ZeffyPopupRoot({ children }: { children: ReactNode }) {
  const [iframeSrc, setIframeSrc] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const openZeffy = useCallback((url: string) => {
    const modalUrl = toZeffyModalUrl(url);
    setIframeSrc(buildIframeSrc(modalUrl));
  }, []);

  const closeZeffy = useCallback(() => {
    setIframeSrc(null);
  }, []);

  useEffect(() => {
    if (!iframeSrc) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeZeffy();
      }
    };

    const onMessage = (event: MessageEvent) => {
      let fromZeffy = false;
      try {
        const originHost = new URL(event.origin).hostname.toLowerCase();
        fromZeffy =
          originHost === "zeffy.com" || originHost.endsWith(".zeffy.com");
      } catch {
        fromZeffy = false;
      }
      if (!fromZeffy) return;
      if (
        iframeRef.current?.contentWindow &&
        event.source !== iframeRef.current.contentWindow
      ) {
        return;
      }
      const data = event.data as { id?: unknown; close?: unknown } | null;
      if (
        data &&
        typeof data === "object" &&
        data.id === "zeffy-iframe" &&
        data.close === true
      ) {
        closeZeffy();
      }
    };

    document.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("message", onMessage);

    return () => {
      document.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("message", onMessage);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [iframeSrc, closeZeffy]);

  return (
    <ZeffyContext.Provider value={{ openZeffy, closeZeffy }}>
      {children}
      {iframeSrc ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zeffy donation form"
          className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeZeffy();
          }}
        >
          <button
            type="button"
            aria-label="Close Zeffy donation form"
            onClick={closeZeffy}
            className="absolute right-3 top-3 z-[10001] flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-base font-bold text-slate-900 shadow-md transition hover:bg-white"
          >
            ✕
          </button>
          <div className="fixed inset-0 overflow-hidden bg-white shadow-2xl min-[769px]:inset-x-[10%] min-[769px]:inset-y-[5%] min-[769px]:rounded-2xl">
            <div className="flex h-full w-full items-center justify-center text-sm font-medium text-slate-500">
              Loading secure Zeffy donation form…
            </div>
            <iframe
              ref={iframeRef}
              title="Form powered and secured by Zeffy"
              src={iframeSrc}
              allow="payment"
              className="absolute inset-0 h-full w-full border-0"
            />
          </div>
        </div>
      ) : null}
    </ZeffyContext.Provider>
  );
}

export function ZeffyButton({
  href,
  onClick,
  children,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> & {
  href: string;
}) {
  const { openZeffy } = useZeffy();
  const modalUrl = toZeffyModalUrl(href);

  return (
    <button
      type="button"
      zeffy-form-link={modalUrl}
      onClick={(event) => {
        event.stopPropagation();
        onClick?.(event);
        if (!event.defaultPrevented) {
          event.preventDefault();
          openZeffy(modalUrl);
        }
      }}
      {...props}
    >
      {children}
    </button>
  );
}
