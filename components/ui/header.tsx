"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import Logo from "@/public/images/logo.png";
import MobileMenu from "./mobile-menu";
import TopBar from "@/src/components/TopBar";
import { scrollToHomeSection } from "@/src/lib/browser";

const moreLinks = [
  { href: "/prayer-times", label: "Prayer" },
  { href: "/prayer-times#jumuah", label: "Jumu'ah" },
  { href: "/#aalim-sessions", label: "Classes" },
  { href: "/gallery", label: "Photo Gallery" },
];

const bottomLinks = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/bulletin", label: "Bulletin", icon: "bulletin" },
  { href: "/ramadan", label: "Ramadan", icon: "ramadan" },
  { href: "/calendar", label: "Hilāl", icon: "calendar" },
  { href: "/excuse-letters", label: "Letters", icon: "letters" },
] as const;

export default function Header() {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const pathname = usePathname();

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!moreRef.current?.contains(event.target as Node)) setMoreOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [moreOpen]);

  return (
    <>
      <TopBar />
      <header className="sticky top-0 z-50 text-slate-900 print:hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 border-b border-slate-200 bg-white/90 shadow-sm backdrop-blur-md transition-all duration-300"
        />
        <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-6">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2.5 transition-all duration-200 hover:opacity-90 sm:gap-3"
          >
            <Image
              src={Logo}
              alt=""
              priority
              className="h-10 w-auto shrink-0 sm:h-11"
              style={{ width: "auto" }}
            />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[16px] font-bold text-slate-900 sm:text-[18px]">
                Imaan Masjid
              </span>
              <span className="block text-[11px] font-medium text-slate-500 sm:text-xs">
                Melissa, TX
              </span>
            </span>
          </Link>

          <nav
            className="hidden items-center gap-1 md:flex"
            aria-label="Primary"
          >
            <Link
              href="/"
              className="rounded-xl px-3.5 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Home
            </Link>
            <Link
              href="/bulletin"
              className="rounded-xl px-3.5 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Bulletin
            </Link>
            <Link
              href="/ramadan"
              className="rounded-xl px-3.5 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Ramadan
            </Link>
            <Link
              href="/calendar"
              className="rounded-xl px-3.5 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Hilāl Calendar
            </Link>
            <Link
              href="/excuse-letters"
              className="rounded-xl px-3.5 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Excuse Letters
            </Link>
            <Link
              href="/#contact"
              className="rounded-xl px-3.5 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Contact
            </Link>
            <div className="relative" ref={moreRef}>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                aria-expanded={moreOpen}
                aria-controls={menuId}
                onClick={() => setMoreOpen((current) => !current)}
              >
                More
                <svg className="h-4 w-4" viewBox="0 0 20 20" aria-hidden="true">
                  <path
                    d="M5 7.5l5 5 5-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
              {moreOpen ? (
                <div
                  id={menuId}
                  role="menu"
                  className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-slate-200/80 bg-white p-2 shadow-md"
                >
                  {moreLinks.map((item) => (
                    <Link
                      key={item.href}
                      role="menuitem"
                      href={item.href}
                      className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-900 transition-all duration-200 hover:bg-slate-50"
                      onClick={() => setMoreOpen(false)}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              href="/#donate"
              onClick={(event) =>
                scrollToHomeSection(event, "donate", pathname)
              }
              className="inline-flex shrink-0 whitespace-nowrap rounded-xl bg-brand-dark px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#24282d] sm:px-5 sm:text-sm"
            >
              Ways to Give
            </Link>
            <MobileMenu />
          </div>
        </div>
      </header>

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur print:hidden md:hidden"
        aria-label="Quick"
      >
        <ul className="grid grid-cols-5">
          {bottomLinks.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-semibold ${
                    active ? "text-brand-teal" : "text-slate-600"
                  }`}
                >
                  <BarIcon name={item.icon} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

function BarIcon({
  name,
}: {
  name: "home" | "bulletin" | "calendar" | "ramadan" | "letters";
}) {
  const common = "h-5 w-5";
  if (name === "home") {
    return (
      <svg className={common} viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (name === "bulletin") {
    return (
      <svg className={common} viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M7 4.5h7.5L19 9v10.5H7z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M14 4.5V9h5M9 13h7M9 16.5h5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (name === "ramadan") {
    return (
      <svg className={common} viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M15.5 4.5a7 7 0 1 0 0 15 8.5 8.5 0 0 1 0-15z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (name === "calendar") {
    return (
      <svg className={common} viewBox="0 0 24 24" aria-hidden="true">
        <rect
          x="4"
          y="5.5"
          width="16"
          height="14"
          rx="2"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M8 3.5v4M16 3.5v4M4 10h16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg className={common} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M7 3.5h7.2L18.5 8v12.5H7z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M14 3.5V8h4.5M9.5 12.5h5M9.5 16h3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
