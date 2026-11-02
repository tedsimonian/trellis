import type { CropRecord } from '@trellis/crop-schema/pure';
import { tokens } from '@trellis/design-tokens';
import {
  type CalendarDay,
  containerCount,
  containersNamed,
  type GardenSpace,
  isResting,
  type Task,
  uniformContainerKind,
} from '@trellis/domain';

import { calendarDayAndShortMonth } from '../model/calendar';
import { plantCount } from '../model/plant-count';
import { drawnTextWidth } from '../layout/text-advance';
import { andList, sentenceCase } from '../model/words';
import { needOf, outranks, pressureRank, type Need } from './attention';
import {
  cropsNotNamed,
  indexSummary,
  nextOn,
  plantCountLabel,
  NOTHING_DATED,
  RESTING,
  TALLY_JOINER,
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
  readonly summary: string | null;
  readonly spaces: number;
}

export interface SpaceTasks {
  readonly space: GardenSpace;
  readonly tasks: readonly Task[];
}

function cropsIn(space: GardenSpace, crops: ReadonlyMap<string, CropRecord>): readonly string[] {
  const named = new Set<string>();
  for (const planting of space.plantings) {
    const crop = crops.get(planting.crop_slug);
    if (crop !== undefined) named.add(crop.common_name.toLowerCase());
  }
  return [...named];
}

const NAMED_PLANTINGS_MAX = 3;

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

function lineOf(head: string, tail: string): string {
  return `${head} · ${tail}`;
}

function fits(head: string, tail: string, track: number): boolean {
  return drawnTextWidth(lineOf(head, tail), META_STEP) <= track;
}

function namedTail(planted: readonly string[], head: string, track: number): string | null {
  for (let named = planted.length; named >= 1; named -= 1) {
    const tail =
      named === planted.length
        ? planted.join(TALLY_JOINER)
        : andList([...planted.slice(0, named), cropsNotNamed(planted.length - named)]);
    if (fits(head, tail, track)) return tail;
  }
  return null;
}

function countedTail(space: GardenSpace, head: string, track: number): string | null {
  const plants = plantCount(space.plantings);
  if (plants === 0) return null;
  const counted = plantCountLabel(plants);
  return fits(head, counted, track) ? counted : null;
}

function tailFor(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  head: string,
  track: number,
): string | null {
  const planted = cropsIn(space, crops);
  if (planted.length === 0) return null;
  if (space.plantings.length > NAMED_PLANTINGS_MAX) return countedTail(space, head, track);
  return namedTail(planted, head, track) ?? countedTail(space, head, track);
}

function metaOf(space: GardenSpace, crops: ReadonlyMap<string, CropRecord>, track: number): string {
  const held = containersNamed(uniformContainerKind(space.containers), containerCount(space));
  const head = sentenceCase(held);
  const tail = tailFor(space, crops, head, track);
  return tail === null ? head : lineOf(head, tail);
}

function needIn(tasks: readonly Task[], at: Date): Need | null {
  let held: Need | null = null;
  for (const task of tasks) {
    const need = needOf(task, at);
    if (held === null || outranks(need, held)) held = need;
  }
  return held;
}

function rowOf(
  entry: SpaceTasks,
  crops: ReadonlyMap<string, CropRecord>,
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
    meta: metaOf(entry.space, crops, metaTrack(trackWidth, trailingWidth(need, next))),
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
  crops: ReadonlyMap<string, CropRecord>,
  at: Date,
  nextDates: ReadonlyMap<string, CalendarDay>,
  trackWidth: number,
): GardenIndex {
  const rows = spaces.map((entry) =>
    rowOf(entry, crops, at, nextDates.get(entry.space.id) ?? null, trackWidth),
  );
  const resting = rows.filter((row) => row.resting);
  const awake = rows.filter((row) => !row.resting);
  const asking = awake.filter((row) => row.need !== null).sort(compareAsking);
  const quiet = awake.filter((row) => row.need === null).sort(compareQuiet);
  return {
    asking,
    quiet,
    resting,
    summary: indexSummary(asking.length, quiet.length),
    spaces: rows.length,
  };
}
