import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildMonth, hijriFromDate } from "./calendarData";
import {
  addCivilDays,
  applyMoonsightingOffset,
  civilDateFromInstant,
  hijriMonthKey,
  liveManualOffset,
  persistHijriOffset,
  previousHijriMonth,
  resolveHijriDate,
  tabularHijriFromCivil,
  unadjustedHijriMonthKey,
  type CivilDate,
} from "./hijriResolver";
import {
  classifyVisibility,
  forecastCrescentVisibility,
  odehV,
} from "./odehVisibility";
import { zonedCivilNoon } from "./hijriResolver";

const LAT = 33.2859;
const LNG = -96.5728;
const TZ = "America/Chicago";

function findRollover29(options?: { invisibleOnly?: boolean }) {
  let cursor: CivilDate = { year: 2025, month: 1, day: 1 };
  for (let i = 0; i < 900; i += 1) {
    const tab = tabularHijriFromCivil(cursor);
    if (tab && tab.day === 1) {
      const prevCivil = addCivilDays(cursor, -1);
      const prevTab = tabularHijriFromCivil(prevCivil);
      if (prevTab && prevTab.day === 29) {
        if (!options?.invisibleOnly) return cursor;
        const zone = forecastCrescentVisibility({
          latitude: LAT,
          longitude: LNG,
          noon: zonedCivilNoon(prevCivil, TZ),
        }).visibilityZone;
        if (zone === "C" || zone === "D") return cursor;
      }
    }
    cursor = addCivilDays(cursor, 1);
  }
  return null;
}

describe("Odeh (2004) classification", () => {
  it("matches published zone thresholds", () => {
    const w = 0.4;
    const arcv = 8.5;
    const expected =
      arcv - (-0.1018 * w * w * w + 0.7319 * w * w - 6.3226 * w + 7.1651);
    assert.equal(Math.abs(odehV(arcv, w) - expected) < 1e-9, true);
    assert.equal(classifyVisibility(10, 40, 12, 5.65), "A");
    assert.equal(classifyVisibility(9, 30, 8, 2.0), "B");
    assert.equal(classifyVisibility(8, 20, 5, -0.96), "C");
    assert.equal(classifyVisibility(8, 20, 5, -0.97), "D");
    assert.equal(classifyVisibility(6.3, 40, 10, 8), "D");
  });
});

describe("timezone-aware baseline lookup", () => {
  it("uses the location IANA timezone rather than the host timezone", () => {
    const instant = new Date("2026-01-15T12:30:00Z");
    const la = civilDateFromInstant(instant, "America/Los_Angeles");
    const auckland = civilDateFromInstant(instant, "Pacific/Auckland");
    assert.deepEqual(la, { year: 2026, month: 1, day: 15 });
    assert.deepEqual(auckland, { year: 2026, month: 1, day: 16 });

    const laHijri = resolveHijriDate({
      at: instant,
      timeZone: "America/Los_Angeles",
      method: "CALCULATED_TABULAR",
      manualOffsetDays: 0,
      latitude: 34.05,
      longitude: -118.24,
    });
    const nzHijri = resolveHijriDate({
      at: instant,
      timeZone: "Pacific/Auckland",
      method: "CALCULATED_TABULAR",
      manualOffsetDays: 0,
      latitude: -36.85,
      longitude: 174.76,
    });
    const laTab = tabularHijriFromCivil(la)!;
    const nzTab = tabularHijriFromCivil(auckland)!;
    assert.equal(laHijri.year, laTab.year);
    assert.equal(laHijri.month, laTab.month);
    assert.equal(laHijri.day, laTab.day);
    assert.equal(nzHijri.year, nzTab.year);
    assert.equal(nzHijri.month, nzTab.month);
    assert.equal(nzHijri.day, nzTab.day);
    assert.notEqual(
      `${laHijri.year}-${laHijri.month}-${laHijri.day}`,
      `${nzHijri.year}-${nzHijri.month}-${nzHijri.day}`,
    );
  });

  it("resolves Chicago civil dates independently of UTC midnight", () => {
    const lateUtc = new Date("2026-12-10T05:30:00Z"); // still Dec 9 evening in Chicago
    const civil = civilDateFromInstant(lateUtc, TZ);
    assert.deepEqual(civil, { year: 2026, month: 12, day: 9 });
    const tabular = tabularHijriFromCivil(civil)!;
    assert.equal(tabular.day, 29);
    assert.equal(tabular.month, 6);
  });
});

describe("Hijri-level moonsighting offsets", () => {
  it("steps backward from day 1 onto day 30 after a 29-day Umm al-Qura month", () => {
    const rollover = findRollover29();
    assert.ok(rollover, "expected a 29-day Umm al-Qura rollover");
    const prevTab = tabularHijriFromCivil(addCivilDays(rollover!, -1))!;
    const minusOne = resolveHijriDate({
      civilDate: rollover!,
      latitude: LAT,
      longitude: LNG,
      timeZone: TZ,
      manualOffsetDays: -1,
      method: "CALCULATED_TABULAR",
    });
    assert.equal(minusOne.day, 30);
    assert.equal(minusOne.month, prevTab.month);
    assert.equal(minusOne.year, prevTab.year);
  });

  it("advances to day 1 of the next month after the last day", () => {
    const tabular = { year: 1448, month: 6, day: 29 };
    const next = applyMoonsightingOffset(
      { year: 2026, month: 12, day: 9 },
      tabular,
      1,
    );
    assert.deepEqual(next, { year: 1448, month: 7, day: 1 });
  });
});

describe("LOCAL_VISIBILITY auto-istikmāl", () => {
  it("keeps the 30th when the previous 29th crescent was not naked-eye visible", () => {
    const rollover = findRollover29({ invisibleOnly: true });
    assert.ok(rollover, "expected a 29-day rollover with Zone C/D");
    const prevTab = tabularHijriFromCivil(addCivilDays(rollover!, -1))!;
    const resolved = resolveHijriDate({
      civilDate: rollover!,
      latitude: LAT,
      longitude: LNG,
      timeZone: TZ,
      manualOffsetDays: 0,
      method: "LOCAL_VISIBILITY",
    });
    assert.equal(resolved.day, 30);
    assert.equal(resolved.month, prevTab.month);
    assert.equal(resolved.year, prevTab.year);
    assert.equal(resolved.autoIstikmalApplied, true);
  });

  it("builds a continuous 1–30 grid with today on the 30th", () => {
    const rollover = findRollover29({ invisibleOnly: true });
    assert.ok(rollover);
    const resolved = resolveHijriDate({
      civilDate: rollover!,
      latitude: LAT,
      longitude: LNG,
      timeZone: TZ,
      manualOffsetDays: 0,
      method: "LOCAL_VISIBILITY",
    });
    const today = zonedCivilNoon(rollover!, TZ);
    const grid = buildMonth(resolved.year, resolved.month, {
      latitude: LAT,
      longitude: LNG,
      timeZone: TZ,
      method: "LOCAL_VISIBILITY",
      manualOffsetDays: 0,
    }, today);
    const days = grid.cells.map((cell) => cell.hijri.day);
    assert.equal(days.length, 30);
    assert.equal(days[0], 1);
    assert.equal(days[29], 30);
    assert.deepEqual(days, Array.from({ length: 30 }, (_, i) => i + 1));
  });

  it("resolves 10 Dec 2026 in Melissa as 30 Jumada al-Thani when sighting failed", () => {
    const resolved = resolveHijriDate({
      civilDate: { year: 2026, month: 12, day: 10 },
      latitude: LAT,
      longitude: LNG,
      timeZone: TZ,
      manualOffsetDays: 0,
      method: "LOCAL_VISIBILITY",
    });
    assert.equal(resolved.year, 1448);
    assert.equal(resolved.month, 6);
    assert.equal(resolved.day, 30);
    const viaHelper = hijriFromDate(
      zonedCivilNoon({ year: 2026, month: 12, day: 10 }, TZ),
    );
    assert.equal(viaHelper.day, 30);
    assert.equal(viaHelper.month, 6);
  });
});

describe("month-scoped manual offsets", () => {
  it("applies a scoped offset only inside the stored baseline month", () => {
    const midMonth: CivilDate = { year: 2026, month: 1, day: 15 };
    const unshifted = resolveHijriDate({
      civilDate: midMonth,
      timeZone: TZ,
      manualOffsetDays: 0,
      method: "CALCULATED_TABULAR",
      latitude: LAT,
      longitude: LNG,
    });
    const key = unadjustedHijriMonthKey(midMonth);
    const scoped = resolveHijriDate({
      civilDate: midMonth,
      timeZone: TZ,
      manualOffsetDays: -1,
      method: "CALCULATED_TABULAR",
      offsetBaseMonthKey: key,
      offsetAnchorDate: midMonth,
      latitude: LAT,
      longitude: LNG,
    });
    if (unshifted.day > 1) {
      assert.equal(scoped.day, unshifted.day - 1);
    } else {
      assert.equal(scoped.day, 30);
    }
  });

  it("expires a stale month key and reverts to offset 0", () => {
    const midMonth: CivilDate = { year: 2026, month: 1, day: 15 };
    const unshifted = resolveHijriDate({
      civilDate: midMonth,
      timeZone: TZ,
      manualOffsetDays: 0,
      method: "CALCULATED_TABULAR",
      latitude: LAT,
      longitude: LNG,
    });
    const stale = previousHijriMonth(unshifted.year, unshifted.month);
    const expired = resolveHijriDate({
      civilDate: midMonth,
      timeZone: TZ,
      manualOffsetDays: -1,
      method: "CALCULATED_TABULAR",
      offsetBaseMonthKey: hijriMonthKey(stale.year, stale.month),
      offsetAnchorDate: midMonth,
      latitude: LAT,
      longitude: LNG,
    });
    assert.equal(expired.day, unshifted.day);
    assert.equal(expired.month, unshifted.month);
    assert.equal(
      liveManualOffset(
        -1,
        hijriMonthKey(stale.year, stale.month),
        midMonth,
      ),
      0,
    );
  });

  it("persists offset with the unadjusted month key", () => {
    const store = new Map<string, string>();
    const fake = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    };
    Object.defineProperty(globalThis, "localStorage", {
      value: fake,
      configurable: true,
    });
    persistHijriOffset(-1, "1447-7");
    assert.equal(
      store.get("imaan-hijri-offset"),
      JSON.stringify({ manualOffsetDays: -1, offsetBaseMonthKey: "1447-7" }),
    );
    persistHijriOffset(0, "1447-7");
    assert.equal(store.has("imaan-hijri-offset"), false);
  });
});
