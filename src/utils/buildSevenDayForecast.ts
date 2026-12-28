import type { VisualCrossingDay } from "../types/visualcrossing";
import { determineMoonPhase } from "./determineMoonPhase";
import { formatTime } from "./formatTime";
import { toMiles } from "./toMiles";

export interface ForecastDay {
  date: string;
  condition: string;
  phase: ReturnType<typeof determineMoonPhase>;
  clear: boolean;
  cloudCover: number;
  precipitationChance: number;
  visibilityMiles: number;
  sunset: string;
}

export type MoonOpportunity =
  | { kind: "full"; day: ForecastDay }
  | { kind: "new"; day: ForecastDay };

export interface SevenDayForecast {
  days: ForecastDay[];
  opportunities: MoonOpportunity[];
}

const PHASE_TOLERANCE = 0.05;

const formatDate = (datetime: string): string =>
  new Date(`${datetime}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

export function buildSevenDayForecast(days: readonly VisualCrossingDay[]): SevenDayForecast {
  const seen = new Set<string>();
  const candidates: Array<{ source: VisualCrossingDay; day: ForecastDay }> = [];
  for (const source of days.slice(0, 7)) {
    if (!source || !/^\d{4}-\d{2}-\d{2}$/.test(source.datetime) || seen.has(source.datetime)) continue;
    const date = new Date(source.datetime + "T00:00:00Z");
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== source.datetime) continue;
    if (
      ![source.cloudcover, source.precipprob].every((n) => Number.isFinite(n) && n >= 0 && n <= 100) ||
      !Number.isFinite(source.visibility) || source.visibility < 0 ||
      !Number.isFinite(source.moonphase) || source.moonphase < 0 || source.moonphase > 1 ||
      typeof source.conditions !== "string" || !source.conditions.trim()
    ) continue;
    let sunset: string;
    try {
      sunset = formatTime(source.sunset);
    } catch {
      // A missing sunset should not take the rest of the week off screen.
      sunset = "Unavailable";
    }
    seen.add(source.datetime);
    candidates.push({
      source,
      day: {
        date: formatDate(source.datetime),
        condition: source.conditions,
        phase: determineMoonPhase(source.moonphase),
        clear: /^clear(?: skies)?$/i.test(source.conditions.trim()),
        cloudCover: source.cloudcover,
        precipitationChance: source.precipprob,
        visibilityMiles: toMiles(source.visibility, "km"),
        sunset,
      },
    });
  }

  const closest = (
    kind: MoonOpportunity["kind"],
    distanceFromTarget: (phase: number) => number,
  ): MoonOpportunity | null => {
    let best: { day: ForecastDay; distance: number } | null = null;

    for (const candidate of candidates) {
      if (!candidate.day.clear) continue;
      const distance = distanceFromTarget(candidate.source.moonphase);
      if (distance > PHASE_TOLERANCE + Number.EPSILON) continue;
      if (best === null || distance < best.distance) {
        best = { day: candidate.day, distance };
      }
    }

    if (best === null) return null;
    return kind === "full"
      ? { kind: "full", day: best.day }
      : { kind: "new", day: best.day };
  };

  const opportunities: MoonOpportunity[] = [];
  const full = closest("full", (phase) => Math.abs(phase - 0.5));
  const newMoon = closest("new", (phase) =>
    Math.min(Math.abs(phase), Math.abs(1 - phase)),
  );
  if (full) opportunities.push(full);
  if (newMoon) opportunities.push(newMoon);

  return { days: candidates.map(({ day }) => day), opportunities };
}

/** Rank only clear nights; preserve forecast order on ties. */
export function bestViewingNight(forecast: SevenDayForecast, goal: "sky" | MoonOpportunity["kind"]) {
  if (goal !== "sky") return forecast.opportunities.find(({ kind }) => kind === goal)?.day;
  return forecast.days.filter((day) => day.clear).sort((a, b) =>
    a.cloudCover - b.cloudCover ||
    a.precipitationChance - b.precipitationChance ||
    b.visibilityMiles - a.visibilityMiles
  )[0];
}
