import type { CropRecord } from '@trellis/crop-schema/pure';
import { tokens } from '@trellis/design-tokens';
import {
  containerCount,
  containersNamed,
  isResting,
  uniformContainerKind,
  type GardenSpace,
  type Task,
} from '@trellis/domain';

import { dayAndShortMonth } from '../day/calendar';
import { drawnTextWidth } from '../layout/text-advance';
import { needOf, needsByContainer, outranks, pressureRank, type Need } from './attention';
import {
  andList,
  cropsNotNamed,
  indexSummary,
  nextOn,
  plantingsCounted,
  sentenceCase,
  shortlistMeta,
  NOTHING_DATED,
  RESTING,
  TALLY_JOINER,
} from './copy';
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
  /**
   * True where the gardener has rested the bed.
   *
   * It is a fact about the row rather than a third value of `need`, because the
   * drawing reads it twice and for two different things: the word on the right,
   * and the dashed boundary the thumbnail's own box takes.
   */
  readonly resting: boolean;
}

/** The index, in the three groups it draws. */
export interface GardenIndex {
  readonly asking: readonly SpaceRow[];
  readonly quiet: readonly SpaceRow[];
  /**
   * The beds the gardener has rested, which are last and their own group.
   *
   * `garden-paused-space.html` gives them a heading rather than sorting them to
   * the bottom of the quiet one, and the argument is the same one the two
   * existing groups rest on: a heading says why these rows are together, and a
   * resting bed is not a bed that happens to want nothing today.
   *
   * They leave the other two groups entirely rather than being counted in both,
   * so the sentence under the rows keeps meaning what it says: a resting bed is
   * not one of the others that "are fine and I will move them up".
   */
  readonly resting: readonly SpaceRow[];
  /** The sentence under the rows, or null where nothing is asking. */
  readonly summary: string | null;
  /**
   * How many spaces the gardener has, which is what the bar over the rows states.
   *
   * It is carried rather than counted off the three groups, because the field
   * that finds one bed takes rows out of them and the bar is a fact about the
   * garden rather than about the list: a gardener who has typed four letters has
   * not stopped having forty spaces. `find.ts` keeps it as it was.
   */
  readonly spaces: number;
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
 * It is a cap on how much a row is willing to say, and never a claim that what
 * it says will fit. `tailFor` is the second half of the same rule and it is the
 * half about width.
 */
const NAMED_PLANTINGS_MAX = 3;

/**
 * The drawing at the head of a row, in dp.
 *
 * `garden-scale.html` draws `.index .sp .thumb` 56 wide. The width is the
 * system's own and has no token, in the same way the window bar's track height
 * had none. `ui/garden/space-index.tsx` reads it from here rather than stating
 * it a second time, because it is now half of an arithmetic as well as a box:
 * what the drawing takes is width the line under the name does not get.
 */
export const INDEX_THUMBNAIL_WIDTH = 56;

/**
 * How wide the status pill is inside its own edge, in dp.
 *
 * `.index .sp .need` is `padding: 4px 10px`. The vertical half is the spacing
 * scale's 2xs step; the horizontal half falls between its xs and sm steps, so it
 * is stated rather than moved onto a step the system did not draw. The drawing
 * reads it from here for the same reason the thumbnail's width is here.
 */
export const INDEX_PILL_PADDING_X = 10;

/**
 * How many gaps stand between the three parts of a row.
 *
 * The drawing, the words and whatever the row carries on its right are one row
 * with a single `gap` between its children, so there are two of them.
 */
const INDEX_ROW_GAPS = 2;

/** The step the line under a space's name is drawn at, which the drawing takes too. */
const META_STEP = 'bodyMedium';

/**
 * How wide the thing on the right of a row is drawn, in dp.
 *
 * A status pill on a row that is asking and a date on one that is not, which are
 * two different steps and two different shapes. It is worked out per row rather
 * than once for the screen, because the widest of them and the narrowest differ
 * by more than a crop name is wide.
 *
 * @param need - What the space is asking for, or null where it is asking for nothing.
 * @param next - When it next wants something, in words, or null where it has no date.
 * @returns The width in dp.
 */
function trailingWidth(need: Need | null, next: string | null): number {
  if (need === null) return drawnTextWidth(next ?? NOTHING_DATED, 'counted');
  return drawnTextWidth(need.word, 'label') + INDEX_PILL_PADDING_X * 2;
}

/**
 * How much room the line under a space's name has, in dp.
 *
 * The row less the drawing, the two gaps and whatever stands on its right. The
 * words are the one part of the row that gives: the drawing is a fixed box and
 * the pill never shrinks, so this is what is left.
 *
 * @param trackWidth - The container the index is drawn in, in dp.
 * @param trailing - How wide the thing on the row's right is, in dp.
 * @returns The room the line has, in dp.
 */
function metaTrack(trackWidth: number, trailing: number): number {
  return trackWidth - INDEX_THUMBNAIL_WIDTH - tokens.space.sm * INDEX_ROW_GAPS - trailing;
}

/** One whole line, from the head of it and whichever tail is being tried. */
function lineOf(head: string, tail: string): string {
  return `${head} · ${tail}`;
}

/** Whether a whole line stands inside the room the row has for it. */
function fits(head: string, tail: string, track: number): boolean {
  return drawnTextWidth(lineOf(head, tail), META_STEP) <= track;
}

/**
 * The crops a row names, and a count of the ones it could not.
 *
 * **It names what fits whole and counts the rest.** The captain settled it on
 * 21 August 2026, after the Back beds row read `4 containers · lettuce, radish,
 * ch…`: a crop name cut in half is the app inventing an abbreviation the curated
 * catalogue does not hold, and a bare count throws away the naming a gardener
 * scans this screen for. So the longest list that fits is the one drawn, and
 * whatever is left of the list is counted at the end of it.
 *
 * The count is of crops and not of plantings, because it is the last item of a
 * list of crops. A complete list keeps the card's own commas and takes no `and`
 * at all, which is what `garden-scale.html` draws: `2 beds · lettuce, radish,
 * carrots`.
 *
 * @param planted - Every crop in the space, in the order they were planted.
 * @param head - What the line already says, which is the containers.
 * @param track - How much room the line has, in dp.
 * @returns The tail, or null where not even one name fits.
 */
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

/**
 * The rung under the names: how many plantings there are.
 *
 * Null where even that does not fit, which leaves the row saying what its
 * containers are and nothing else. That is a window narrower than any phone the
 * design system draws, and it is still a row rather than a truncation.
 *
 * @param space - The space.
 * @param head - What the line already says.
 * @param track - How much room the line has, in dp.
 * @returns The tail, or null where the row can only carry its containers.
 */
function countedTail(space: GardenSpace, head: string, track: number): string | null {
  const counted = plantingsCounted(space.plantings.length);
  return fits(head, counted, track) ? counted : null;
}

/**
 * What a row says is in a space, after the containers it is in.
 *
 * Named while a space holds few enough plantings to name, and counted once it
 * does not, which is the ladder the card's own rows walk. Width is the second
 * reason to take the rung below: a row that would have named three crops names
 * as many of them as fit and counts the rest.
 *
 * @param space - The space.
 * @param crops - The curated records, keyed by slug.
 * @param head - What the line already says, which is the containers.
 * @param track - How much room the line has, in dp.
 * @returns The tail of the line, or null where nothing is planted or nothing fits.
 */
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
 * @param track - How much room the line has, in dp.
 * @returns The line under the space's name.
 */
function metaOf(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  asking: number,
  track: number,
): string {
  const held = containersNamed(uniformContainerKind(space.containers), containerCount(space));
  if (asking > 0 && containerRung(containerCount(space)) === 'asking') {
    return shortlistMeta(held, asking);
  }
  const head = sentenceCase(held);
  const tail = tailFor(space, crops, head, track);
  return tail === null ? head : lineOf(head, tail);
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

/**
 * One space's row.
 *
 * The word on the right is worked out before the line under the name, because
 * that word is what decides how much room the line has. See `metaTrack`.
 */
function rowOf(
  entry: SpaceTasks,
  crops: ReadonlyMap<string, CropRecord>,
  at: Date,
  nextDate: string | null,
  trackWidth: number,
): SpaceRow {
  // A resting bed states one word and no date, whatever the plan behind it still
  // holds. The engine proposes nothing for one, so a job open in it is work
  // released before the gardener rested it, and a row saying `Late` about a bed
  // the product has stopped asking anything of would be the product contradicting
  // its own promise. The word is the trailing slot's own, so it costs the line
  // under the name exactly what a date costs it.
  const resting = isResting(entry.space);
  const need = resting ? null : needIn(entry.tasks, at);
  const next = restingNext(resting, nextDate);
  return {
    spaceId: entry.space.id,
    name: entry.space.name,
    scene: plotScene({
      space: entry.space,
      plants: plantsByContainer(entry.space, crops),
      asking: NOTHING_ASKING,
      drawnAs: 'thumbnail',
    }),
    meta: metaOf(
      entry.space,
      crops,
      needsByContainer(entry.space, entry.tasks, at).size,
      metaTrack(trackWidth, trailingWidth(need, next)),
    ),
    need,
    next,
    nextDate: resting ? null : nextDate,
    resting,
  };
}

/**
 * What a row says in its trailing slot, which is one word where the bed rests.
 *
 * @param resting - Whether the gardener has rested it.
 * @param nextDate - When it will next want something, or null.
 * @returns The words, or null where it has none.
 */
function restingNext(resting: boolean, nextDate: string | null): string | null {
  if (resting) return RESTING;
  return nextDate === null ? null : nextOn(dayAndShortMonth(nextDate));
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
 * @param trackWidth - The container the index is drawn in, in dp, which is what
 *        decides how much of a space a row can name. `useContainerWidth` is
 *        where it comes from, and it moves when the window does.
 * @returns The two groups and the sentence under them.
 */
export function gardenIndex(
  spaces: readonly SpaceTasks[],
  crops: ReadonlyMap<string, CropRecord>,
  at: Date,
  nextDates: ReadonlyMap<string, string>,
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
