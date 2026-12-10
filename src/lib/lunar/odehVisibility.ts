import {
  Body,
  Equator,
  Horizon,
  Illumination,
  Observer,
  SearchRiseSet,
} from "astronomy-engine";

export type VisibilityZone = "A" | "B" | "C" | "D";

export const DANJON_LIMIT_DEG = 6.4;

const SUN_SET_ALTITUDE = -0.833;
const BEST_OBSERVING_LAG_FRACTION = 4 / 9;
const AU_KM = 149_597_870.7;
const MOON_RADIUS_KM = 1737.4;

export function isNakedEyeVisibilityZone(zone: VisibilityZone): boolean {
  return zone === "A" || zone === "B";
}

export function odehV(arcvDegrees: number, crescentWidthArcMin: number) {
  const w = crescentWidthArcMin;
  const threshold = ((-0.1018 * w + 0.7319) * w - 6.3226) * w + 7.1651;
  return arcvDegrees - threshold;
}

export function classifyVisibility(
  elongationDegrees: number,
  lagMinutes: number,
  arcvDegrees: number,
  v: number,
): VisibilityZone {
  if (![elongationDegrees, arcvDegrees, v].every(Number.isFinite)) return "D";
  if (elongationDegrees < DANJON_LIMIT_DEG || lagMinutes <= 0 || arcvDegrees <= 0)
    return "D";
  if (v >= 5.65) return "A";
  if (v >= 2.0) return "B";
  if (v >= -0.96) return "C";
  return "D";
}

function angularSeparation(
  raHours1: number,
  dec1: number,
  raHours2: number,
  dec2: number,
) {
  const ra1 = raHours1 * 15 * (Math.PI / 180);
  const ra2 = raHours2 * 15 * (Math.PI / 180);
  const d1 = dec1 * (Math.PI / 180);
  const d2 = dec2 * (Math.PI / 180);
  const cosSep =
    Math.sin(d1) * Math.sin(d2) + Math.cos(d1) * Math.cos(d2) * Math.cos(ra1 - ra2);
  return (Math.acos(Math.min(1, Math.max(-1, cosSep))) * 180) / Math.PI;
}

function altitudeOf(
  body: Body,
  date: Date,
  observer: Observer,
) {
  const equatorial = Equator(body, date, observer, true, true);
  return Horizon(date, observer, equatorial.ra, equatorial.dec, "normal")
    .altitude;
}

export type CrescentForecast = {
  visibilityZone: VisibilityZone;
  elongationDegrees: number;
  lagMinutes: number;
  arcvDegrees: number;
  odehVValue: number;
};

/**
 * Odeh (2004) crescent visibility for sunset on a civil evening.
 * `noon` should be local noon on that civil day in the observer timezone.
 */
export function forecastCrescentVisibility(options: {
  latitude: number;
  longitude: number;
  noon: Date;
}): CrescentForecast {
  const observer = new Observer(options.latitude, options.longitude, 0);
  const sunset =
    SearchRiseSet(Body.Sun, observer, -1, options.noon, 1)?.date ??
    new Date(options.noon.getTime() + 6 * 3600_000);

  const moonsetSearch = SearchRiseSet(
    Body.Moon,
    observer,
    -1,
    sunset,
    1,
  );
  const moonset = moonsetSearch?.date ?? null;
  const lagMinutes = moonset
    ? (moonset.getTime() - sunset.getTime()) / 60_000
    : -1;

  const best =
    lagMinutes > 0 && moonset
      ? new Date(
          sunset.getTime() +
            BEST_OBSERVING_LAG_FRACTION * Math.max(0, moonset.getTime() - sunset.getTime()),
        )
      : sunset;

  const moonEq = Equator(Body.Moon, best, observer, true, true);
  const sunEq = Equator(Body.Sun, best, observer, true, true);
  const elongation = angularSeparation(
    moonEq.ra,
    moonEq.dec,
    sunEq.ra,
    sunEq.dec,
  );
  const moonAlt = altitudeOf(Body.Moon, best, observer);
  const sunAlt = altitudeOf(Body.Sun, best, observer);
  const arcv = moonAlt - sunAlt;

  const illumination = Illumination(Body.Moon, best);
  const distanceKm = illumination.geo_dist * AU_KM;
  const sdArcMin =
    (Math.atan(MOON_RADIUS_KM / Math.max(1, distanceKm)) * 180) / Math.PI * 60;
  const crescentWidth =
    sdArcMin * (1 - Math.cos((elongation * Math.PI) / 180));
  const v = odehV(arcv, crescentWidth);
  const zone = classifyVisibility(elongation, lagMinutes, arcv, v);

  // Silence unused constant that documents the refraction convention.
  void SUN_SET_ALTITUDE;

  return {
    visibilityZone: zone,
    elongationDegrees: elongation,
    lagMinutes,
    arcvDegrees: arcv,
    odehVValue: v,
  };
}
