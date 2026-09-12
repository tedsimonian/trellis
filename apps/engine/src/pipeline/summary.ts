import { gardenerText } from '@trellis/agent';
import { containersNamed, formatMeasurement, uniformContainerKind } from '@trellis/domain';
import type {
  Container,
  Forecast,
  GardenSpace,
  Location,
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
 * Who wrote one of a garden's own strings.
 *
 * The three tables below are exported because they are this repository's
 * statement of which of a garden's fields a person supplied, and the sweep in
 * `gardener-text-is-marked.test.ts` builds its sentinel garden out of that
 * statement rather than out of a second list. So a field newly classified as
 * the gardener's enters the sweep on the day it is classified.
 *
 * `product` is a string this repository or the curated catalogue wrote: an
 * identifier, an enumeration label, a crop slug. `gardener` is a string a person
 * supplied, which reaches the model marked, per `gardenerText` in
 * `@trellis/agent`.
 */
export type TextOwner = 'gardener' | 'product';

/**
 * The string-valued fields of a shape, which are the ones a summary line can state.
 *
 * `NonNullable` rather than a bare `extends string`, so an optional string is
 * still counted: a field nobody filled in is a field somebody may fill in later.
 * An enumeration label is a string too and is classified along with the rest,
 * which is the small tax that makes the table total.
 */
export type TextFieldsOf<TRow> = {
  [TKey in keyof TRow]-?: NonNullable<TRow[TKey]> extends string ? TKey : never;
}[keyof TRow];

/**
 * Which of a garden space's own strings the gardener wrote.
 *
 * Total over the shape, so a string added to `gardenSpaceSchema` fails to
 * typecheck until somebody has said which side it falls on. That is the whole
 * mechanism: three gardener-owned fields reached the reviewer unmarked because
 * the answer was given field by field, and a field-by-field answer loses to the
 * fourth field.
 *
 * `name` is written through `set_space_name` and is the gardener's own name for
 * their bed.
 */
export const SPACE_TEXT_OWNER: Readonly<Record<TextFieldsOf<GardenSpace>, TextOwner>> = {
  id: 'product',
  name: 'gardener',
  exposure: 'product',
  placement: 'product',
  purpose: 'product',
  shade_level: 'product',
  grow_light: 'product',
  resting_since: 'product',
  rest_offered_on: 'product',
  still_tending_said_on: 'product',
  rested_while_away_on: 'product',
};

/**
 * Which of a container's own strings the gardener wrote.
 *
 * `label` is written through `set_container_label`. It is also what the
 * generator copies into the `container_label` slot, which is why
 * `GARDENER_TYPED_SLOTS` in `@trellis/domain` names that slot: the same typed
 * string reaches the reviewer twice, once in this summary and once in the values
 * of every candidate about the container.
 */
export const CONTAINER_TEXT_OWNER: Readonly<Record<TextFieldsOf<Container>, TextOwner>> = {
  id: 'product',
  kind: 'product',
  label: 'gardener',
  // The three size answers. A band is one of a closed vocabulary this product
  // declares in `data/enums`, so a gardener chooses one and never writes one,
  // exactly as they choose a `kind`.
  depth_band: 'product',
  length_band: 'product',
  width_band: 'product',
  growing_medium: 'product',
  resting_since: 'product',
};

/**
 * Which of a location's own strings the gardener supplied.
 *
 * `label` is the awkward one and is marked anyway. A gardener does not type it:
 * `labelOf` in `apps/app/src/onboarding/geocode.ts` writes it from the
 * geocoder's own match, so on the app's own path it is a third party's word for
 * a town. But `create_garden` takes a document and writes whatever label the
 * client sent, so it is not this product's copy by any route, and the mark
 * claims only that a person supplied it.
 */
export const LOCATION_TEXT_OWNER: Readonly<Record<TextFieldsOf<Location>, TextOwner>> = {
  label: 'gardener',
  timezone: 'product',
  country: 'product',
  admin1: 'product',
  source: 'product',
};

/**
 * One of a row's strings, marked where the gardener supplied it.
 *
 * The table is what makes the marking unforgettable and this function is what
 * makes the table load bearing: a line that states a field reads it here rather
 * than reaching into the row, so classifying a field and marking it are one act.
 *
 * @param owners - Which of that shape's strings the gardener wrote.
 * @returns A reader over one row of that shape.
 */
function statedBy<TRow>(owners: Readonly<Record<TextFieldsOf<TRow>, TextOwner>>) {
  return (row: TRow, key: TextFieldsOf<TRow>): string => {
    const written = String(row[key]);
    return owners[key] === 'gardener' ? gardenerText(written) : written;
  };
}

/** What a garden space states about itself, marked. */
const spaceText = statedBy<GardenSpace>(SPACE_TEXT_OWNER);

/** What a container states about itself, marked. */
const containerText = statedBy<Container>(CONTAINER_TEXT_OWNER);

/** What a location states about itself, marked. */
const locationText = statedBy<Location>(LOCATION_TEXT_OWNER);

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
  const where =
    container === undefined ? 'somewhere in the space' : containerText(container, 'label');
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
    `${spaceText(space, 'name')}: an ${space.exposure} space at ` +
    `${locationText(space.location, 'label')}, ${containersNamed(kind, total)}.`;
  const lines = space.plantings.map((planting) => plantingLine(space, planting));
  return [header, ...lines].join('\n');
}

/**
 * What a day's line says about its frost.
 *
 * A day no national model answered for states no band, and prose written from a
 * field can be false where the field is not: printing an empty band would read
 * to the model as a day with no frost, which is the one reading this product
 * spends a warning to avoid. So the line says nobody answered.
 *
 * **It is this summary's alone, and the sentence is safe because of whose
 * prompt it is in.** This one is the reviewer's, which may only veto and never
 * writes a word a gardener sees, so naming our own sourcing here is free. The
 * clause writer's prompt is the one a model has any say over the output of, and
 * it states no fact of its own at all: it offers sentences this engine already
 * wrote and proved, so our sourcing cannot travel into a card through it, and
 * `SOURCING_PATTERN` in `packages/agent` refuses one that somehow did.
 *
 * @param day - The forecast day.
 * @returns The band, or the sentence that stands in for a night nobody forecast.
 */
function frostText(day: Forecast['days'][number]): string {
  return day.frost_band ?? 'not answered by any model';
}

/** One day of the forecast, as a line of the forecast summary. */
function forecastLine(day: Forecast['days'][number], units: UnitPreferences): string {
  const low = formatMeasurement({ value: day.temperature_min_c, unit: 'C' }, units);
  const high = formatMeasurement({ value: day.temperature_max_c, unit: 'C' }, units);
  const rain = formatMeasurement({ value: day.precipitation_mm, unit: 'mm' }, units);
  return `${day.date}: ${low} to ${high}, ${rain} of rain, frost ${frostText(day)}`;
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
  // The recording's own first few rows, and deliberately not a stretch of
  // calendar. This is the one reader of the forecast in the engine that takes
  // the wire shape rather than `ForecastReading`, because it describes what was
  // recorded rather than deciding anything from it: each line names its own
  // date, so no row's place in the list is read as a fact about the calendar.
  const lines = forecast.days.slice(0, SUMMARISED_DAYS).map((day) => forecastLine(day, units));
  return [header, ...lines].join('\n');
}
