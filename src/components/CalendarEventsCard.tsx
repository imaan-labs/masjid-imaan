"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  eventsInWindow,
  nextNotable,
  type CalendarWindowEvent,
  type MarkKind,
  type UpcomingDate,
} from "@/src/lib/lunar/calendarData";

type EventsSnapshot = {
  events: CalendarWindowEvent[];
  nextUp: UpcomingDate | null;
};

function badgeClass(kind: MarkKind) {
  if (kind === "white-day") return "bg-amber-100 text-amber-900";
  if (kind === "prohibited") return "bg-slate-900 text-amber-200";
  return "bg-brand-teal text-white";
}

export default function CalendarEventsCard() {
  const [snapshot, setSnapshot] = useState<EventsSnapshot | null>(null);

  useEffect(() => {
    const now = new Date();
    const events = eventsInWindow(now, 6);
    setSnapshot({
      events,
      nextUp: events.length === 0 ? nextNotable(now) : null,
    });
  }, []);

  return (
    <section
      aria-label="Upcoming Islamic Calendar Events"
      className="rounded-3xl border border-slate-200/80 bg-white p-5 text-slate-900 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-teal">
            Next 7 Days
          </p>
          <h2 className="mt-0.5 text-base font-extrabold tracking-tight text-slate-900">
            Calendar Events &amp; Fasts
          </h2>
        </div>
        <Link
          href="/calendar"
          className="inline-flex shrink-0 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
        >
          Full Hilāl Calendar →
        </Link>
      </div>

      {!snapshot ? (
        <p className="mt-3 text-xs text-slate-500">
          Loading upcoming Islamic dates…
        </p>
      ) : snapshot.events.length > 0 ? (
        <ul className="mt-3 space-y-2.5">
          {snapshot.events.map((event) => (
            <li
              key={event.key}
              className={`rounded-2xl border p-3 ${
                event.isToday
                  ? "border-brand-teal/40 bg-brand-teal/5"
                  : "border-slate-200/80 bg-slate-50/70"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <p className="text-xs font-semibold text-brand-teal">
                  {event.when} · {event.hijriLabel}
                </p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badgeClass(event.kind)}`}
                >
                  {event.ruling}
                </span>
              </div>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {event.label}
              </p>
              <p className="mt-0.5 text-xs leading-5 text-slate-600">
                {event.guidance}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3">
          <p className="text-xs font-medium text-slate-600">
            No special Islamic dates or Sunnah fasts in the next 7 days.
          </p>
          {snapshot.nextUp ? (
            <p className="mt-1.5 text-xs text-slate-700">
              <span className="font-semibold text-brand-teal">Next up:</span>{" "}
              <span className="font-semibold text-slate-900">
                {snapshot.nextUp.label}
              </span>{" "}
              · {snapshot.nextUp.hijriLabel} ({snapshot.nextUp.gregorianLabel})
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}
