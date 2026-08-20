import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  containerCount,
  containersNamed,
  uniformContainerKind,
  type GardenSpace,
  type Task,
} from '@trellis/domain';

import { dayAndShortMonth } from '../day/calendar';
import { needOf, needsByContainer, outranks, pressureRank, type Need } from './attention';
import { indexSummary, nextOn, plantingsCounted, sentenceCase, shortlistMeta } from './copy';
import { plantsByContainer } from './planting';
import { plotScene, type PlotScene } from './plot';
import { containerRung } from './scale';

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
 * How many plantings a row names before it counts them instead.
 *
 * Three, which is read off `garden-scale.html`'s own index rather than chosen:
 * its longest tail is `2 beds · lettuce, radish, carrots` and every other named
 * row is shorter, so three is the most that card ever spells out. The cap counts
 * plantings and not crops because that is the only reading both of its counted
 * rows fit: the front border grows one crop and is still counted, at `Open
 * ground · 9 plantings`.
 *
 * The row height is what the cap is really for. A subtitle is one line on every
 * row that card draws, and an eleven-crop allotment spelled out took the app's
 * row from one line to five and pushed the whole screen down under it.
 */
const NAMED_PLANTINGS_MAX = 3;

/**
 * What a row says is in a space, after the containers it is in.
 *
 * Named while a space holds few enough plantings to name, and counted once it
 * does not, which is the ladder the card's own rows walk.
 *
 * @param space - The space.
 * @param crops - The curated records, keyed by slug.
 * @returns The tail of the line, or null where nothing is planted at all.
 */
function heldIn(space: GardenSpace, crops: ReadonlyMap<string, CropRecord>): string | null {
  const planted = cropsIn(space, crops);
  if (planted.length === 0) return null;
  if (space.plantings.length > NAMED_PLANTINGS_MAX) {
    return plantingsCounted(space.plantings.length);
  }
  return planted.join(', ');
}

/**
 * What a row says about a space under its name.
 *
 * The containers are named by their kind wherever they are all one kind, which
 * is what `garden-scale.html` writes on every row of its own index: `4 pots`, `2
 * trays`, `2 beds`, `3 grow bags`, `Open ground`. The category word is what a
 * mixture is called, and the one row that card draws it on is the allotment,
 * which holds beds, pots, trays and open ground at once.
 *
 * A space so big that its own screen has stopped drawing all of it says how much
 * of it is asking, and says it in the words that screen says it in: the card
 * draws `14 containers · 3 asking` on the allotment's index row and on the
 * allotment's own app bar, which is one sentence about one space rather than
 * two. It is only said where something really is asking, because a count on a
 * space that is perfectly fine is the crowding this screen exists to prevent.
 *
 * @param space - The space.
 * @param crops - The curated records, keyed by slug.
 * @param asking - How many of its containers want something today.
 * @returns The line under the space's name.
 */
function metaOf(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  asking: number,
): string {
  const held = containersNamed(uniformContainerKind(space.containers), containerCount(space));
  if (asking > 0 && containerRung(containerCount(space)) === 'asking') {
    return shortlistMeta(held, asking);
  }
  const tail = heldIn(space, crops);
  return tail === null ? sentenceCase(held) : `${sentenceCase(held)} · ${tail}`;
}

/** The most pressing thing a space is asking for, or null where it is asking for nothing. */
function needIn(tasks: readonly Task[], at: Date): Need | null {
  let held: Need | null = null;
  for (const task of tasks) {
    const need = needOf(task, at);
    if (held === null || outranks(need, held)) held = need;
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
    meta: metaOf(entry.space, crops, needsByContainer(entry.space, entry.tasks, at).size),
    need: needIn(entry.tasks, at),
    next: nextDate === null ? null : nextOn(dayAndShortMonth(nextDate)),
    nextDate,
  };
}

/**
 * Asking rows walk in order of pressure; ties keep the order the spaces were
 * added in.
 *
 * The ladder is `PRESSURE_ORDER` and lives with the ring that reads it, because
 * a row's word and a container's ring are one statement about the same jobs.
 */
function compareAsking(left: SpaceRow, right: SpaceRow): number {
  return pressureRank(left.need?.role ?? 'rest') - pressureRank(right.need?.role ?? 'rest');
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
