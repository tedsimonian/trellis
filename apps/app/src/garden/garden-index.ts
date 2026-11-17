import { tokens } from '@trellis/design-tokens';
import {
  type CalendarDay,
  CONTAINER_KIND_VALUES,
  containersNamed,
  type GardenSpace,
  isResting,
  type Task,
} from '@trellis/domain';

import { calendarDayAndShortMonth } from '../model/calendar';
import { plantsStanding } from '../model/plant-count';
import { drawnTextWidth } from '../layout/text-advance';
import { needOf, outranks, pressureRank, type Need } from './attention';
import {
  CAPTION_JOINER,
  EXPOSURE_WORDS,
  nextOn,
  plantsStandingLabel,
  NOTHING_DATED,
  RESTING,
} from './copy';

export interface SpaceRow {
  readonly spaceId: string;
  readonly name: string;
  readonly meta: string;
  readonly need: Need | null;
  readonly next: string | null;
  readonly nextDate: CalendarDay | null;
  readonly resting: boolean;
}

export interface GardenIndex {
  readonly asking: readonly SpaceRow[];
  readonly quiet: readonly SpaceRow[];
  readonly resting: readonly SpaceRow[];
  readonly spaces: number;
}

export interface SpaceTasks {
  readonly space: GardenSpace;
  readonly tasks: readonly Task[];
}

export const INDEX_PILL_PADDING_X = 10;

const INDEX_ROW_GAPS = 1;

const META_STEP = 'bodyMedium';

function trailingWidth(need: Need | null, next: string | null): number {
  if (need === null) return drawnTextWidth(next ?? NOTHING_DATED, 'counted');
  return drawnTextWidth(need.word, 'label') + INDEX_PILL_PADDING_X * 2;
}

function metaTrack(trackWidth: number, trailing: number): number {
  return trackWidth - tokens.space.sm * INDEX_ROW_GAPS - trailing;
}

function fits(head: string, tail: string, track: number): boolean {
  return drawnTextWidth([head, tail].join(CAPTION_JOINER), META_STEP) <= track;
}

const CONTAINER_KIND_JOINER = ', ';

function containersOf(space: GardenSpace): string {
  const named = CONTAINER_KIND_VALUES.flatMap((kind) => {
    const count = space.containers
      .filter((container) => container.kind === kind)
      .reduce((total, container) => total + container.quantity, 0);
    return count === 0 ? [] : [containersNamed(kind, count)];
  });
  return named.length === 0 ? containersNamed(null, 0) : named.join(CONTAINER_KIND_JOINER);
}

function metaOf(space: GardenSpace, track: number): string {
  const exposure = EXPOSURE_WORDS[space.exposure];
  const sameAsName = space.name.trim().toLowerCase() === exposure.toLowerCase();
  const head = [sameAsName ? null : exposure, containersOf(space)]
    .filter((part) => part !== null)
    .join(CAPTION_JOINER);
  const tail = plantsStandingLabel(plantsStanding(space.plantings));
  if (tail === null) return head;
  return fits(head, tail, track) ? [head, tail].join(CAPTION_JOINER) : head;
}

function needIn(tasks: readonly Task[], at: Date): Need | null {
  let strongest: Need | null = null;
  for (const task of tasks) {
    const need = needOf(task, at);
    if (strongest === null || outranks(need, strongest)) strongest = need;
  }
  return strongest;
}

function rowOf(
  entry: SpaceTasks,
  at: Date,
  nextDate: CalendarDay | null,
  trackWidth: number,
): SpaceRow {
  const resting = isResting(entry.space);
  const need = resting ? null : needIn(entry.tasks, at);
  const next = restingNext(resting, nextDate);
  return {
    spaceId: entry.space.id,
    name: entry.space.name,
    meta: metaOf(entry.space, metaTrack(trackWidth, trailingWidth(need, next))),
    need,
    next,
    nextDate: resting ? null : nextDate,
    resting,
  };
}

function restingNext(resting: boolean, nextDate: CalendarDay | null): string | null {
  if (resting) return RESTING;
  return nextDate === null ? null : nextOn(calendarDayAndShortMonth(nextDate));
}

function compareAsking(left: SpaceRow, right: SpaceRow): number {
  return pressureRank(left.need?.role ?? 'rest') - pressureRank(right.need?.role ?? 'rest');
}

function compareQuiet(left: SpaceRow, right: SpaceRow): number {
  if (left.nextDate === right.nextDate) return 0;
  if (left.nextDate === null) return 1;
  if (right.nextDate === null) return -1;
  return left.nextDate < right.nextDate ? -1 : 1;
}

export function gardenIndex(
  spaces: readonly SpaceTasks[],
  at: Date,
  nextDates: ReadonlyMap<string, CalendarDay>,
  trackWidth: number,
): GardenIndex {
  const rows = spaces.map((entry) =>
    rowOf(entry, at, nextDates.get(entry.space.id) ?? null, trackWidth),
  );
  const resting = rows.filter((row) => row.resting);
  const awake = rows.filter((row) => !row.resting);
  const asking = awake.filter((row) => row.need !== null).sort(compareAsking);
  const quiet = awake.filter((row) => row.need === null).sort(compareQuiet);
  return {
    asking,
    quiet,
    resting,
    spaces: rows.length,
  };
}
