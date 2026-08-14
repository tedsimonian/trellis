import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  containerCount,
  containersNamed,
  uniformContainerKind,
  type GardenSpace,
  type Task,
} from '@trellis/domain';

import { dayAndShortMonth } from '../day/calendar';
import { needOf, type Need } from './attention';
import { indexSummary, nextOn, sentenceCase } from './copy';
import { plantsByContainer } from './planting';
import { plotScene, type PlotScene } from './plot';

/**
 * The garden index: one row per space, sorted by what needs you.
 *
 * A screen rather than a picker, because the answer deserves a screen. A tab bar
 * caps at five and a dropdown hides the one fact that matters, which is which
 * space is asking. The rows are grouped into what wants something and what is
 * growing quietly, and a quiet space is one tap away rather than folded shut.
 *
 * Nothing here is alphabetical. A garden is not a filing system and the order a
 * gardener wants is the order they should walk it in.
 */

/** One space, as the index lists it. */
export interface SpaceRow {
  readonly spaceId: string;
  readonly name: string;
  /** The space's own shape, drawn small at the head of the row. */
  readonly scene: PlotScene;
  /** What is in it: how many containers, and which crops. */
  readonly meta: string;
  /** What it is asking for, or null where it is asking for nothing. */
  readonly need: Need | null;
  /** When its next dated thing falls, in words, or null where it has none. */
  readonly next: string | null;
  /** The same date unformatted, which is what the quiet group is sorted on. */
  readonly nextDate: string | null;
}

/** The index, in the two groups it draws. */
export interface GardenIndex {
  readonly asking: readonly SpaceRow[];
  readonly quiet: readonly SpaceRow[];
  /** The sentence under the rows, or null where nothing is asking. */
  readonly summary: string | null;
}

/** One space and the jobs open in it today. */
export interface SpaceTasks {
  readonly space: GardenSpace;
  readonly tasks: readonly Task[];
}

/** Which hue outranks which, which is the order the asking group is walked in. */
const ROLE_ORDER = ['late', 'cold', 'due', 'growth', 'rest'] as const;

/**
 * What a row's drawing leaves out, which is the ring and nothing else.
 *
 * A ring on a thumbnail would be a second claim about what the word on the right
 * of the row already says, in a hue small enough to be the only thing a gardener
 * saw of the picture. The plants are in it: `garden-scale.html` draws every one
 * of its own row thumbnails with something growing in it, and a picture of a
 * place with nothing in it says the place is empty.
 */
const NOTHING_ASKING: ReadonlySet<string> = new Set();

/** What is growing in a space, named rather than counted. */
function cropsIn(space: GardenSpace, crops: ReadonlyMap<string, CropRecord>): readonly string[] {
  const named = new Set<string>();
  for (const planting of space.plantings) {
    const crop = crops.get(planting.crop_slug);
    if (crop !== undefined) named.add(crop.common_name.toLowerCase());
  }
  return [...named];
}

/**
 * What a row says about a space under its name.
 *
 * The containers are named by their kind wherever they are all one kind, which
 * is what `garden-scale.html` writes on every row of its own index: `4 pots`, `2
 * trays`, `2 beds`, `3 grow bags`, `Open ground`. The category word is what a
 * mixture is called, and the one row that card draws it on is the allotment,
 * which holds beds, pots, trays and open ground at once.
 */
function metaOf(space: GardenSpace, crops: ReadonlyMap<string, CropRecord>): string {
  const head = sentenceCase(
    containersNamed(uniformContainerKind(space.containers), containerCount(space)),
  );
  const planted = cropsIn(space, crops);
  return planted.length === 0 ? head : `${head} · ${planted.join(', ')}`;
}

/** The most pressing thing a space is asking for, or null where it is asking for nothing. */
function needIn(tasks: readonly Task[], at: Date): Need | null {
  let held: Need | null = null;
  for (const task of tasks) {
    const need = needOf(task, at);
    if (held === null || ROLE_ORDER.indexOf(need.role) < ROLE_ORDER.indexOf(held.role)) held = need;
  }
  return held;
}

/** One space's row. */
function rowOf(
  entry: SpaceTasks,
  crops: ReadonlyMap<string, CropRecord>,
  at: Date,
  nextDate: string | null,
): SpaceRow {
  return {
    spaceId: entry.space.id,
    name: entry.space.name,
    scene: plotScene({
      space: entry.space,
      plants: plantsByContainer(entry.space, crops),
      asking: NOTHING_ASKING,
      drawnAs: 'thumbnail',
    }),
    meta: metaOf(entry.space, crops),
    need: needIn(entry.tasks, at),
    next: nextDate === null ? null : nextOn(dayAndShortMonth(nextDate)),
    nextDate,
  };
}

/** Asking rows walk in order of pressure; ties keep the order the spaces were added in. */
function compareAsking(left: SpaceRow, right: SpaceRow): number {
  const leftRole = ROLE_ORDER.indexOf(left.need?.role ?? 'rest');
  const rightRole = ROLE_ORDER.indexOf(right.need?.role ?? 'rest');
  return leftRole - rightRole;
}

/** Quiet rows walk by when they will next want something; undated ones sit last. */
function compareQuiet(left: SpaceRow, right: SpaceRow): number {
  if (left.nextDate === right.nextDate) return 0;
  if (left.nextDate === null) return 1;
  if (right.nextDate === null) return -1;
  return left.nextDate < right.nextDate ? -1 : 1;
}

/**
 * The whole index.
 *
 * @param spaces - Each space and the jobs open in it today.
 * @param crops - The curated records, keyed by slug.
 * @param at - The instant the rows are being drawn at.
 * @param nextDates - When each space will next want something, from the season ahead.
 * @returns The two groups and the sentence under them.
 */
export function gardenIndex(
  spaces: readonly SpaceTasks[],
  crops: ReadonlyMap<string, CropRecord>,
  at: Date,
  nextDates: ReadonlyMap<string, string>,
): GardenIndex {
  const rows = spaces.map((entry) =>
    rowOf(entry, crops, at, nextDates.get(entry.space.id) ?? null),
  );
  const asking = rows.filter((row) => row.need !== null).sort(compareAsking);
  const quiet = rows.filter((row) => row.need === null).sort(compareQuiet);
  return { asking, quiet, summary: indexSummary(asking.length, quiet.length) };
}
