import type { VisualCrossingDay } from "../types/visualcrossing";
import { determineMoonPhase } from "./determineMoonPhase";
import { sunsetLabel } from "./formatTime";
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

const calendarDate = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function bySky(a: ForecastDay, b: ForecastDay) {
  return a.cloudCover - b.cloudCover ||
    a.precipitationChance - b.precipitationChance ||
    b.visibilityMiles - a.visibilityMiles;
}

export function buildSevenDayForecast(days: readonly VisualCrossingDay[]): SevenDayForecast {
  if (!Array.isArray(days)) return { days: [], opportunities: [] };
  const seen = new Set<string>();
  const forecast: ForecastDay[] = [];
  const best: Partial<Record<MoonOpportunity["kind"], { day: ForecastDay; distance: number }>> = {};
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
    seen.add(source.datetime);
    const day: ForecastDay = {
      date: calendarDate.format(date),
      condition: source.conditions,
      phase: determineMoonPhase(source.moonphase),
      clear: /^clear(?: skies)?$/i.test(source.conditions.trim()),
      cloudCover: source.cloudcover,
      precipitationChance: source.precipprob,
      visibilityMiles: toMiles(source.visibility, "km"),
      sunset: sunsetLabel(source.sunset),
    };
    forecast.push(day);
    if (!day.clear) continue;

    const phase = source.moonphase;
    const fullDistance = Math.abs(phase - 0.5);
    const kind = fullDistance <= 0.25 ? "full" : "new";
    const distance = kind === "full" ? fullDistance : Math.min(phase, 1 - phase);
    if (distance > PHASE_TOLERANCE + Number.EPSILON) continue;

    const previous = best[kind];
    // Opposite sides of the same phase (e.g. 0.99 and 0.01) can differ by an ULP.
    const delta = previous ? distance - previous.distance : 0;
    if (!previous || delta < -Number.EPSILON ||
        (Math.abs(delta) <= Number.EPSILON && bySky(day, previous.day) < 0)) {
      best[kind] = { day, distance };
    }
  }
  const opportunities: MoonOpportunity[] = [];
  if (best.full) opportunities.push({ kind: "full", day: best.full.day });
  if (best.new) opportunities.push({ kind: "new", day: best.new.day });
  return { days: forecast, opportunities };
}

export function bestViewingNight(forecast: SevenDayForecast, goal: "sky" | MoonOpportunity["kind"]) {
  if (goal !== "sky") return forecast.opportunities.find(({ kind }) => kind === goal)?.day;
  let best: ForecastDay | undefined;
  for (const day of forecast.days) {
    if (day.clear && (!best || bySky(day, best) < 0)) best = day;
  }
  return best;
}
