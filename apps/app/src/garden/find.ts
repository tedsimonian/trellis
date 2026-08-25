import {
  FIND_A_SPACE,
  NOTHING_BY_THAT_NAME,
  NOTHING_BY_THAT_NAME_SENTENCE,
  foundSummary,
} from './copy';
import type { GardenIndex, SpaceRow } from './rows';
import type { SpaceRung } from './scale';

/**
 * Finding one bed in a garden too big to read the index of.
 *
 * `garden-scale.html` asks for a search at the largest rung and nothing drew
 * one, which is what the rung was named `largeIndex` rather than
 * `searchableIndex` to admit. A gardener with forty spaces could still reach
 * every one of them by scrolling, so this is not a ceiling in the sense the
 * ruling of 25 August 2026 is about; it is the other half of the same sentence,
 * which is that a garden with a lot in it must not become worse to use than a
 * small one.
 *
 * **It matches the gardener's own name for a bed and nothing else.** The row
 * also carries a line naming what is in it, and matching that would find a bed
 * by a crop, which sounds helpful and is not: `tailFor` cuts that line to what
 * fits the row's own track, so the same typing would find different beds on a
 * fold and on a phone. A name is the one thing on the row that is the same
 * width everywhere, because it is the answer the gardener typed.
 *
 * **Nothing is sorted, dropped or regrouped.** The three groups the index
 * publishes are what the screen draws, in their own order, with the rows that do
 * not answer taken out. Sorting by how well a row matched would put a bed that
 * wants something under one that does not, which is the one ordering this screen
 * exists to state.
 */

/** The field over the index, and what the screen says where nothing answers. */
export interface IndexSearch {
  /** What the gardener has typed, which is what the field draws. */
  readonly typed: string;
  /** What the field is asking for. */
  readonly label: string;
  /**
   * The heading in place of the rows, or null where there are rows to draw.
   *
   * A pair with the sentence under it, in the shape a space with nothing in it
   * already draws: a heading and one line, and no control, because the field is
   * the way out of this state and a second offer of it would be two.
   */
  readonly missingHeading: string | null;
  /** The line under that heading, or null where there are rows. */
  readonly missingSentence: string | null;
}

/** The index as the field left it, and the field itself. */
export interface FoundIndex {
  readonly index: GardenIndex;
  /** Null on a rung that draws no field at all. */
  readonly search: IndexSearch | null;
}

/**
 * Whether the index this rung draws carries a field to find a bed with.
 *
 * The largest rung alone, which is the count `garden-scale.html` asks for it
 * at. Below it every row is on one screenful or two, so a field would be a
 * control that costs a gardener a press to answer a question they can see.
 *
 * @param rung - Which rung the garden sits on.
 * @returns True where the index draws the field.
 */
export function drawsSearch(rung: SpaceRung): boolean {
  return rung === 'largeIndex';
}

/**
 * Whether one row answers to what has been typed.
 *
 * Case folded and anywhere in the name, because a gardener typing `beds` is
 * looking for `Back beds` and typing the first letters of a name is how a person
 * searches a list they wrote themselves.
 *
 * @param row - The row.
 * @param wanted - What was typed, already folded and trimmed.
 * @returns True where the row's own name holds it.
 */
function answersTo(row: SpaceRow, wanted: string): boolean {
  return row.name.toLowerCase().includes(wanted);
}

/**
 * The index, narrowed to what the gardener typed.
 *
 * @param rung - Which rung the garden sits on, which says whether there is a
 *        field at all.
 * @param index - Every row the garden has.
 * @param typed - What the gardener has typed, exactly as they typed it.
 * @returns The rows to draw and the field over them.
 */
export function indexFound(rung: SpaceRung, index: GardenIndex, typed: string): FoundIndex {
  if (!drawsSearch(rung)) return { index, search: null };
  const wanted = typed.trim().toLowerCase();
  const found = wanted === '' ? index : narrowed(index, wanted);
  return { index: found, search: searchOf(typed, found) };
}

/** How many rows an index holds across its three groups. */
function rowsIn(index: GardenIndex): number {
  return index.asking.length + index.quiet.length + index.resting.length;
}

/**
 * The same index with every row that does not answer taken out.
 *
 * The sentence under the rows is replaced rather than kept: the published one
 * counts the whole garden's asking and quiet beds, and a list that is showing
 * three of forty would then close with a sentence about the other thirty-seven.
 *
 * @param index - Every row the garden has.
 * @param wanted - What was typed, already folded and trimmed.
 * @returns The narrowed index.
 */
function narrowed(index: GardenIndex, wanted: string): GardenIndex {
  const asking = index.asking.filter((row) => answersTo(row, wanted));
  const quiet = index.quiet.filter((row) => answersTo(row, wanted));
  const resting = index.resting.filter((row) => answersTo(row, wanted));
  const shown = asking.length + quiet.length + resting.length;
  // Nothing found says so in its own two lines, so a count of none under no rows
  // would be the screen saying the same thing twice and counting it.
  const summary = shown === 0 ? null : foundSummary(shown, index.spaces);
  return { asking, quiet, resting, summary, spaces: index.spaces };
}

/**
 * The field itself.
 *
 * @param typed - What the gardener has typed.
 * @param shown - The index as the typing left it.
 * @returns The field.
 */
function searchOf(typed: string, shown: GardenIndex): IndexSearch {
  const missing = typed.trim() !== '' && rowsIn(shown) === 0;
  return {
    typed,
    label: FIND_A_SPACE,
    missingHeading: missing ? NOTHING_BY_THAT_NAME : null,
    missingSentence: missing ? NOTHING_BY_THAT_NAME_SENTENCE : null,
  };
}
