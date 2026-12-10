import { MELISSA } from "@/src/lib/melissa";
import {
  forecastCrescentVisibility,
  isNakedEyeVisibilityZone,
  type VisibilityZone,
} from "./odehVisibility";

export type HijriReckoningMethod = "LOCAL_VISIBILITY" | "CALCULATED_TABULAR";

export type CivilDate = {
  year: number;
  month: number;
  day: number;
};

export type HijriYmd = {
  year: number;
  month: number;
  day: number;
};

export type ResolvedHijriDate = HijriYmd & {
  needsSightingCorrectionWarning: boolean;
  unadjusted29thVisibilityZone: VisibilityZone | null;
  autoIstikmalApplied: boolean;
  baselineMonthKey: string;
};

export type ResolveHijriDateOptions = {
  at?: Date;
  civilDate?: CivilDate;
  timeZone?: string;
  latitude?: number;
  longitude?: number;
  manualOffsetDays?: number;
  method?: HijriReckoningMethod;
  offsetBaseMonthKey?: string;
  offsetAnchorDate?: CivilDate;
};

export const SITE_HIJRI_CONTEXT = {
  latitude: MELISSA.lat,
  longitude: MELISSA.lng,
  timeZone: MELISSA.timeZone,
  method: "LOCAL_VISIBILITY" as const,
};

const OFFSET_STORAGE_KEY = "imaan-hijri-offset";
const TABULAR_CACHE_LIMIT = 512;
const tabularCache = new Map<string, HijriYmd>();
const VISIBILITY_CACHE_LIMIT = 64;
const visibilityCache = new Map<string, VisibilityZone>();

let utcUmmAlQuraFmt: Intl.DateTimeFormat | null = null;
function utcUmmAlQuraFormatter() {
  if (!utcUmmAlQuraFmt) {
    utcUmmAlQuraFmt = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
      timeZone: "UTC",
      day: "numeric",
      month: "numeric",
      year: "numeric",
    });
  }
  return utcUmmAlQuraFmt;
}

export function clampHijriOffsetDays(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-2, Math.min(2, Math.trunc(value)));
}

export function civilDateKey(civil: CivilDate) {
  return `${civil.year}-${String(civil.month).padStart(2, "0")}-${String(civil.day).padStart(2, "0")}`;
}

export function civilDateFromInstant(date: Date, timeZone: string): CivilDate {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)) {
    return { year, month, day };
  }
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

export function addCivilDays(civil: CivilDate, deltaDays: number): CivilDate {
  const shifted = new Date(
    Date.UTC(civil.year, civil.month - 1, civil.day + deltaDays, 12, 0, 0),
  );
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

export function sameCivilDate(a: CivilDate, b: CivilDate) {
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

export function nextHijriMonth(year: number, month: number) {
  return month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
}

export function previousHijriMonth(year: number, month: number) {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

export function hijriMonthKey(year: number, month: number) {
  return `${year}-${month}`;
}

export function parseHijriMonthKey(key: string) {
  const parts = key.split("-");
  if (parts.length !== 2) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return null;
  }
  return { year, month };
}

export function tabularHijriFromCivil(civil: CivilDate): HijriYmd | null {
  const key = civilDateKey(civil);
  const cached = tabularCache.get(key);
  if (cached) return cached;

  const utcNoon = new Date(
    Date.UTC(civil.year, civil.month - 1, civil.day, 12, 0, 0),
  );
  try {
    const parts = utcUmmAlQuraFormatter().formatToParts(utcNoon);
    const day = Number(parts.find((part) => part.type === "day")?.value);
    const month = Number(parts.find((part) => part.type === "month")?.value);
    const year = Number(parts.find((part) => part.type === "year")?.value);
    if (Number.isFinite(day) && Number.isFinite(month) && Number.isFinite(year)) {
      const value = { year, month, day };
      tabularCache.set(key, value);
      if (tabularCache.size > TABULAR_CACHE_LIMIT) {
        const oldest = tabularCache.keys().next().value;
        if (oldest !== undefined) tabularCache.delete(oldest);
      }
      return value;
    }
  } catch {
    /* fall through */
  }
  return null;
}

export function unadjustedHijriMonthKey(civil: CivilDate) {
  const tabular = tabularHijriFromCivil(civil);
  return tabular ? hijriMonthKey(tabular.year, tabular.month) : "";
}

function tabularMonthLengthFromCivil(civil: CivilDate, tabular: HijriYmd) {
  const firstOfMonth = addCivilDays(civil, -(tabular.day - 1));
  const day30Candidate = addCivilDays(firstOfMonth, 29);
  const day30 = tabularHijriFromCivil(day30Candidate);
  if (!day30) return 30;
  return day30.year === tabular.year && day30.month === tabular.month ? 30 : 29;
}

export function liveManualOffset(
  manualOffsetDays: number,
  offsetBaseMonthKey: string,
  anchorCivil: CivilDate,
) {
  const clamped = clampHijriOffsetDays(manualOffsetDays);
  if (clamped === 0) return 0;
  if (!offsetBaseMonthKey) return clamped;
  return offsetBaseMonthKey === unadjustedHijriMonthKey(anchorCivil) ? clamped : 0;
}

/**
 * Apply moonsighting offsets on the Hijri date itself.
 * Stepping back from day 1 lands on day 30 of the previous month.
 */
export function applyMoonsightingOffset(
  civil: CivilDate,
  tabular: HijriYmd,
  offsetDays: number,
): HijriYmd {
  let year = tabular.year;
  let month = tabular.month;
  let day = tabular.day;
  let remaining = offsetDays;

  while (remaining > 0) {
    const tabularLength =
      year === tabular.year && month === tabular.month
        ? tabularMonthLengthFromCivil(civil, tabular)
        : 30;
    if (day >= tabularLength || day >= 30) {
      const next = nextHijriMonth(year, month);
      year = next.year;
      month = next.month;
      day = 1;
    } else {
      day += 1;
    }
    remaining -= 1;
  }

  while (remaining < 0) {
    if (day > 1) {
      day -= 1;
    } else {
      const prev = previousHijriMonth(year, month);
      year = prev.year;
      month = prev.month;
      day = 30;
    }
    remaining += 1;
  }

  return { year, month, day };
}

function visualOffsetDays(
  civil: CivilDate,
  tabular: HijriYmd,
  offsetAnchorDate: CivilDate,
  manualOffsetDays: number,
  offsetBaseMonthKey: string,
) {
  const liveOffset = liveManualOffset(
    manualOffsetDays,
    offsetBaseMonthKey,
    offsetAnchorDate,
  );
  if (liveOffset === 0) return 0;
  if (!offsetBaseMonthKey) return liveOffset;

  const unadjustedKey = hijriMonthKey(tabular.year, tabular.month);
  if (unadjustedKey === offsetBaseMonthKey) return liveOffset;

  const stored = parseHijriMonthKey(offsetBaseMonthKey);
  if (!stored) return 0;

  const prev = previousHijriMonth(stored.year, stored.month);
  const isImmediatePriorLastDay =
    unadjustedKey === hijriMonthKey(prev.year, prev.month) &&
    tabular.day === tabularMonthLengthFromCivil(civil, tabular);
  if (!isImmediatePriorLastDay) return 0;

  const shifted = applyMoonsightingOffset(civil, tabular, liveOffset);
  return hijriMonthKey(shifted.year, shifted.month) === offsetBaseMonthKey
    ? liveOffset
    : 0;
}

export function zonedCivilNoon(civil: CivilDate, timeZone: string) {
  const guess = new Date(
    Date.UTC(civil.year, civil.month - 1, civil.day, 12, 0, 0),
  );
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(guess);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  const hourPart = value("hour");
  const asUtc = Date.UTC(
    value("year"),
    value("month") - 1,
    value("day"),
    hourPart === 24 ? 0 : hourPart,
    value("minute"),
    value("second"),
  );
  return new Date(guess.getTime() - (asUtc - guess.getTime()));
}

function previousMonth29thVisibility(
  civil: CivilDate,
  tabular: HijriYmd,
  latitude: number,
  longitude: number,
  timeZone: string,
) {
  const firstOfMonth = addCivilDays(civil, -(tabular.day - 1));
  const lastOfPreviousCivil = addCivilDays(firstOfMonth, -1);
  const lastOfPrevious = tabularHijriFromCivil(lastOfPreviousCivil);
  if (!lastOfPrevious) {
    return { zone: null as VisibilityZone | null, previousMonthWas29Days: false };
  }

  const previousMonthWas29Days = lastOfPrevious.day === 29;
  const day29Civil = addCivilDays(lastOfPreviousCivil, 29 - lastOfPrevious.day);
  const cacheKey = `${civilDateKey(day29Civil)}|${latitude.toFixed(4)}|${longitude.toFixed(4)}|${timeZone}`;
  let zone = visibilityCache.get(cacheKey) ?? null;
  if (!zone) {
    zone = forecastCrescentVisibility({
      latitude,
      longitude,
      noon: zonedCivilNoon(day29Civil, timeZone),
    }).visibilityZone;
    visibilityCache.set(cacheKey, zone);
    if (visibilityCache.size > VISIBILITY_CACHE_LIMIT) {
      const oldest = visibilityCache.keys().next().value;
      if (oldest !== undefined) visibilityCache.delete(oldest);
    }
  }
  return { zone, previousMonthWas29Days };
}

export function readPersistedHijriOffset(): {
  manualOffsetDays: number;
  offsetBaseMonthKey: string;
} {
  if (typeof localStorage === "undefined") {
    return { manualOffsetDays: 0, offsetBaseMonthKey: "" };
  }
  try {
    const raw = localStorage.getItem(OFFSET_STORAGE_KEY);
    if (!raw) return { manualOffsetDays: 0, offsetBaseMonthKey: "" };
    const parsed = JSON.parse(raw) as {
      manualOffsetDays?: number;
      offsetBaseMonthKey?: string;
    };
    return {
      manualOffsetDays: clampHijriOffsetDays(Number(parsed.manualOffsetDays) || 0),
      offsetBaseMonthKey:
        typeof parsed.offsetBaseMonthKey === "string"
          ? parsed.offsetBaseMonthKey
          : "",
    };
  } catch {
    return { manualOffsetDays: 0, offsetBaseMonthKey: "" };
  }
}

export function persistHijriOffset(
  manualOffsetDays: number,
  offsetBaseMonthKey: string,
) {
  if (typeof localStorage === "undefined") return;
  const days = clampHijriOffsetDays(manualOffsetDays);
  if (days === 0 || !offsetBaseMonthKey) {
    localStorage.removeItem(OFFSET_STORAGE_KEY);
    return;
  }
  localStorage.setItem(
    OFFSET_STORAGE_KEY,
    JSON.stringify({
      manualOffsetDays: days,
      offsetBaseMonthKey,
    }),
  );
}

export function resolveHijriDate(
  options: ResolveHijriDateOptions = {},
): ResolvedHijriDate {
  const timeZone = options.timeZone || SITE_HIJRI_CONTEXT.timeZone;
  const civil =
    options.civilDate ??
    civilDateFromInstant(options.at ?? new Date(), timeZone);
  const tabular = tabularHijriFromCivil(civil);

  if (!tabular) {
    return {
      year: 1,
      month: 1,
      day: 1,
      needsSightingCorrectionWarning: false,
      unadjusted29thVisibilityZone: null,
      autoIstikmalApplied: false,
      baselineMonthKey: "",
    };
  }

  const persisted =
    options.manualOffsetDays === undefined ? readPersistedHijriOffset() : null;
  const method = options.method ?? SITE_HIJRI_CONTEXT.method;
  const manualOffsetDays =
    options.manualOffsetDays ?? persisted?.manualOffsetDays ?? 0;
  const offsetBaseMonthKey =
    options.offsetBaseMonthKey ?? persisted?.offsetBaseMonthKey ?? "";
  const offsetAnchorDate = options.offsetAnchorDate ?? civil;

  const latitude = options.latitude ?? SITE_HIJRI_CONTEXT.latitude;
  const longitude = options.longitude ?? SITE_HIJRI_CONTEXT.longitude;
  const hasCoords = Number.isFinite(latitude) && Number.isFinite(longitude);

  const monthStart = hasCoords
    ? previousMonth29thVisibility(
        civil,
        tabular,
        latitude,
        longitude,
        timeZone,
      )
    : { zone: null, previousMonthWas29Days: false };

  const zone = monthStart.zone;
  const visualOffset = visualOffsetDays(
    civil,
    tabular,
    offsetAnchorDate,
    manualOffsetDays,
    offsetBaseMonthKey,
  );

  const autoIstikmal =
    method === "LOCAL_VISIBILITY" &&
    monthStart.previousMonthWas29Days &&
    zone != null &&
    !isNakedEyeVisibilityZone(zone) &&
    visualOffset === 0;

  const effectiveOffset = autoIstikmal ? -1 : visualOffset;
  const resolved = applyMoonsightingOffset(civil, tabular, effectiveOffset);
  const clampedMonth = Math.min(12, Math.max(1, resolved.month));

  return {
    year: resolved.year,
    month: clampedMonth,
    day: resolved.day,
    needsSightingCorrectionWarning:
      tabular.day === 1 &&
      visualOffset === 0 &&
      zone != null &&
      !isNakedEyeVisibilityZone(zone),
    unadjusted29thVisibilityZone: zone,
    autoIstikmalApplied: autoIstikmal,
    baselineMonthKey: hijriMonthKey(tabular.year, tabular.month),
  };
}

export function siteResolveOptions(
  extra: ResolveHijriDateOptions = {},
): ResolveHijriDateOptions {
  return {
    ...SITE_HIJRI_CONTEXT,
    ...extra,
  };
}
