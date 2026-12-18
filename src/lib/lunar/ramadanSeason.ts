import { TIME_ZONE, hijriFromDate } from "@/src/lib/lunar/calendarData";
import {
  addCivilDays,
  civilDateFromInstant,
  zonedCivilNoon,
} from "@/src/lib/lunar/hijriResolver";

export type RamadanPhase = "approaching" | "active" | null;

export function getTargetRamadanHijriYear(date = new Date()) {
  const hijri = hijriFromDate(date);
  if (hijri.month >= 10) return hijri.year + 1;
  return hijri.year;
}

export function isRamadanSeasonActive(date = new Date()) {
  const hijri = hijriFromDate(date);
  const hijriYear = getTargetRamadanHijriYear(date);
  if (hijri.month === 9) {
    return { active: true, phase: "active" as const, hijriYear: hijri.year };
  }
  if (hijri.month === 8 && hijri.day >= 14) {
    return { active: true, phase: "approaching" as const, hijriYear };
  }
  return { active: false, phase: null as RamadanPhase, hijriYear };
}

/**
 * Returns true when Taraweeh should be displayed:
 * during Ramadan (month 9) or on the last day of Sha'ban
 * (the day whose evening begins 1 Ramadan).
 */
export function shouldShowTaraweeh(date = new Date()) {
  const hijri = hijriFromDate(date);
  if (hijri.month === 9) return true;
  if (hijri.month === 8) {
    const tomorrowCivil = addCivilDays(
      civilDateFromInstant(date, TIME_ZONE),
      1,
    );
    const tomorrowHijri = hijriFromDate(
      zonedCivilNoon(tomorrowCivil, TIME_ZONE),
    );
    return tomorrowHijri.month === 9;
  }
  return false;
}
