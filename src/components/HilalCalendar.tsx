"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  WEEKDAYS,
  buildMonth,
  hijriFromDate,
  nextNotable,
  shiftMonth,
  type CalendarCell,
  type DayMark,
  type HijriDate,
} from "@/src/lib/lunar/calendarData";
import {
  hilalProspect,
  monthExpectation,
  moonSummary,
} from "@/src/lib/lunar/hilalWatch";

export default function HilalCalendar() {
  const [now, setNow] = useState<Date | null>(null);
  const [cursor, setCursor] = useState<HijriDate | null>(null);

  useEffect(() => {
    const current = new Date();
    setNow(current);
    setCursor(hijriFromDate(current));
  }, []);

  if (!now || !cursor) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <p className="text-sm text-slate-600">Loading the Hilāl calendar…</p>
      </section>
    );
  }

  const today = hijriFromDate(now);
  const month = buildMonth(cursor.year, cursor.month, {}, now);
  const moon = moonSummary(now);
  const upcoming = nextNotable(now);
  const sighting = hilalProspect(cursor.year, cursor.month);
  const currentExpectation = monthExpectation(today.year, today.month);
  const cursorExpectation = monthExpectation(cursor.year, cursor.month);
  const onCurrentMonth =
    cursor.year === today.year && cursor.month === today.month;
  const monthSummaryItems = summarizeObservances(
    month.observances,
    month.monthName,
  );

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full">
        <p className="w-fit rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-amber-900">
          🌙 Melissa, TX
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900">
          Hilāl Calendar
        </h1>
        <p className="mt-4 text-lg leading-8 text-slate-700">
          Hijri dates start from the Umm al-Qura civil calendar, then apply
          local Hilāl visibility for Melissa. Marked dates highlight Fard
          (obligatory) Ramadan fasting, Sunnah fasts (White Days on the
          13th–15th, Tasu&apos;a &amp; Ashura, and Day of Arafah), and the 5
          days of the year when fasting is prohibited (Eid al-Fitr, Eid al-Adha,
          and the Days of Tashreeq on 11–13 Dhul-Hijjah).
        </p>
        <Link
          href="/ramadan"
          className="mt-6 inline-flex rounded-xl bg-brand-dark px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#24282d]"
        >
          View Full Ramadan Suhoor & Iftar Timetable →
        </Link>
      </div>

      <div className="mt-8 grid items-stretch gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <article className="flex h-full flex-col justify-between rounded-3xl border border-brand-gold bg-brand-dark p-6 text-white shadow-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-gold">
              Tonight
            </p>
            <h2 className="mt-2 text-2xl font-semibold">
              {moon.phaseName} · {moon.illuminationPercent}% Illuminated · Moon
              age {moon.ageDays}d
            </h2>
            {currentExpectation ? (
              <p className="mt-2 text-sm font-medium text-brand-gold/90">
                {currentExpectation}
              </p>
            ) : null}
          </div>
          <p className="mt-4 text-sm leading-6 text-slate-300">
            Computed for 33.2859° N, 96.5728° W.
          </p>
        </article>
        <article className="flex h-full flex-col justify-between rounded-3xl border border-brand-gold bg-white p-6 shadow-sm">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-teal">
                {upcoming ? upcoming.when : "Upcoming"}
              </p>
              {upcoming ? (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${badgeClass(upcoming.kind)}`}
                >
                  {upcoming.ruling}
                </span>
              ) : null}
            </div>
            {upcoming ? (
              <>
                <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                  {upcoming.label}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  {upcoming.hijriLabel} ·{" "}
                  <span className="font-medium text-brand-teal">
                    {upcoming.gregorianLabel}
                  </span>
                </p>
              </>
            ) : (
              <h2 className="mt-2 text-2xl font-semibold text-slate-900">
                No date in the coming year
              </h2>
            )}
          </div>
          {upcoming ? (
            <p className="mt-3 text-xs leading-5 text-slate-600">
              {upcoming.guidance}
            </p>
          ) : null}
        </article>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          className="rounded-full border border-brand-teal px-4 py-2 text-sm font-semibold text-brand-teal transition-all duration-200 hover:border-brand-dark hover:bg-brand-dark hover:text-white"
          onClick={() => setCursor(shiftMonth(cursor.year, cursor.month, -1))}
        >
          ‹ Previous
        </button>
        <div className="flex flex-col items-center gap-1.5 text-center">
          <h2 className="text-2xl font-semibold text-slate-900">
            {month.monthName} {month.year}
          </h2>
          <button
            type="button"
            className="rounded-full bg-brand-teal px-3.5 py-1 text-xs font-semibold text-white shadow-xs transition-all duration-200 hover:bg-brand-dark disabled:cursor-default disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none"
            disabled={onCurrentMonth}
            onClick={() => setCursor(today)}
          >
            Today
          </button>
        </div>
        <button
          type="button"
          className="rounded-full border border-brand-teal px-4 py-2 text-sm font-semibold text-brand-teal transition-all duration-200 hover:border-brand-dark hover:bg-brand-dark hover:text-white"
          onClick={() => setCursor(shiftMonth(cursor.year, cursor.month, 1))}
        >
          Next ›
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
            Sunnah
          </span>
          Recommended Sunnah fast (White Days, Tasu&apos;a)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="rounded-full bg-brand-teal px-2 py-0.5 text-[10px] font-semibold text-white">
            Fard / Sacred
          </span>
          Major Islamic date or Fard fast (Ramadan, Ashura, Arafah, Eid)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="rounded-full bg-brand-dark px-2 py-0.5 text-[10px] font-semibold text-amber-200">
            No fast
          </span>
          Fasting prohibited (Haram) — Eid days &amp; 11–13 Dhul-Hijjah
        </span>
      </div>

      <div className="mt-4 overflow-x-auto">
        <div className="min-w-[42rem] lg:min-w-0">
          <div className="grid grid-cols-7 gap-2">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="px-1 text-center text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                {day}
              </div>
            ))}
            {Array.from({ length: month.leadingBlanks }, (_, index) => (
              <div key={`blank-${index}`} aria-hidden="true" />
            ))}
            {month.cells.map((cell) => {
              const isToday =
                cell.hijri.year === today.year &&
                cell.hijri.month === today.month &&
                cell.hijri.day === today.day;
              return (
                <article
                  key={cell.hijri.day}
                  className={`min-h-28 rounded-2xl border bg-white p-2 transition-all duration-200 ${
                    isToday
                      ? "border-brand-teal ring-2 ring-brand-teal"
                      : "border-slate-200"
                  }`}
                >
                  <p className="text-2xl font-semibold leading-none text-slate-900">
                    {cell.hijri.day}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {cell.gregorianLabel}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {cell.marks.map((mark) => (
                      <span
                        key={mark.label}
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${badgeClass(mark.kind)}`}
                      >
                        {mark.short}
                      </span>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>

      {sighting ? (
        <article className="mt-8 rounded-3xl border border-brand-gold bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-teal">
            Hilāl sighting · 29th evening
          </p>
          <h2 className="mt-2 text-2xl font-semibold text-slate-900">
            {cursorExpectation ?? sighting.rating}
          </h2>
          <p className="mt-1 text-sm text-slate-700">
            {sighting.hijriLabel} · {sighting.gregorianLabel}
          </p>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Fact label="Sunset" value={sighting.sunsetLabel} />
            <Fact label="Moonset" value={sighting.moonsetLabel} />
            <Fact
              label="Lag"
              value={
                sighting.lagMinutes > 0
                  ? `${sighting.lagMinutes} min`
                  : "With or before sunset"
              }
            />
            <Fact
              label="Illumination"
              value={`${sighting.illuminationPercent}%`}
            />
            <Fact label="Best viewing" value={sighting.windowLabel} />
            <Fact
              label="Moon altitude"
              value={`${sighting.altitudeDegrees}°`}
            />
          </dl>
          <p className="mt-5 max-w-3xl text-sm leading-6 text-slate-700">
            Look from about 15 minutes after sunset for roughly 30 minutes. The
            official start of the month follows community shura verification.
            This prospect is for Melissa and is not an announcement.
          </p>
        </article>
      ) : null}

      <div className="mt-8">
        <h2 className="text-2xl font-semibold text-slate-900">This month</h2>
        {monthSummaryItems.length > 0 ? (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {monthSummaryItems.map((item) => (
              <li
                key={item.key}
                className="rounded-2xl border border-brand-gold bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-brand-teal">
                    {item.dateHeading}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {item.marks.map((mark) => (
                      <span
                        key={mark.label}
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badgeClass(mark.kind)}`}
                      >
                        {mark.ruling}
                      </span>
                    ))}
                  </div>
                </div>
                {item.marks.map((mark) => (
                  <div key={mark.label} className="mt-1.5">
                    <p className="font-semibold text-slate-900">{mark.label}</p>
                    <p className="mt-0.5 text-xs leading-5 text-slate-600">
                      {mark.guidance}
                    </p>
                  </div>
                ))}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-slate-600">
            No White Days or sacred dates fall in this month.
          </p>
        )}
      </div>
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 text-base font-semibold text-slate-900">{value}</dd>
    </div>
  );
}

function summarizeObservances(
  observances: CalendarCell[],
  monthName: string,
): { key: string; dateHeading: string; marks: DayMark[] }[] {
  const result: { key: string; dateHeading: string; marks: DayMark[] }[] = [];
  let i = 0;

  while (i < observances.length) {
    const start = observances[i];
    const sig = start.marks.map((m) => m.label).join("|");
    let endIdx = i;

    while (
      endIdx + 1 < observances.length &&
      observances[endIdx + 1].hijri.day === observances[endIdx].hijri.day + 1 &&
      observances[endIdx + 1].marks.map((m) => m.label).join("|") === sig
    ) {
      endIdx += 1;
    }

    const runLength = endIdx - i + 1;
    if (runLength >= 4) {
      const end = observances[endIdx];
      result.push({
        key: `${start.hijri.day}-${end.hijri.day}`,
        dateHeading: `${start.hijri.day}–${end.hijri.day} ${monthName} · ${start.gregorianLabel} – ${end.gregorianLabel}`,
        marks: start.marks,
      });
      i = endIdx + 1;
    } else {
      result.push({
        key: String(start.hijri.day),
        dateHeading: `${start.hijri.day} ${monthName} · ${start.gregorianLabel}`,
        marks: start.marks,
      });
      i += 1;
    }
  }

  return result;
}

function badgeClass(kind: "white-day" | "prohibited" | "sacred") {
  if (kind === "white-day") return "bg-amber-100 text-amber-900";
  if (kind === "prohibited") return "bg-brand-dark text-amber-200";
  return "bg-brand-teal text-white";
}
