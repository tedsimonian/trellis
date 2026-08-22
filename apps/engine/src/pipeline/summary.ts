import { containersNamed, formatMeasurement, uniformContainerKind } from '@trellis/domain';
import type { Forecast, GardenSpace, UnitPreferences } from '@trellis/domain';

/**
 * The two summaries the reviewer is given, written once here.
 *
 * The review pass is shown the garden and the forecast the candidates were
 * generated against, and both arrive already written. Writing them here rather
 * than in `packages/agent` keeps that package about models: it knows how to ask
 * one and what to refuse from it, and it has no business knowing what a raised
 * bed is.
 *
 * Every temperature goes through the conversion layer, because the gardener's
 * setting governs every figure the product states and the model is being asked
 * to reason about the same numbers the gardener will read.
 */

/** How many days of the forecast the summary states. The whole horizon it was given. */
const SUMMARISED_DAYS = 7;

/** One planting, as a line of the garden summary. */
function plantingLine(space: GardenSpace, index: number): string {
  const planting = space.plantings[index];
  if (planting === undefined) return '';
  const container = space.containers.find((row) => row.id === planting.container_id);
  const where = container === undefined ? 'somewhere in the space' : container.label;
  return `${planting.crop_slug} in the ${where}, ${planting.status}, at the ${planting.current_stage_key} stage since ${planting.stage_entered_on}`;
}

/**
 * What is growing in this garden and where, in one already-written summary.
 *
 * @param space - The garden space.
 * @returns The summary.
 */
export function gardenSummary(space: GardenSpace): string {
  const kind = uniformContainerKind(space.containers);
  const total = space.containers.reduce((count, row) => count + row.quantity, 0);
  const header =
    `${space.name}: an ${space.exposure} space at ${space.location.label}, ` +
    `${containersNamed(kind, total)}.`;
  const lines = space.plantings.map((_planting, index) => plantingLine(space, index));
  return [header, ...lines].join('\n');
}

/** One day of the forecast, as a line of the forecast summary. */
function forecastLine(day: Forecast['days'][number], units: UnitPreferences): string {
  const low = formatMeasurement({ value: day.temperature_min_c, unit: 'C' }, units);
  const high = formatMeasurement({ value: day.temperature_max_c, unit: 'C' }, units);
  const rain = formatMeasurement({ value: day.precipitation_mm, unit: 'mm' }, units);
  return `${day.date}: ${low} to ${high}, ${rain} of rain, frost ${day.frost_band}`;
}

/**
 * The forecast the candidates were generated against, already summarised.
 *
 * @param forecast - The forecast.
 * @param units - The gardener's two unit settings.
 * @returns The summary.
 */
export function forecastSummary(forecast: Forecast, units: UnitPreferences): string {
  const header = `Forecast for ${forecast.cell_key}, issued ${forecast.issued_at}.`;
  const lines = forecast.days.slice(0, SUMMARISED_DAYS).map((day) => forecastLine(day, units));
  return [header, ...lines].join('\n');
}
