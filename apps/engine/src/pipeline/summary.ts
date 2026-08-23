import { containersNamed, formatMeasurement, uniformContainerKind } from '@trellis/domain';
import type {
  Forecast,
  GardenSpace,
  Planting,
  PlantingSource,
  UnitPreferences,
} from '@trellis/domain';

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

/**
 * What a planned planting is still waiting for, per how it was started.
 *
 * A bought plant is never sown: the gardener who ordered plants is waiting to
 * put them in, not to sow them.
 *
 * Keyed on the whole enumeration rather than tested against one value, so a
 * third source added to `data/enums/planting_source.yaml` fails to typecheck
 * instead of falling through to `sown` and telling the reviewer a tuber
 * planting is waiting to be sown, which is the class of false statement this
 * module was corrected to remove.
 */
const AWAITED_BY_SOURCE: Readonly<Record<PlantingSource, string>> = {
  seed: 'sown',
  seedling: 'planted out',
};

/**
 * Where a planting stands, which for a planned one is nowhere yet.
 *
 * `current_stage_key` on a `planned` planting is a destination and not a
 * position: `startingStageFor` in `packages/task-engine/src/stage.ts` parks the
 * planting on the stage it will begin at before anything has happened to it.
 * Rendering that as "at the sown stage" told the reviewer a radish nobody had
 * sown was already sown, and on 2026-08-22 that one sentence vetoed every
 * sowing and seed job the engine produced. So a planned planting says it is
 * planned, says nothing of it is in the ground, and names the stage as the one
 * it will begin at.
 *
 * The verb follows `source`, through `AWAITED_BY_SOURCE`.
 */
function standingOf(planting: Planting): string {
  if (planting.status !== 'planned') {
    return `${planting.status}, at the ${planting.current_stage_key} stage since ${planting.stage_entered_on}`;
  }
  const begun = AWAITED_BY_SOURCE[planting.source];
  return (
    `planned and not yet ${begun}; nothing of it is in the ground. ` +
    `It will begin at the ${planting.current_stage_key} stage`
  );
}

/**
 * One planting, as a line of the garden summary.
 *
 * The line leads with the planting's own identifier because that is what a
 * candidate names, and without it two plantings of one crop in one bed are the
 * same sentence twice. The reviewer read those two lines on 2026-08-22 and
 * vetoed one job for the radish being sown and the next for it being a
 * seedling, in the same batch.
 */
function plantingLine(space: GardenSpace, planting: Planting): string {
  const container = space.containers.find((row) => row.id === planting.container_id);
  const where = container === undefined ? 'somewhere in the space' : container.label;
  return `planting ${planting.id}: ${planting.crop_slug} in the ${where}, ${standingOf(planting)}`;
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
  const lines = space.plantings.map((planting) => plantingLine(space, planting));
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
