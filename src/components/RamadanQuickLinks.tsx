"use client";

import Link from "next/link";

const links = [
  {
    href: "/excuse-letters",
    label: "Ramadan Fasting & Last Ashra letters",
  },
  {
    href: "/bulletin?category=ramadan",
    label: "Ramadan flyers",
  },
] as const;

export default function RamadanQuickLinks() {
  return (
    <div className="flex flex-wrap gap-2">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
        >
          <span>{link.label}</span>
          <span aria-hidden="true">→</span>
        </Link>
      ))}
    </div>
  );
}
