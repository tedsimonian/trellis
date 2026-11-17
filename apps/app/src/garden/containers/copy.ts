import {
  formatMeasurement,
  type Measurement,
  type PlanterSize,
  type ReadinessMark,
  type UnitPreferences,
} from '@trellis/domain';

import { calendarDayAndShortMonth } from '../../model/calendar';
import type { PlantCountChange } from '../../model/season-changes';
import { sentenceCase } from '../../model/words';
import { PLANTER_SIZE_NAME } from '../setup/onboarding-copy';

export const THAT_IS_HOW_MANY = 'Save';

export const HAVE_IT = 'I have it';

export const NEED_IT = 'I need it';

export const GROWS_IN = 'Grows in';

export const FILL = 'Soil';

export const SPACING = 'Spacing';

export const SHOW_WHAT_THE_PLANTS_NEED = 'What the plants need';

export const HIDE_WHAT_THE_PLANTS_NEED = 'Hide';

export const NOTHING_CURATED = 'Not known for this plant.';

export function putOnTheListLabel(outstanding: number): string | null {
  if (outstanding <= 0) return null;
  return `Add ${String(outstanding)} to my tasks`;
}

export const MARK_THEM_OFF = 'Tap Done on each task when you have it.';

export const NOTHING_OUTSTANDING = 'You have everything these plants need.';

export const I_HAVE_THEM = 'I have them';

export const I_NEED_THEM = 'I need them';

export const PLANTERS_NOTED: Readonly<Record<ReadinessMark, string | null>> = {
  have_it: "Got it. I won't ask again.",
  need_it: null,
  not_said: null,
};

export const I_HAVE_SOME_OF_THEM = 'I have some of them';

export function spacingLine(from: Measurement, to: Measurement, units: UnitPreferences): string {
  const low = formatMeasurement(from, units);
  const high = formatMeasurement(to, units);
  return low === high ? `${low} between plants.` : `${low} to ${high} between plants.`;
}

export function supportForEachPlant(support: string): string {
  return `a ${support} for each plant`;
}

export const PAUSING_AND_REMOVING_CONTAINERS = 'Pause or remove';

export function containerRestingClause(since: string): string {
  return `paused since ${calendarDayAndShortMonth(since)}`;
}

export const SIZE = 'Size';

export const QUANTITY = 'Quantity';

export function plantCountsWillChange(changes: readonly PlantCountChange[]): string | null {
  if (changes.length === 0) return null;
  return changes
    .map(
      (change) =>
        `${sentenceCase(change.cropName)} will go from ${String(change.from)} to ${String(change.to)}.`,
    )
    .join(' ');
}

export function containerCountSaved(
  label: string,
  count: number,
  noun: string,
  changes: readonly PlantCountChange[],
): string {
  const counted = `${sentenceCase(label)} now ${String(count)} ${noun}.`;
  const plants = changes.map(
    (change) => `${sentenceCase(change.cropName)} now ${String(change.to)}.`,
  );
  return [counted, ...plants].join(' ');
}

export const VOLUME = 'Volume';

export function volumeLine(amount: string, quantity: number): string {
  return quantity > 1 ? `About ${amount} each` : `About ${amount}`;
}

const NONE = 'None';

export const TAKE_THESE_OUT = 'Remove these';

export function takeThisOut(noun: string): string {
  return `Remove this ${noun}`;
}

export function plantsGoTooLine(plants: number, containers: number): string {
  const one = containers === 1;
  if (plants === 0) return one ? 'Nothing is growing in it' : 'Nothing is growing in them';
  const noun = plants === 1 ? 'plant' : 'plants';
  return `${one ? 'Its' : 'Their'} ${String(plants)} ${noun} will be removed too`;
}

export function plantNamesValue(names: readonly string[]): string {
  const [first, ...rest] = names;
  if (first === undefined) return NONE;
  return [first, ...rest.map((name) => name.toLowerCase())].join(', ');
}

export function tooShallowForLabel(name: string): string {
  return `Too shallow for ${name.toLowerCase()}`;
}

export function needsSoilDepthLine(needs: string): string {
  return `Needs ${needs} of soil`;
}

export const NOTHING_IN_THEM_YET = 'nothing in them yet';

export const NOTHING_IN_THEM_NOW = 'nothing in them now';

export const NOTHING_YET = 'nothing yet';

export const NOTHING_NOW = 'nothing now';

const SIZE_NOT_SAID_YET = 'size not set';

export function containerSizeClause(size: {
  readonly depth: string | null;
  readonly length: string | null;
  readonly width: string | null;
  readonly planter: PlanterSize | null;
}): string {
  const said = [
    size.planter === null
      ? acrossClause(size.length, size.width)
      : PLANTER_SIZE_NAME[size.planter].toLowerCase(),
    size.depth?.toLowerCase() ?? null,
  ];
  const clauses = said.filter((clause) => clause !== null);
  return clauses.length === 0 ? SIZE_NOT_SAID_YET : clauses.join(', ');
}

function acrossClause(length: string | null, width: string | null): string | null {
  if (length === null || width === null) return null;
  return `${length.toLowerCase()} by ${width.toLowerCase()}`;
}
