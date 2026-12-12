import type { VisualCrossing } from "../types/";
import { useState } from "react";
import { sunsetLabel } from "../utils/formatTime";
import { toMiles } from "../utils/toMiles";
import { bestViewingNight, buildSevenDayForecast, type MoonOpportunity } from "../utils/buildSevenDayForecast";

const percentage = (value?: number) =>
  typeof value === "number" && value >= 0 && value <= 100 ? `${value}%` : "Unavailable";

interface ConditionsProps {
  data: VisualCrossing;
}

export const Conditions = ({ data }: ConditionsProps) => {
  const [view, setView] = useState<"current" | "forecast">("current");
  const [goal, setGoal] = useState<"sky" | MoonOpportunity["kind"]>("sky");
  const cc = data.currentConditions;
  const visibility = cc?.visibility;
  const visibilityLabel = Number.isFinite(visibility) && visibility >= 0
    ? `${toMiles(visibility, "km")} miles`
    : "Unavailable";
  const forecast = buildSevenDayForecast(data.days);
  const pick = bestViewingNight(forecast, goal);
  const opportunityStatement =
    forecast.days.length === 0
      ? "The weekly forecast is unavailable. Check back later."
      : forecast.opportunities.length === 0
      ? "No clear full or new moon night is forecast in the next 7 days."
      : forecast.opportunities
          .map((opportunity: MoonOpportunity) =>
            `Clear skies are forecast for the ${opportunity.kind} moon on ${opportunity.day.date}.`,
          )
          .join(" ");

  return (
    <section className="panel animate-rise-in p-6 sm:p-8">
      <h2 className="font-herculanum text-2xl sm:text-3xl text-center">Conditions</h2>
      <p className="mt-3 max-w-[60ch] leading-relaxed text-ink-soft">{data.description}</p>
      <p className="mt-3 max-w-[60ch] leading-relaxed text-ink-soft">
        {opportunityStatement}
      </p>

      <div
        className="mt-6 flex justify-center gap-2"
        role="group"
        aria-label="Conditions view"
      >
        <button
          type="button"
          className={`btn px-4 py-2 text-sm ${view === "current" ? "btn-primary" : "btn-ghost"}`}
          aria-pressed={view === "current"}
          onClick={() => setView("current")}
        >
          Current
        </button>
        <button
          type="button"
          className={`btn px-4 py-2 text-sm ${view === "forecast" ? "btn-primary" : "btn-ghost"}`}
          aria-pressed={view === "forecast"}
          onClick={() => setView("forecast")}
        >
          7-day forecast
        </button>
      </div>

      {view === "current" ? (
        <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
          <div>
            <dt className="stat-label">Cloud cover</dt>
            <dd className="stat-value mt-1.5">{percentage(cc?.cloudcover)}</dd>
          </div>
          <div>
            <dt className="stat-label">Precipitation</dt>
            <dd className="stat-value mt-1.5">{percentage(cc?.precipprob)}</dd>
          </div>
          <div>
            <dt className="stat-label">Visibility</dt>
            <dd className="stat-value mt-1.5">{visibilityLabel}</dd>
          </div>
          <div>
            <dt className="stat-label">Sunset</dt>
            <dd className="stat-value mt-1.5">{sunsetLabel(cc?.sunset)}</dd>
          </div>
        </dl>
      ) : (
        <>
          {forecast.days.length > 0 && (
            <div className="mt-6 rounded-2xl border border-[var(--hairline)] p-4">
              <h3 className="font-semibold text-ink">Pick a night</h3>
              <div role="group" aria-label="Viewing goal" className="mt-3 flex flex-wrap gap-2">
                {(["sky", "full", "new"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={goal === value}
                    className={`btn px-4 py-2 text-sm ${goal === value ? "btn-primary" : "btn-ghost"}`}
                    onClick={() => setGoal(value)}
                  >
                    {value === "sky" ? "Clearest sky" : value === "full" ? "Near full moon" : "Near new moon"}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-sm text-ink-soft" role="status">
                {pick
                  ? `${pick.date} · ${pick.phase} · ${pick.cloudCover}% cloud cover · Sunset: ${pick.sunset}`
                  : goal === "sky"
                    ? "No clear nights in this forecast."
                    : `No clear night near a ${goal} moon. Try Clearest sky.`}
              </p>
              <p className="mt-2 text-sm text-ink-soft">
                {goal === "sky"
                  ? "Clear nights with the least cloud cover come first, then lower rain chances and better visibility."
                  : "The closest phase within 5% of a lunar cycle wins. Clearer skies break ties."}
                {" "}Daily forecasts, not hour-by-hour viewing conditions.
              </p>
            </div>
          )}
          <ol className="mt-6 divide-y divide-[var(--hairline)]" aria-label="7-day forecast">
            {forecast.days.map((day) => (
              <li key={day.date} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h3 className="font-semibold text-ink">{day.date}</h3>
                  <p className="text-sm text-ink-soft">{day.condition} · {day.phase}</p>
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4 sm:gap-y-3">
                  <div className="flex items-baseline justify-between gap-2 sm:block">
                    <dt className="stat-label">Cloud cover</dt>
                    <dd className="text-sm font-semibold text-ink sm:mt-1">{day.cloudCover}%</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 sm:block">
                    <dt className="stat-label">Precipitation</dt>
                    <dd className="text-sm font-semibold text-ink sm:mt-1">
                      {day.precipitationChance}%
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 sm:block">
                    <dt className="stat-label">Visibility</dt>
                    <dd className="text-sm font-semibold text-ink sm:mt-1">
                      {day.visibilityMiles} miles
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 sm:block">
                    <dt className="stat-label">Sunset</dt>
                    <dd className="text-sm font-semibold text-ink sm:mt-1">{day.sunset}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
};
