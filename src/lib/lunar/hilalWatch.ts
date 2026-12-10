import {
  Body,
  Equator,
  Horizon,
  Illumination,
  MoonPhase,
  Observer,
  SearchMoonPhase,
  SearchRiseSet,
} from "astronomy-engine";
import { MELISSA as SITE } from "@/src/lib/melissa";
import {
  gregorianForHijri,
  gregorianLabel,
  gregorianParts,
  chicagoDate,
  hijriLabel,
} from "./calendarData";

export const MELISSA = {
  latitude: SITE.lat,
  longitude: SITE.lng,
};

const observer = new Observer(MELISSA.latitude, MELISSA.longitude, 0);

export type VisibilityRating =
  | "Easily Visible"
  | "Visible Under Clear Skies"
  | "Optical Aid / Difficult"
  | "Not Visible";

export type MoonSummary = {
  phaseName: string;
  illuminationPercent: number;
  ageDays: number;
};

export type HilalProspect = {
  hijriLabel: string;
  gregorianLabel: string;
  sunsetLabel: string;
  moonsetLabel: string;
  lagMinutes: number;
  illuminationPercent: number;
  altitudeDegrees: number;
  windowLabel: string;
  rating: VisibilityRating;
};

export function phaseName(angle: number) {
  const normalized = ((angle % 360) + 360) % 360;
  // Keep New Moon near conjunction (~±11°). The old ±22.5° band labeled
  // late waning crescents (e.g. day 26–28) as New Moon.
  if (normalized < 11.25 || normalized >= 348.75) return "New Moon";
  if (normalized < 67.5) return "Waxing Crescent";
  if (normalized < 112.5) return "First Quarter";
  if (normalized < 157.5) return "Waxing Gibbous";
  if (normalized < 202.5) return "Full Moon";
  if (normalized < 247.5) return "Waning Gibbous";
  if (normalized < 292.5) return "Last Quarter";
  return "Waning Crescent";
}

export function moonSummary(date: Date): MoonSummary {
  const illumination = Illumination(Body.Moon, date).phase_fraction * 100;
  const prevNewMoon = SearchMoonPhase(0, date, -32);
  const rawAge = prevNewMoon
    ? Math.max(0, (date.getTime() - prevNewMoon.date.getTime()) / 86_400_000)
    : 0;
  return {
    phaseName: phaseName(MoonPhase(date)),
    illuminationPercent:
      illumination < 10
        ? Math.round(illumination * 10) / 10
        : Math.round(illumination),
    ageDays: Math.round(rawAge * 10) / 10,
  };
}

export function monthExpectation(year: number, month: number): string | null {
  const prospect = hilalProspect(year, month);
  if (!prospect) return null;
  if (prospect.rating === "Not Visible") {
    return "Expected 30-Day Month (Hilāl Not Visible)";
  }
  if (prospect.rating === "Easily Visible") {
    return "Expected 29-Day Month (Hilāl Easily Visible)";
  }
  if (prospect.rating === "Visible Under Clear Skies") {
    return "Expected 29-Day Month (Hilāl Visible)";
  }
  return "Possible 29/30-Day Month (Hilāl Difficult)";
}

export function visibilityRating(
  lagMinutes: number,
  illuminationPercent: number,
): VisibilityRating {
  if (lagMinutes < 1) return "Not Visible";
  if (lagMinutes > 45 && illuminationPercent > 2) return "Easily Visible";
  if (lagMinutes >= 30 && lagMinutes <= 45) return "Visible Under Clear Skies";
  return "Optical Aid / Difficult";
}

function clock(date: Date) {
  return date.toLocaleTimeString("en-US", {
    timeZone: "America/Chicago",
    hour: "numeric",
    minute: "2-digit",
  });
}

function moonAltitude(date: Date) {
  const equatorial = Equator(Body.Moon, date, observer, true, true);
  return Horizon(date, observer, equatorial.ra, equatorial.dec, "normal")
    .altitude;
}

export function hilalProspect(
  year: number,
  month: number,
): HilalProspect | null {
  const evening = gregorianForHijri(year, month, 29, {
    method: "LOCAL_VISIBILITY",
  });
  if (!evening) return null;

  const civil = gregorianParts(evening);
  const noon = chicagoDate(civil.year, civil.month, civil.day, 12, 0);
  const sunset = SearchRiseSet(Body.Sun, observer, -1, noon, 1);
  if (!sunset) return null;

  const priorSet = SearchRiseSet(Body.Moon, observer, -1, sunset.date, -2);
  const priorRise = SearchRiseSet(Body.Moon, observer, 1, sunset.date, -2);
  const moonUp = Boolean(
    priorRise &&
    (!priorSet || priorRise.date.getTime() > priorSet.date.getTime()),
  );
  const moonset = moonUp
    ? SearchRiseSet(Body.Moon, observer, -1, sunset.date, 2)
    : priorSet;
  const lagMinutes =
    moonUp && moonset
      ? (moonset.date.getTime() - sunset.date.getTime()) / 60000
      : -1;

  const windowStart = new Date(sunset.date.getTime() + 15 * 60000);
  const windowEnd = new Date(sunset.date.getTime() + 45 * 60000);
  const illumination =
    Illumination(Body.Moon, windowStart).phase_fraction * 100;
  const altitude = moonAltitude(windowStart);

  return {
    hijriLabel: hijriLabel({ year, month, day: 29 }),
    gregorianLabel: gregorianLabel(evening, true),
    sunsetLabel: clock(sunset.date),
    moonsetLabel: moonset ? clock(moonset.date) : "No moonset",
    lagMinutes: Math.round(lagMinutes),
    illuminationPercent:
      illumination < 10
        ? Math.round(illumination * 10) / 10
        : Math.round(illumination),
    altitudeDegrees: Math.round(altitude * 10) / 10,
    windowLabel: `${clock(windowStart)} – ${clock(windowEnd)}`,
    rating: visibilityRating(lagMinutes, illumination),
  };
}
