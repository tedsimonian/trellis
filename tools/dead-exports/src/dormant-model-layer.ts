// Exports kept unused on purpose: the weather-clause helpers (decisions/0076) and the forecast resolver (decisions/0052). Each entry is `file: name`.
export const DORMANT_MODEL_LAYER: ReadonlySet<string> = new Set([
  'packages/task-engine/src/synthesise.ts: renderedSlots',
  'packages/task-engine/src/weather-clauses.ts: establishedWeatherClauses',
  'packages/task-engine/src/weather-clauses.ts: jobWeather',
  'packages/weather/src/source.ts: resolveForecast',
]);
