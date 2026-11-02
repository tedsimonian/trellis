// The model layer that decisions/0052 keeps until packages/agent is deleted. Each entry is `file: name`.
export const DORMANT_MODEL_LAYER: ReadonlySet<string> = new Set([
  'packages/agent/src/layer.ts: createAgentLayer',
  'packages/agent/src/router.ts: promotesWhileDegraded',
  'packages/task-engine/src/synthesise.ts: renderedSlots',
  'packages/task-engine/src/weather-clauses.ts: establishedWeatherClauses',
  'packages/task-engine/src/weather-clauses.ts: jobWeather',
  'packages/weather/src/source.ts: resolveForecast',
]);
