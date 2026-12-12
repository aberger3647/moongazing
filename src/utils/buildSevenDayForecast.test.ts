import { describe, expect, it } from "vitest";

import type { VisualCrossingDay } from "../types/visualcrossing";
import { buildSevenDayForecast } from "./buildSevenDayForecast";

const day = (
  datetime: string,
  moonphase: number,
  conditions = "Clear",
): VisualCrossingDay => ({
  datetime,
  moonphase,
  conditions,
  cloudcover: 12,
  precipprob: 8,
  visibility: 16,
  sunset: "20:30:00",
});

describe("buildSevenDayForecast", () => {
  it("treats a missing weekly payload as unavailable", () => {
    for (const days of [null, undefined, {}]) {
      const result = buildSevenDayForecast(days as unknown as VisualCrossingDay[]);
      expect(result).toEqual({ days: [], opportunities: [] });
    }
  });

  it("chooses the clearer night for equal offsets on either side of the lunar cycle", () => {
    for (const target of [0, 50]) {
      for (let offset = 0; offset <= 5; offset++) {
        for (const firstIsClearer of [true, false]) {
          const before = ((target - offset + 100) % 100) / 100;
          const after = (target + offset) / 100;
          const result = buildSevenDayForecast([
            { ...day("2026-06-10", before), cloudcover: firstIsClearer ? 1 : 21 },
            { ...day("2026-06-11", after), cloudcover: firstIsClearer ? 21 : 1 },
          ]);
          expect(result.opportunities[0].day.cloudCover).toBe(1);
        }
      }
    }
  });

  it("agrees with integer hundredths for every reported phase, including both endpoints", () => {
    for (let p = 0; p <= 100; p++) {
      const result = buildSevenDayForecast([day("2026-06-10", p / 100)]);
      const expected = p <= 5 || p >= 95 ? ["new"] : p >= 45 && p <= 55 ? ["full"] : [];
      expect(result.opportunities.map((pick) => pick.kind)).toEqual(expected);
    }
  });

  it("keeps valid nights and never treats bad phase or date data as clear opportunities", () => {
    const result = buildSevenDayForecast([
      day("2026-02-30", 0.5),
      day("2026-03-01", NaN),
      day("2026-03-02", 0, "Not Clear"),
      { ...day("2026-03-03", 0.5, "clear"), sunset: "" },
      day("2026-03-03", 0),
    ]);
    expect(result.days).toHaveLength(2);
    expect(result.days[1].sunset).toBe("Unavailable");
    expect(result.opportunities.map((o) => o.kind)).toEqual(["full"]);
  });

  it("returns independent clear full and new moon opportunities", () => {
    const result = buildSevenDayForecast([
      day("2026-06-10", 0.5),
      day("2026-06-11", 0),
    ]);

    expect(result.opportunities).toEqual([
      { kind: "full", day: result.days[0] },
      { kind: "new", day: result.days[1] },
    ]);
  });

  it("recognizes phase 1 as a new moon boundary", () => {
    const result = buildSevenDayForecast([day("2026-06-10", 1)]);

    expect(result.opportunities).toEqual([{ kind: "new", day: result.days[0] }]);
  });

  it("limits display and opportunity detection to seven days and rejects cloudy exact phases", () => {
    const result = buildSevenDayForecast([
      day("2026-06-10", 0.5, "Cloudy"),
      day("2026-06-11", 0, "Cloudy"),
      day("2026-06-12", 0.2),
      day("2026-06-13", 0.3),
      day("2026-06-14", 0.4),
      day("2026-06-15", 0.6),
      day("2026-06-16", 0.7),
      day("2026-06-17", 0.5),
    ]);

    expect(result.days).toHaveLength(7);
    expect(result.days.at(-1)?.date).toBe("June 16, 2026");
    expect(result.opportunities).toEqual([]);
  });
});
