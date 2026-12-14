import {
  addCivilDays,
  civilDateFromInstant,
  resolveHijriDate,
  siteResolveOptions,
  zonedCivilNoon,
  type CivilDate,
  type ResolveHijriDateOptions,
} from "./hijriResolver";

export const TIME_ZONE = "America/Chicago";

export const HIJRI_MONTHS = [
  "Muharram",
  "Safar",
  "Rabi' al-Awwal",
  "Rabi' al-Thani",
  "Jumada al-Awwal",
  "Jumada al-Thani",
  "Rajab",
  "Sha'ban",
  "Ramadan",
  "Shawwal",
  "Dhul-Qadah",
  "Dhul-Hijjah",
] as const;

export const WEEKDAYS = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
] as const;

export type HijriDate = {
  year: number;
  month: number;
  day: number;
};

export type MarkKind = "white-day" | "prohibited" | "sacred";

export type DayMark = {
  kind: MarkKind;
  label: string;
  short: string;
  detail:
    | "Fard fast"
    | "Sunnah fast"
    | "Sacred date"
    | "Prohibited fast"
    | "Eid · Prohibited fast";
  ruling:
    "Fard" | "Sunnah" | "Prohibited" | "Fard · Sunnah" | "Eid · Haram to Fast";
  guidance: string;
};

export type CalendarCell = {
  hijri: HijriDate;
  gregorian: Date;
  gregorianLabel: string;
  weekday: number;
  marks: DayMark[];
};

export type MonthGrid = {
  year: number;
  month: number;
  monthName: string;
  leadingBlanks: number;
  cells: CalendarCell[];
  observances: CalendarCell[];
};

export type UpcomingDate = {
  when: "Today" | "Upcoming";
  label: string;
  detail: DayMark["detail"];
  ruling: DayMark["ruling"];
  kind: MarkKind;
  guidance: string;
  hijriLabel: string;
  gregorianLabel: string;
};

export type CalendarWindowEvent = {
  key: string;
  when: string;
  isToday: boolean;
  label: string;
  ruling: DayMark["ruling"];
  kind: MarkKind;
  guidance: string;
  hijriLabel: string;
  gregorianLabel: string;
};

const gregorianFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

function partValue(
  parts: Intl.DateTimeFormatPart[],
  type: Intl.DateTimeFormatPartTypes,
) {
  return Number(parts.find((part) => part.type === type)?.value);
}

export function chicagoDate(
  year: number,
  month: number,
  day: number,
  hour = 12,
  minute = 0,
) {
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(guess);
  const hourPart = partValue(parts, "hour");
  const asUtc = Date.UTC(
    partValue(parts, "year"),
    partValue(parts, "month") - 1,
    partValue(parts, "day"),
    hourPart === 24 ? 0 : hourPart,
    partValue(parts, "minute"),
    partValue(parts, "second"),
  );
  return new Date(guess.getTime() - (asUtc - guess.getTime()));
}

export function gregorianParts(date: Date) {
  const parts = gregorianFormatter.formatToParts(date);
  return {
    year: partValue(parts, "year"),
    month: partValue(parts, "month"),
    day: partValue(parts, "day"),
  };
}

function resolveOptions(
  extra: ResolveHijriDateOptions = {},
): ResolveHijriDateOptions {
  return siteResolveOptions(extra);
}

export function hijriFromDate(
  date: Date,
  context: ResolveHijriDateOptions = {},
): HijriDate {
  const resolved = resolveHijriDate(
    resolveOptions({
      at: date,
      ...context,
    }),
  );
  return {
    year: resolved.year,
    month: resolved.month,
    day: resolved.day,
  };
}

function hijriFromCivil(
  civil: CivilDate,
  context: ResolveHijriDateOptions = {},
): HijriDate {
  const resolved = resolveHijriDate(
    resolveOptions({
      civilDate: civil,
      offsetAnchorDate: context.offsetAnchorDate ?? civil,
      ...context,
    }),
  );
  return {
    year: resolved.year,
    month: resolved.month,
    day: resolved.day,
  };
}

export function weekdayIndex(date: Date) {
  const name = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    weekday: "short",
  }).format(date);
  const index = WEEKDAYS.indexOf(name as (typeof WEEKDAYS)[number]);
  return index < 0 ? 0 : index;
}

export function gregorianLabel(date: Date, withWeekday = false) {
  return date.toLocaleDateString("en-US", {
    timeZone: TIME_ZONE,
    weekday: withWeekday ? "short" : undefined,
    month: "short",
    day: "numeric",
  });
}

function estimateGregorian(year: number, month: number, day: number) {
  const days = (year - 1) * 354.367 + (month - 1) * 29.5306 + (day - 1);
  return new Date(Date.UTC(622, 6, 19) + days * 86400000);
}

function civilFromEstimate(
  year: number,
  month: number,
  day: number,
): CivilDate {
  const estimate = estimateGregorian(year, month, day);
  return {
    year: estimate.getUTCFullYear(),
    month: estimate.getUTCMonth() + 1,
    day: estimate.getUTCDate(),
  };
}

export function gregorianForHijri(
  year: number,
  month: number,
  day: number,
  context: ResolveHijriDateOptions = {},
) {
  const start = civilFromEstimate(year, month, day);
  for (const span of [8, 28]) {
    for (let delta = -span; delta <= span; delta += 1) {
      const civil = addCivilDays(start, delta);
      const hijri = hijriFromCivil(civil, context);
      if (hijri.year === year && hijri.month === month && hijri.day === day) {
        return zonedCivilNoon(civil, context.timeZone ?? TIME_ZONE);
      }
    }
  }
  return null;
}

export function daysInHijriMonth(
  year: number,
  month: number,
  context: ResolveHijriDateOptions = {},
) {
  return buildMonth(year, month, context).cells.length || 29;
}

export function marksForDay(month: number, day: number): DayMark[] {
  const marks: DayMark[] = [];

  if (month === 1 && day === 9) {
    marks.push({
      kind: "white-day",
      label: "Tasu'a (9th of Muharram)",
      short: "Tasu'a",
      detail: "Sunnah fast",
      ruling: "Sunnah",
      guidance:
        "Sunnah fast recommended to be observed alongside the 10th of Muharram (Day of Ashura).",
    });
  }
  if (month === 1 && day === 10) {
    marks.push({
      kind: "sacred",
      label: "Day of Ashura",
      short: "Ashura",
      detail: "Sunnah fast",
      ruling: "Sunnah",
      guidance:
        "Sunnah fast that expiates the minor sins of the previous year. Recommended to pair with the 9th (Tasu'a) or 11th.",
    });
  }
  if (month === 9 && day === 1) {
    marks.push({
      kind: "sacred",
      label: "Start of Ramadan",
      short: "Ramadan",
      detail: "Fard fast",
      ruling: "Fard",
      guidance:
        "Fard (obligatory): Daily fasting from Fajr to Maghrib begins today and is required throughout Ramadan for every able adult Muslim.",
    });
  } else if (month === 9 && day >= 2 && day <= 20) {
    marks.push({
      kind: "sacred",
      label: "Ramadan Fasting",
      short: "Fard Fast",
      detail: "Fard fast",
      ruling: "Fard",
      guidance:
        "Fard (obligatory): Daily fasting from Fajr to Maghrib is required throughout Ramadan for every able adult Muslim.",
    });
  } else if (month === 9 && day >= 21) {
    marks.push({
      kind: "sacred",
      label: "Last 10 Nights of Ramadan",
      short: "Last 10 · Fard",
      detail: "Fard fast",
      ruling: "Fard · Sunnah",
      guidance:
        "Fard daily fast continues. Sunnah: Increase worship, du'a, and night prayer (Qiyam), especially on odd nights, seeking Laylatul Qadr.",
    });
  }
  if (month === 10 && day === 1) {
    marks.push({
      kind: "sacred",
      label: "Eid al-Fitr",
      short: "Eid · No fast",
      detail: "Eid · Prohibited fast",
      ruling: "Eid · Haram to Fast",
      guidance:
        "Eid prayer and Zakat al-Fitr (due before the prayer). Fasting is strictly prohibited (Haram) on the day of Eid.",
    });
  }
  if (month === 12 && day === 9) {
    marks.push({
      kind: "sacred",
      label: "Day of Arafah",
      short: "Arafah",
      detail: "Sunnah fast",
      ruling: "Sunnah",
      guidance:
        "Sunnah fast (for non-pilgrims) that expiates the minor sins of the previous year and the coming year.",
    });
  }
  if (month === 12 && day === 10) {
    marks.push({
      kind: "sacred",
      label: "Eid al-Adha",
      short: "Eid · No fast",
      detail: "Eid · Prohibited fast",
      ruling: "Eid · Haram to Fast",
      guidance:
        "Eid prayer and Qurbani/Udhiyah (10th–12th/13th). Fasting is strictly prohibited (Haram) on the day of Eid.",
    });
  }
  if (month === 12 && (day === 11 || day === 12 || day === 13)) {
    marks.push({
      kind: "prohibited",
      label:
        day === 13 ? "Days of Tashreeq (Prohibited Fast)" : "Days of Tashreeq",
      short: "No fast",
      detail: "Prohibited fast",
      ruling: "Prohibited",
      guidance:
        day === 13
          ? "Prohibited (Haram) to fast on the 11th, 12th, and 13th of Dhul-Hijjah — days of eating, drinking, and Takbirat. Replaces the first White Day this month."
          : "Prohibited (Haram) to fast on the 11th, 12th, and 13th of Dhul-Hijjah — days of eating, drinking, and remembering Allah (Takbirat).",
    });
    return marks;
  }
  if (month !== 9 && (day === 13 || day === 14 || day === 15)) {
    marks.push({
      kind: "white-day",
      label: "White Day (Ayyam al-Beed)",
      short: "White",
      detail: "Sunnah fast",
      ruling: "Sunnah",
      guidance:
        "Sunnah fast on the 13th, 14th, and 15th of each lunar month (full-moon nights), carrying the reward of fasting the entire year.",
    });
  }

  return marks;
}

function findFirstCivilDayOfHijriMonth(
  year: number,
  month: number,
  context: ResolveHijriDateOptions,
  todayCivil: CivilDate,
): CivilDate | null {
  const todayHijri = hijriFromCivil(todayCivil, {
    ...context,
    offsetAnchorDate: todayCivil,
  });
  const deltaMonths =
    year * 12 + month - (todayHijri.year * 12 + todayHijri.month);
  let cursor = addCivilDays(todayCivil, Math.round(deltaMonths * 29.53058867));

  for (let attempt = 0; attempt < 64; attempt += 1) {
    const landed = hijriFromCivil(cursor, {
      ...context,
      offsetAnchorDate: todayCivil,
    });
    const delta = year * 12 + month - (landed.year * 12 + landed.month);
    if (delta === 0) break;
    cursor = addCivilDays(cursor, delta < 0 ? 12 : -12);
  }

  let probe = hijriFromCivil(cursor, {
    ...context,
    offsetAnchorDate: todayCivil,
  });
  if (probe.year !== year || probe.month !== month) {
    cursor = addCivilDays(
      todayCivil,
      Math.round(deltaMonths * 29.53058867) - 20,
    );
    for (let i = 0; i < 80; i += 1) {
      probe = hijriFromCivil(cursor, {
        ...context,
        offsetAnchorDate: todayCivil,
      });
      if (probe.year === year && probe.month === month) break;
      cursor = addCivilDays(cursor, 1);
    }
  }

  probe = hijriFromCivil(cursor, {
    ...context,
    offsetAnchorDate: todayCivil,
  });
  if (probe.year !== year || probe.month !== month) return null;

  for (let guard = 0; guard < 40; guard += 1) {
    const prev = addCivilDays(cursor, -1);
    const prevHijri = hijriFromCivil(prev, {
      ...context,
      offsetAnchorDate: todayCivil,
    });
    if (prevHijri.year !== year || prevHijri.month !== month) break;
    cursor = prev;
  }
  return cursor;
}

export function buildMonth(
  year: number,
  month: number,
  context: ResolveHijriDateOptions = {},
  today: Date = new Date(),
): MonthGrid {
  const timeZone = context.timeZone ?? TIME_ZONE;
  const todayCivil =
    context.offsetAnchorDate ?? civilDateFromInstant(today, timeZone);
  const first = findFirstCivilDayOfHijriMonth(year, month, context, todayCivil);
  const cells: CalendarCell[] = [];
  if (first) {
    let cursor = first;
    for (let i = 0; i < 32; i += 1) {
      const hijri = hijriFromCivil(cursor, {
        ...context,
        offsetAnchorDate: todayCivil,
      });
      if (hijri.year !== year || hijri.month !== month) {
        if (cells.length > 0) break;
        cursor = addCivilDays(cursor, 1);
        continue;
      }
      const gregorian = zonedCivilNoon(cursor, timeZone);
      cells.push({
        hijri,
        gregorian,
        gregorianLabel: gregorianLabel(gregorian),
        weekday: weekdayIndex(gregorian),
        marks: marksForDay(hijri.month, hijri.day),
      });
      cursor = addCivilDays(cursor, 1);
    }
    cells.sort((a, b) => a.hijri.day - b.hijri.day);
  }
  return {
    year,
    month,
    monthName: HIJRI_MONTHS[month - 1] ?? "",
    leadingBlanks: cells[0]?.weekday ?? 0,
    cells,
    observances: cells.filter((cell) => cell.marks.length > 0),
  };
}

export function shiftMonth(
  year: number,
  month: number,
  delta: number,
): HijriDate {
  const index = year * 12 + (month - 1) + delta;
  const monthIndex = ((index % 12) + 12) % 12;
  return {
    year: Math.floor(index / 12),
    month: monthIndex + 1,
    day: 1,
  };
}

export function hijriLabel(date: HijriDate) {
  return `${date.day} ${HIJRI_MONTHS[date.month - 1]} ${date.year}`;
}

function nextMarked(
  from: Date,
  match: (mark: DayMark) => boolean,
): UpcomingDate | null {
  const start = civilDateFromInstant(from, TIME_ZONE);
  for (let offset = 0; offset < 370; offset += 1) {
    const civil = addCivilDays(start, offset);
    const noon = zonedCivilNoon(civil, TIME_ZONE);
    const hijri = hijriFromCivil(civil);
    const mark = marksForDay(hijri.month, hijri.day).find(match);
    if (!mark) continue;
    return {
      when: offset === 0 ? "Today" : "Upcoming",
      label: mark.label,
      detail: mark.detail,
      ruling: mark.ruling,
      kind: mark.kind,
      guidance: mark.guidance,
      hijriLabel: hijriLabel(hijri),
      gregorianLabel: gregorianLabel(noon, true),
    };
  }
  return null;
}

export function nextNotable(from: Date): UpcomingDate | null {
  return nextMarked(from, (mark) => mark.kind !== "prohibited");
}

export function nextSunnahFast(from: Date): UpcomingDate | null {
  return nextMarked(from, (mark) => mark.detail === "Sunnah fast");
}

export function eventsInWindow(
  from: Date,
  daysAhead = 6,
): CalendarWindowEvent[] {
  const start = civilDateFromInstant(from, TIME_ZONE);
  const events: CalendarWindowEvent[] = [];

  for (let offset = 0; offset <= daysAhead; offset += 1) {
    const civil = addCivilDays(start, offset);
    const noon = zonedCivilNoon(civil, TIME_ZONE);
    const hijri = hijriFromCivil(civil);
    const marks = marksForDay(hijri.month, hijri.day);
    const greg = gregorianLabel(noon, true);
    const when = offset === 0 ? "Today" : offset === 1 ? "Tomorrow" : greg;

    for (const mark of marks) {
      let label = mark.label;
      if (mark.label.startsWith("White Day")) {
        const ordinal =
          hijri.day === 13
            ? "1st"
            : hijri.day === 14
              ? "2nd"
              : hijri.day === 15
                ? "3rd"
                : "";
        label = ordinal ? `${ordinal} ${mark.label}` : mark.label;
      }

      events.push({
        key: `${hijri.year}-${hijri.month}-${hijri.day}-${mark.label}`,
        when,
        isToday: offset === 0,
        label,
        ruling: mark.ruling,
        kind: mark.kind,
        guidance: mark.guidance,
        hijriLabel: hijriLabel(hijri),
        gregorianLabel: greg,
      });
    }
  }

  return events;
}
