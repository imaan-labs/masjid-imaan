import {
  CalculationMethod,
  type Coordinates,
  PrayerTimes as AdhanPrayerTimes,
} from "adhan";

export type ActiveSalahState = {
  activePrayers: Set<string>;
  isJumuahActive: boolean;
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

export function getActiveSalah({
  now,
  coordinates,
  today,
  timesKarachi,
  times15,
  timesHanafi,
  nextFajr,
  timeZone,
}: {
  now: Date;
  coordinates: Coordinates;
  today: Date;
  timesKarachi: AdhanPrayerTimes;
  times15: AdhanPrayerTimes;
  timesHanafi: AdhanPrayerTimes;
  nextFajr: Date;
  timeZone: string;
}): ActiveSalahState {
  const nowMs = now.getTime();
  const activePrayers = new Set<string>();

  const fajrStart = Math.min(
    timesKarachi.fajr.getTime(),
    times15.fajr.getTime(),
  );
  if (nowMs >= fajrStart && nowMs < timesKarachi.sunrise.getTime()) {
    activePrayers.add("Fajr");
  }

  const dhuhrEnd = Math.max(
    timesKarachi.asr.getTime(),
    timesHanafi.asr.getTime(),
  );
  if (nowMs >= timesKarachi.dhuhr.getTime() && nowMs < dhuhrEnd) {
    activePrayers.add("Dhuhr");
  }

  const asrStart = Math.min(
    timesKarachi.asr.getTime(),
    timesHanafi.asr.getTime(),
  );
  if (nowMs >= asrStart && nowMs < timesKarachi.maghrib.getTime()) {
    activePrayers.add("Asr");
  }

  if (
    nowMs >= timesKarachi.maghrib.getTime() &&
    nowMs < timesKarachi.isha.getTime()
  ) {
    activePrayers.add("Maghrib");
  }

  const ishaStart = Math.min(
    timesKarachi.isha.getTime(),
    times15.isha.getTime(),
  );
  const todayMidnight = islamicMidnight(timesKarachi.maghrib, nextFajr);
  if (nowMs >= ishaStart && nowMs < todayMidnight.getTime()) {
    activePrayers.add("Isha");
  } else {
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
    const prev15 = new AdhanPrayerTimes(
      coordinates,
      yesterday,
      CalculationMethod.NorthAmerica(),
    );
    const prevIshaStart = Math.min(
      prevKarachi.isha.getTime(),
      prev15.isha.getTime(),
    );
    const prevMidnight = islamicMidnight(
      prevKarachi.maghrib,
      timesKarachi.fajr,
    );
    if (nowMs >= prevIshaStart && nowMs < prevMidnight.getTime()) {
      activePrayers.add("Isha");
    }
  }

  const isJumuahActive =
    isFridayInTimeZone(now, timeZone) && activePrayers.has("Dhuhr");

  return { activePrayers, isJumuahActive };
}
