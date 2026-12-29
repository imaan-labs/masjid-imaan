"use client";

import { useEffect, useState } from "react";
import { MoonPhase } from "astronomy-engine";
import { hijriFromDate, hijriLabel } from "@/src/lib/lunar/calendarData";
import { monthExpectation, moonSummary } from "@/src/lib/lunar/hilalWatch";

type Snapshot = {
  hijri: string;
  phaseName: string;
  illuminationPercent: number;
  ageDays: number;
  phaseAngle: number;
  expectation: string | null;
};

function moonLitPath(phaseAngle: number) {
  const phase = (((phaseAngle % 360) + 360) % 360) / 360;
  const cx = 20;
  const cy = 20;
  const radius = 16;
  const terminator = Math.abs(Math.cos(phase * Math.PI * 2)) * radius;
  const top = `${cx} ${cy - radius}`;
  const bottom = `${cx} ${cy + radius}`;

  if (terminator < 0.4) {
    const outer = phase <= 0.5 ? 1 : 0;
    return `M ${top} A ${radius} ${radius} 0 0 ${outer} ${bottom} L ${top} Z`;
  }

  if (phase <= 0.5) {
    const sweep = phase < 0.25 ? 0 : 1;
    return `M ${top} A ${radius} ${radius} 0 0 1 ${bottom} A ${terminator} ${radius} 0 0 ${sweep} ${top} Z`;
  }

  const sweep = phase < 0.75 ? 0 : 1;
  return `M ${top} A ${radius} ${radius} 0 0 0 ${bottom} A ${terminator} ${radius} 0 0 ${sweep} ${top} Z`;
}

function MoonDisc({ phaseAngle }: { phaseAngle: number }) {
  return (
    <svg viewBox="0 0 40 40" className="h-12 w-12" aria-hidden="true">
      <circle cx="20" cy="20" r="16" className="fill-brand-teal" />
      <path d={moonLitPath(phaseAngle)} className="fill-brand-gold" />
      <circle
        cx="20"
        cy="20"
        r="16"
        fill="none"
        className="stroke-brand-gold"
        strokeWidth="1"
      />
    </svg>
  );
}

export default function HilalQuickCard() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);

  useEffect(() => {
    const now = new Date();
    const hijriDate = hijriFromDate(now);
    const moon = moonSummary(now);
    setSnapshot({
      hijri: hijriLabel(hijriDate),
      phaseName: moon.phaseName,
      illuminationPercent: moon.illuminationPercent,
      ageDays: moon.ageDays,
      phaseAngle: MoonPhase(now),
      expectation: monthExpectation(hijriDate.year, hijriDate.month),
    });
  }, []);

  return (
    <section
      aria-label="Tonight's Hilāl"
      className="rounded-3xl border border-brand-gold bg-slate-950/95 p-5 text-white shadow-2xl backdrop-blur-xl"
    >
      <div className="flex items-start gap-4">
        <div className="flex shrink-0 flex-col items-center">
          <MoonDisc phaseAngle={snapshot?.phaseAngle ?? 0} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
            Tonight&apos;s Hilāl
          </p>
          <p className="mt-1 text-sm font-bold leading-5 text-white">
            {snapshot?.hijri ?? "Loading the Hijri date…"}
          </p>
          {snapshot ? (
            <p className="mt-0.5 text-xs text-slate-300">
              {snapshot.phaseName} · {snapshot.illuminationPercent}% illuminated
              · Moon age {snapshot.ageDays}d
            </p>
          ) : null}
          {snapshot?.expectation ? (
            <p className="mt-0.5 text-[11px] font-medium text-slate-300">
              {snapshot.expectation}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
