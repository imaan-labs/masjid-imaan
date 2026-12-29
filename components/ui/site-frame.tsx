"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Header from "@/components/ui/header";
import Footer from "@/components/ui/footer";
import { DonorboxPopupRoot } from "@/src/components/DonorboxModal";
import { ZeffyPopupRoot } from "@/src/components/ZeffyModal";
import RamadanSeasonBanner from "@/src/components/RamadanSeasonBanner";

export default function SiteFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const studio = pathname.startsWith("/admin");
  const kiosk = pathname === "/kiosk" || pathname === "/kiosk/";
  const bare = studio || kiosk;

  useEffect(() => {
    if (!bare) return;
    const html = document.documentElement;
    const body = document.body;
    const previousHtml = html.style.overflow;
    const previousBody = body.style.overflow;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      html.style.overflow = previousHtml;
      body.style.overflow = previousBody;
    };
  }, [bare]);

  useEffect(() => {
    if (bare) return;
    const hash = window.location.hash.replace(/^#/, "");
    if (hash) {
      const target = document.getElementById(hash);
      if (target) {
        target.scrollIntoView();
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, bare]);

  if (bare) {
    return (
      <div
        className={kiosk ? "bg-slate-50 font-sans text-slate-900" : undefined}
        style={{
          height: "100vh",
          width: "100vw",
          margin: 0,
          padding: 0,
          overflow: "hidden",
        }}
      >
        {children}
      </div>
    );
  }

  return (
    <ZeffyPopupRoot>
      <DonorboxPopupRoot>
        <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-clip bg-gradient-to-b from-slate-100/80 via-white to-slate-50 pb-16 text-slate-900 md:pb-0">
          <Header />
          <RamadanSeasonBanner />
          <div className="flex-1">{children}</div>
          <Footer />
        </div>
      </DonorboxPopupRoot>
    </ZeffyPopupRoot>
  );
}
