import {
  CalculationMethod,
  type Coordinates,
  PrayerTimes as AdhanPrayerTimes,
} from "adhan";

export type ActiveSalahState = {
  activePrayer: string | null;
  activeJumuahShift: 1 | 2 | null;
};

export function islamicMidnight(maghrib: Date, nextFajr: Date) {
  return new Date(
    maghrib.getTime() + (nextFajr.getTime() - maghrib.getTime()) / 2,
  );
}

export function isFridayInTimeZone(date: Date, timeZone: string) {
  return (
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
    }).format(date) === "Fri"
  );
}

function minutesInTimeZone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  const hour = value("hour") === 24 ? 0 : value("hour");
  return hour * 60 + value("minute");
}

function parseClockOnDay(
  label: string | undefined,
  sameDay: Date,
  timeZone: string,
): Date | null {
  if (!label) return null;
  const match = label
    .replace(/\u202f/g, " ")
    .trim()
    .match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3].toUpperCase();
  if (hour > 12 || minute > 59) return null;
  if (meridiem === "PM" && hour !== 12) hour += 12;
  if (meridiem === "AM" && hour === 12) hour = 0;
  const targetMinutes = hour * 60 + minute;
  return new Date(
    sameDay.getTime() +
      (targetMinutes - minutesInTimeZone(sameDay, timeZone)) * 60 * 1000,
  );
}

/**
 * Returns at most one active Salah (or on Friday during Dhuhr/Jumu'ah,
 * exclusively the 1st or 2nd Jumu'ah shift).
 *
 * Non-overlapping windows:
 * - Fajr: earliest Fajr Adhan (18° / 15°) → Sunrise
 * - Dhuhr / Jumu'ah: Dhuhr Adhan → end of Dhuhr (Standard Asr)
 *   - On Friday: Dhuhr is replaced by 1st Jumu'ah (until 2nd Jumu'ah start)
 *     and 2nd Jumu'ah (until end of Dhuhr / Standard Asr).
 * - Asr: Standard Asr → Maghrib
 * - Maghrib: Maghrib → Isha (18°)
 * - Isha: Isha (18°) → Islamic midnight (also checks previous day post-midnight)
 * - Outside those windows: nothing is active.
 */
export function getActiveSalah({
  now,
  coordinates,
  today,
  timesKarachi,
  times15,
  timesHanafi,
  nextFajr,
  timeZone,
  jumuahSecondStartLabel,
}: {
  now: Date;
  coordinates: Coordinates;
  today: Date;
  timesKarachi: AdhanPrayerTimes;
  times15: AdhanPrayerTimes;
  timesHanafi: AdhanPrayerTimes;
  nextFajr: Date;
  timeZone: string;
  jumuahSecondStartLabel?: string;
}): ActiveSalahState {
  const nowMs = now.getTime();
  const fajrStart = Math.min(
    timesKarachi.fajr.getTime(),
    times15.fajr.getTime(),
  );
  const dhuhrStart = timesKarachi.dhuhr.getTime();
  const dhuhrEnd = Math.min(
    timesKarachi.asr.getTime(),
    timesHanafi.asr.getTime(),
  );
  const maghribStart = timesKarachi.maghrib.getTime();
  const ishaStart = timesKarachi.isha.getTime();
  const todayMidnight = islamicMidnight(timesKarachi.maghrib, nextFajr);

  if (nowMs >= fajrStart && nowMs < timesKarachi.sunrise.getTime()) {
    return { activePrayer: "Fajr", activeJumuahShift: null };
  }

  if (nowMs >= dhuhrStart && nowMs < dhuhrEnd) {
    if (isFridayInTimeZone(now, timeZone)) {
      const secondStart = parseClockOnDay(
        jumuahSecondStartLabel,
        timesKarachi.dhuhr,
        timeZone,
      );
      if (secondStart && nowMs >= secondStart.getTime()) {
        return { activePrayer: null, activeJumuahShift: 2 };
      }
      return { activePrayer: null, activeJumuahShift: 1 };
    }
    return { activePrayer: "Dhuhr", activeJumuahShift: null };
  }

  if (nowMs >= dhuhrEnd && nowMs < maghribStart) {
    return { activePrayer: "Asr", activeJumuahShift: null };
  }

  if (nowMs >= maghribStart && nowMs < ishaStart) {
    return { activePrayer: "Maghrib", activeJumuahShift: null };
  }

  if (nowMs >= ishaStart && nowMs < todayMidnight.getTime()) {
    return { activePrayer: "Isha", activeJumuahShift: null };
  }

  const yesterday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - 1,
    12,
    0,
    0,
  );
  const prevKarachi = new AdhanPrayerTimes(
    coordinates,
    yesterday,
    CalculationMethod.Karachi(),
  );
  const prevMidnight = islamicMidnight(prevKarachi.maghrib, timesKarachi.fajr);
  if (nowMs >= prevKarachi.isha.getTime() && nowMs < prevMidnight.getTime()) {
    return { activePrayer: "Isha", activeJumuahShift: null };
  }

  return { activePrayer: null, activeJumuahShift: null };
}
