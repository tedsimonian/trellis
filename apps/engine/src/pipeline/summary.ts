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

const SUMMARISED_DAYS = 7;

type TextOwner = 'gardener' | 'product';

type TextFieldsOf<TRow> = {
  [TKey in keyof TRow]-?: NonNullable<TRow[TKey]> extends string ? TKey : never;
}[keyof TRow];

const SPACE_TEXT_OWNER: Readonly<Record<TextFieldsOf<GardenSpace>, TextOwner>> = {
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

const CONTAINER_TEXT_OWNER: Readonly<Record<TextFieldsOf<Container>, TextOwner>> = {
  id: 'product',
  kind: 'product',
  type: 'product',
  material: 'product',
  label: 'gardener',
  depth_band: 'product',
  length_band: 'product',
  width_band: 'product',
  growing_medium: 'product',
  resting_since: 'product',
};

const LOCATION_TEXT_OWNER: Readonly<Record<TextFieldsOf<Location>, TextOwner>> = {
  label: 'gardener',
  timezone: 'product',
  country: 'product',
  admin1: 'product',
  source: 'product',
};

function statedBy<TRow>(owners: Readonly<Record<TextFieldsOf<TRow>, TextOwner>>) {
  return (row: TRow, key: TextFieldsOf<TRow>): string => {
    const written = String(row[key]);
    return owners[key] === 'gardener' ? gardenerText(written) : written;
  };
}

const spaceText = statedBy<GardenSpace>(SPACE_TEXT_OWNER);

const containerText = statedBy<Container>(CONTAINER_TEXT_OWNER);

const locationText = statedBy<Location>(LOCATION_TEXT_OWNER);

const AWAITED_BY_SOURCE: Readonly<Record<PlantingSource, string>> = {
  seed: 'sown',
  seedling: 'planted out',
};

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

function plantingLine(space: GardenSpace, planting: Planting): string {
  const container = space.containers.find((row) => row.id === planting.container_id);
  const where =
    container === undefined ? 'somewhere in the space' : containerText(container, 'label');
  return `planting ${planting.id}: ${planting.crop_slug} in the ${where}, ${standingOf(planting)}`;
}

export function gardenSummary(space: GardenSpace): string {
  const kind = uniformContainerKind(space.containers);
  const total = space.containers.reduce((count, row) => count + row.quantity, 0);
  const header =
    `${spaceText(space, 'name')}: an ${space.exposure} space at ` +
    `${locationText(space.location, 'label')}, ${containersNamed(kind, total)}.`;
  const lines = space.plantings.map((planting) => plantingLine(space, planting));
  return [header, ...lines].join('\n');
}

function frostText(day: Forecast['days'][number]): string {
  return day.frost_band ?? 'not answered by any model';
}

function forecastLine(day: Forecast['days'][number], units: UnitPreferences): string {
  const low = formatMeasurement({ value: day.temperature_min_c, unit: 'C' }, units);
  const high = formatMeasurement({ value: day.temperature_max_c, unit: 'C' }, units);
  const rain = formatMeasurement({ value: day.precipitation_mm, unit: 'mm' }, units);
  return `${day.date}: ${low} to ${high}, ${rain} of rain, frost ${frostText(day)}`;
}

export function forecastSummary(forecast: Forecast, units: UnitPreferences): string {
  const header = `Forecast for ${forecast.cell_key}, issued ${forecast.issued_at}.`;
  const lines = forecast.days.slice(0, SUMMARISED_DAYS).map((day) => forecastLine(day, units));
  return [header, ...lines].join('\n');
}
