import {
  CONTAINER_KIND_NAMES,
  formatMeasurement,
  type Container,
  type GardenSpace,
} from '@trellis/domain';
import type { Measurement, UnitPreferences } from '@trellis/domain';

import {
  bandById,
  bandLabel,
  bandsFor,
  bedVolumeLitres,
  depthBands,
  figureInUnit,
  figureOf,
  lengthBands,
  sizeAnswerFor,
  unitOfAnswer,
  type SizeAnswer,
  type SizeDimension,
} from '../onboarding/bands';
import { isTheOnlyContainer } from '../removal/gone';
import type { AlreadyFilledAnswer } from '../onboarding/answers';
import { questionsFor, type Question } from '../onboarding/questions';
import { BAND_JOINER, DEEPER_THAN, LONGER_THAN, UNDER, WIDER_THAN } from '../onboarding/copy';

import {
  ADD_A_CONTAINER,
  CONTAINER,
  containerRestingClause,
  containerSizeClause,
  CONTAINERS,
  CONTENTS,
  DEPTH,
  KIND,
  LENGTH,
  NAME,
  NEEDS_FILLING,
  NOT_SAID_YET,
  NOTHING_IN_THEM_YET,
  plantsGoTooLine,
  plantsInThemValue,
  PLANTS,
  QUANTITY,
  READY_TO_PLANT,
  RESTING,
  RESTING_AND_REMOVING,
  SIZE,
  SOIL,
  TAKE_THESE_OUT,
  THAT_IS_HOW_MANY,
  THE_ONLY_THING_TO_PLANT_IN,
  VOLUME,
  WIDTH,
} from './copy';
import { sentenceCase } from './copy';
import { sizeOfContainer, type ContainerSize } from './edits';
import type { AskAnswers } from './ask';
import { containerRestingRowValue } from './resting';

/**
 * What there is in a bed to plant in, and what one of those things is.
 *
 * `garden-containers.html` draws both screens, and the two rules worth knowing
 * before touching either are the ones the card argues for at length.
 *
 * **A group of identical containers is one row, and how many is one of its
 * answers.** The garden already counts this way everywhere: two raised beds of
 * one size are one record with a count on it. So the list is a list of groups,
 * and a gardener who takes one of two beds away changes the count rather than
 * removing anything.
 *
 * **The kind is fixed.** A kind decides what fills a container, what fits in it
 * and how deep it goes, so a raised bed turning into a grow bag is not a
 * correction, it is a different container. That is the same split the space's
 * own settings make, one level down.
 *
 * **A row is a name and its answer, and nothing else, from 6 September 2026.**
 * Every row here was its own answer with the question under it, so the screen
 * read as seven sentences and a gardener looking for what a bed is called had to
 * read every one of them to find it. The captain played it on 5 September 2026
 * and asked for settings that state rather than explain, so the name is on the
 * left and the answer is on the right, exactly as the bed's own settings one
 * level up. The two rows that keep a caption keep it for a reason each: the name
 * a gardener typed, because nothing here can measure it against the row, and the
 * row that takes the group out, because what goes with it is a warning rather
 * than an answer.
 */

/** One row of a container's own screen, and what pressing it does. */
export type ContainerRow =
  /**
   * A fact this screen states and does not change.
   *
   * It opens nothing, so it carries no hint: a mark promising a destination is
   * drawn only where one exists.
   */
  | { readonly kind: 'stated'; readonly label: string; readonly value: string }
  /** How many of them there are, which opens the counting panel. */
  | { readonly kind: 'count'; readonly label: string; readonly value: string }
  /**
   * What the gardener calls them, which opens the naming screen.
   *
   * The one answer on this screen a gardener typed, so it is written under its
   * name rather than beside it, which is the rule `space-city.ts` holds for the
   * bed's own screen: nothing here can measure an answer written outside this
   * repository against the room the row has.
   */
  | { readonly kind: 'name'; readonly label: string; readonly caption: string }
  /** One of the three size answers, which opens that answer's own bands. */
  | {
      readonly kind: 'size';
      /** Which of the three it is, which says which table of bands opens. */
      readonly dimension: 'length' | 'width' | 'depth';
      readonly label: string;
      readonly value: string;
    }
  /** Whether it holds its fill already, which opens the three answers it is asked in. */
  | {
      readonly kind: 'filled';
      readonly label: string;
      readonly value: string;
      /** What the gardener said, or null where nobody has asked. */
      readonly filled: boolean | null;
    }
  /** Whether the product is planning for the group at all, which opens the resting screen. */
  | { readonly kind: 'resting'; readonly label: string; readonly value: string }
  /**
   * Taking the group out, which opens the confirmation, or states why it cannot.
   *
   * The one row here besides the name that keeps a second line, because what it
   * says is what the act costs rather than what the answer is; a destructive act
   * keeps every guard it has.
   */
  | {
      readonly kind: 'remove';
      readonly label: string;
      readonly caption: string;
      /** False on the only group in a bed, where the row is a statement. */
      readonly canGo: boolean;
    };

/** One group of a container's own screen, under a heading of its own. */
export interface ContainerGroup {
  readonly heading: string;
  readonly rows: readonly ContainerRow[];
}

/** One row of the list of what a bed holds. */
export interface ContainerListRow {
  /** The container it speaks for. */
  readonly containerId: string;
  /** What the gardener calls it. */
  readonly label: string;
  /** Its size, and whether anything is standing in it. */
  readonly caption: string;
}

/** The whole of the list screen. */
export interface ContainerList {
  readonly heading: string;
  readonly rows: readonly ContainerListRow[];
  /** The outlined control at the foot, which is the way in to adding one. */
  readonly add: string;
}

/** How many plantings stand in one container. */
function plantsIn(space: GardenSpace, container: Container): number {
  return space.plantings.filter((planting) => planting.container_id === container.id).length;
}

/**
 * One dimension's figure, in the unit its own question was answered in, or null
 * where nobody was asked.
 *
 * A length is answered in metres and a depth in centimetres, so the figure is
 * stated in the unit the answer carries rather than in the centimetres the
 * column holds: a bed a metre and a half long reads `1.5 m` and never `150 cm`.
 * A band names its own unit and a measurement takes the unit its question is
 * asked in, which `unitOfAnswer` is the one reading of.
 *
 * The figure is the record's own rather than the answer's, and the difference is
 * why this is not `figureFor`: a container's own row states the band, because
 * pressing it re-asks the band question, and a size restated through a band
 * would report a bed the record holds as 35 cm deep as being 45 cm deep.
 *
 * @param container - The container.
 * @param dimension - Which of the three.
 * @param units - The gardener's two settings, which choose the unit a stated
 *        measurement is read in.
 * @returns The figure, or null.
 */
function sizeFigureOf(
  container: Container,
  dimension: SizeDimension,
  units: UnitPreferences,
): Measurement | null {
  const answer = sizeAnswerFor(container, dimension);
  if (answer === null) return null;
  const cm = { length: container.length_cm, width: container.width_cm, depth: container.depth_cm }[
    dimension
  ];
  if (cm === undefined) return null;
  return figureInUnit(cm, unitOfAnswer(answer, dimension, units.length));
}

/**
 * The three size answers, each in the unit its own question was answered in.
 *
 * Length and width are null on a container nobody was asked about, which is
 * every pot, every grow bag and every container described before 24 August 2026.
 *
 * @param container - The container.
 * @param units - The gardener's two settings.
 * @returns The figures.
 */
function sizeFiguresOf(
  container: Container,
  units: UnitPreferences,
): {
  readonly depth: Measurement;
  readonly length: Measurement | null;
  readonly width: Measurement | null;
} {
  const depth = sizeFigureOf(container, 'depth', units);
  if (depth === null) throw new Error('A container with no depth to root in.');
  return {
    depth,
    length: sizeFigureOf(container, 'length', units),
    width: sizeFigureOf(container, 'width', units),
  };
}

/**
 * The list of what a bed holds, one row per group.
 *
 * @param space - The space being looked at.
 * @param units - The gardener's two settings.
 * @returns The list.
 */
export function containerList(space: GardenSpace, units: UnitPreferences): ContainerList {
  return {
    heading: CONTAINERS,
    rows: space.containers.map((container) => rowFor(space, container, units)),
    add: ADD_A_CONTAINER,
  };
}

/**
 * One row of that list.
 *
 * @param space - The space that holds it.
 * @param container - The container.
 * @param units - The gardener's two settings.
 * @returns The row.
 */
function rowFor(
  space: GardenSpace,
  container: Container,
  units: UnitPreferences,
): ContainerListRow {
  return {
    containerId: container.id,
    label: container.label,
    caption: listCaptionFor(space, container, units),
  };
}

/**
 * The same row, for one container a caller already holds the identifier of.
 *
 * A plant's own screen says which container it stands in, and what it says about
 * that container is what the bed's own list says about it, because two accounts
 * of one container is two places for them to disagree about the same bed. So
 * that screen reads this rather than writing a second caption, and a change to
 * what a container's row says reaches both surfaces at once.
 *
 * @param space - The bed.
 * @param containerId - The container being named.
 * @param units - The gardener's two settings.
 * @returns The row, or null where the bed does not hold that container.
 */
export function containerRowFor(
  space: GardenSpace,
  containerId: string,
  units: UnitPreferences,
): ContainerListRow | null {
  const container = space.containers.find((held) => held.id === containerId);
  return container === undefined ? null : rowFor(space, container, units);
}

/**
 * The second line of one row of that list.
 *
 * The size always, and then one clause after it. Resting comes first where a
 * group is resting, because it is what the product is doing about the container
 * and it is true whether or not anything is growing in it; a group being tended
 * says nothing is growing in it where nothing is. A container that already holds
 * plants and is being tended says nothing about them here, because the bed's own
 * plant list already names them and the row is about the container.
 *
 * @param space - The space that holds it.
 * @param container - The container.
 * @param units - The gardener's two settings.
 * @returns The caption.
 */
function listCaptionFor(space: GardenSpace, container: Container, units: UnitPreferences): string {
  const size = containerSizeClause(sizeFiguresOf(container, units), units);
  const since = container.resting_since;
  if (since !== undefined) return `${size}, ${containerRestingClause(since)}`;
  return plantsIn(space, container) === 0 ? `${size}, ${NOTHING_IN_THEM_YET}` : size;
}

/** What the fill row states, over the three answers the field can hold. */
function fillValue(filled: boolean | undefined): string {
  if (filled === undefined) return NOT_SAID_YET;
  return filled ? READY_TO_PLANT : NEEDS_FILLING;
}

/**
 * The first group, which is what the container is and what it is called.
 *
 * The count is the digit the container's own record carries rather than a
 * spelled figure and a phrase after it. It read *Three of them* until 6
 * September 2026, under a row whose own name was that phrase, so the row said
 * the same thing twice and a bed of fourteen pots read a digit beside a bed of
 * three that read a word; the row is named `Quantity` now and states what the
 * counting panel behind it writes.
 *
 * @param container - The container.
 * @returns The group.
 */
function whatItIs(container: Container): ContainerGroup {
  return {
    heading: CONTAINER,
    rows: [
      { kind: 'stated', label: KIND, value: sentenceCase(CONTAINER_KIND_NAMES[container.kind]) },
      { kind: 'count', label: QUANTITY, value: String(container.quantity) },
      { kind: 'name', label: NAME, caption: container.label },
    ],
  };
}

/** What each of the three size rows is called and what its open end is called. */
const SIZE_ROWS = [
  { dimension: 'length', label: LENGTH, openHigh: LONGER_THAN },
  { dimension: 'width', label: WIDTH, openHigh: WIDER_THAN },
  { dimension: 'depth', label: DEPTH, openHigh: DEEPER_THAN },
] as const;

/**
 * The size group, which is one row per answer the gardener gave and one more
 * that follows from three of them.
 *
 * A container whose own shape is not a box was asked for its depth alone, so it
 * has one row rather than three. Drawing a length row for a pot would be the
 * product asking a question it refuses to ask when the pot is described.
 *
 * The volume is that same rule read the other way: a bed states one because its
 * three dimensions multiply out to one, and a pot states none because nothing it
 * was asked for could produce one. So the row is present exactly where
 * `containers.volume_l` is, which is `bedVolumeLitres`' own answer, and it opens
 * nothing, because a figure the product worked out is not an answer a gardener
 * can correct. It states one container's own volume rather than the group's,
 * which is what every other row here states.
 *
 * @param container - The container.
 * @param units - The gardener's two settings.
 * @returns The group.
 */
function howBigItIs(container: Container, units: UnitPreferences): ContainerGroup {
  return {
    heading: SIZE,
    rows: [
      ...SIZE_ROWS.flatMap((row) => {
        const answer = sizeAnswerFor(container, row.dimension);
        if (answer === null) return [];
        return [
          {
            kind: 'size' as const,
            dimension: row.dimension,
            label: row.label,
            value: sizeRowValue(answer, container, row.dimension, row.openHigh, units),
          },
        ];
      }),
      ...volumeRows(container, units),
    ],
  };
}

/**
 * What one size row states, which is the answer the gardener gave.
 *
 * The band where they pressed one, and the figure where they stated one. The row
 * used to read the band back off the stored figure, which is right only while
 * the derivation never changes and was wrong the day it did; it also told a
 * gardener whose bed is recorded at 45 cm that it is `30 cm to 60 cm` deep, when
 * nobody had ever said that.
 *
 * @param answer - What the gardener said about this dimension.
 * @param container - The container, for the figure a measurement states.
 * @param dimension - Which of the three.
 * @param openHigh - What an open top end is called on this row.
 * @param units - The gardener's two settings.
 * @returns The words on the right of the row.
 */
function sizeRowValue(
  answer: SizeAnswer,
  container: Container,
  dimension: SizeDimension,
  openHigh: string,
  units: UnitPreferences,
): string {
  if (answer.kind === 'band') {
    return bandLabel(answer.band, units, UNDER, openHigh, BAND_JOINER);
  }
  const figure = sizeFigureOf(container, dimension, units);
  if (figure === null) throw new Error(`A stated ${dimension} with no figure behind it.`);
  return formatMeasurement(figure, units);
}

/**
 * How much one container holds, or no row at all where nothing says.
 *
 * A list of nought or one rather than a nullable row, so the group's own rows
 * are built by spreading rather than by a branch that has to remember to drop a
 * null. `formatMeasurement` renders litres or gallons off the gardener's own
 * length setting, which is the same setting the three dimensions above are
 * drawn in.
 *
 * @param container - The container.
 * @param units - The gardener's two settings.
 * @returns The row, or nothing.
 */
function volumeRows(container: Container, units: UnitPreferences): readonly ContainerRow[] {
  const litres = container.volume_l;
  if (litres === undefined) return [];
  return [
    {
      kind: 'stated',
      label: VOLUME,
      value: formatMeasurement({ value: litres, unit: 'l' }, units),
    },
  ];
}

/**
 * The fill and the plants, which are one answer and one statement.
 *
 * @param space - The space that holds it.
 * @param container - The container.
 * @returns The group.
 */
function whatIsInThem(space: GardenSpace, container: Container): ContainerGroup {
  const plants = plantsIn(space, container);
  return {
    heading: CONTENTS,
    rows: [
      {
        kind: 'filled',
        label: SOIL,
        value: fillValue(container.already_filled),
        filled: container.already_filled ?? null,
      },
      { kind: 'stated', label: PLANTS, value: plantsInThemValue(plants) },
    ],
  };
}

/**
 * The last group, which is the two acts that stop a group being planned for.
 *
 * The same heading and the same order the bed's own settings use one level up,
 * for the same reason: two acts that both stop work being handed over, with the
 * reversible one first and the one that cannot be undone last.
 *
 * Resting is deliberately not gated on the bed holding more than one group. A
 * bed with nothing to plant in is not a bed, which is why taking the last group
 * out is refused; a bed whose only group is resting is a bed being tended with
 * nothing in it to ask about, which is a thing a gardener is allowed to say and
 * is undone by one press on the same row.
 *
 * On a bed holding one group the removal row is a statement rather than a
 * control, and it keeps its place and says where to go instead, which is the
 * shape every read-only row in this system takes. A garden space with nothing to
 * plant in is not a space, so deleting the bed is what a gardener who wants that
 * wants.
 *
 * @param space - The space that holds it.
 * @param container - The container.
 * @returns The group.
 */
function restingAndRemoving(space: GardenSpace, container: Container): ContainerGroup {
  // Read rather than counted again here: the season's own fold refuses the same
  // container and so does `archive_container`, and three counts of one bed is
  // three places for them to disagree about it.
  const canGo = !isTheOnlyContainer(space, container.id);
  return {
    heading: RESTING_AND_REMOVING,
    rows: [
      { kind: 'resting', label: RESTING, value: containerRestingRowValue(container) },
      {
        kind: 'remove',
        label: TAKE_THESE_OUT,
        caption: canGo ? plantsGoTooLine(plantsIn(space, container)) : THE_ONLY_THING_TO_PLANT_IN,
        canGo,
      },
    ],
  };
}

/**
 * Every group of one container's own screen, in the order the card draws them.
 *
 * @param space - The space that holds it.
 * @param container - The container being looked at.
 * @param units - The gardener's two settings.
 * @returns The groups.
 */
export function containerScreen(
  space: GardenSpace,
  container: Container,
  units: UnitPreferences,
): readonly ContainerGroup[] {
  return [
    whatItIs(container),
    howBigItIs(container, units),
    whatIsInThem(space, container),
    restingAndRemoving(space, container),
  ];
}

/**
 * One of a container's answers, asked again on the screen that changes it.
 *
 * `garden-containers.html` draws each of these as the step-3 question it came
 * from with the counter off and the standing answer marked, which is the shape
 * `garden-space-settings.html` gives the sun row and `garden-plot.html` gives
 * the purpose row. So the words are `questionsFor`'s own and the band tables are
 * `onboarding/bands.ts`'s own, and nothing about either is written here.
 *
 * Unlike the sun, the standing answer really is readable: a container carries
 * its own quantity and its own three measurements, so the band holding each one
 * is a fact rather than a guess.
 */
export interface ContainerAsk {
  /** The question, in the words setting up asks it in. */
  readonly title: string;
  /** The line under it, or null where it carries none. */
  readonly body: string | null;
  /** How it is answered: from the card's own list, or by counting. */
  readonly answered: AskAnswers;
}

/** Which of a container's four answers a screen is asking about. */
export type ContainerQuestion = 'count' | 'length' | 'width' | 'depth' | 'alreadyFilled';

/** What an open end of a band is called, per dimension. */
const OPEN_HIGH = { length: LONGER_THAN, width: WIDER_THAN, depth: DEEPER_THAN } as const;

/**
 * The one screen of step 3 that asks this, read off the six questions.
 *
 * Matched on what the question answers rather than on its own key: a size screen
 * is keyed on the band it writes into the onboarding answers, `lengthBandId` and
 * its two neighbours, and none of those names is a fact about a container that
 * already exists.
 *
 * The exposure is only ever read to decide which containers are offered and
 * whether what is above the bed is asked, and neither of those is one of these
 * four.
 *
 * @param kind - What the container is, which decides whether it has sides.
 * @param question - Which of the four.
 * @returns The question, or undefined where this container is not asked it.
 */
function questionFor(kind: Container['kind'], question: ContainerQuestion): Question | undefined {
  return questionsFor('outdoor', kind).find((asked) =>
    asked.answered.kind === 'band' ? asked.answered.dimension === question : asked.id === question,
  );
}

/**
 * One of those screens, or null where this container does not carry that answer.
 *
 * Null on a pot asked for its length, which is the same refusal the size group
 * makes: a container whose own shape is not a box was asked for its depth alone,
 * and offering it a length here would be the product asking a question it
 * refuses to ask when the container is described.
 *
 * @param container - The container being answered about.
 * @param question - Which of the four.
 * @param units - The gardener's two settings, which choose the band table.
 * @returns The screen, or null.
 */
export function containerAsk(
  container: Container,
  question: ContainerQuestion,
  units: UnitPreferences,
): ContainerAsk | null {
  const asked = questionFor(container.kind, question);
  if (asked === undefined) return null;
  if (asked.answered.kind === 'count') {
    return {
      title: asked.title,
      body: asked.body,
      answered: {
        kind: 'count',
        counting: container.kind,
        standing: container.quantity,
        confirm: THAT_IS_HOW_MANY,
      },
    };
  }
  if (asked.answered.kind === 'choice') {
    return {
      title: asked.title,
      body: asked.body,
      answered: {
        kind: 'list',
        options: asked.answered.options,
        standing: standingFill(container),
      },
    };
  }
  return sizeAsk(container, asked, asked.answered.dimension, units);
}

/**
 * Which answer stands on the one question still answered from a fixed list.
 *
 * The fill answer is the one place in this file a stored value can be absent,
 * because absent is a real third answer there and means nobody has said. A
 * container carrying it is drawn with neither answer marked rather than with the
 * one the engine happens to behave like, which is the same rule the offer to
 * rest keeps: marking one would be the product telling the gardener what they
 * said.
 *
 * The count used to be answered from a list here too, and was capped at the four
 * answers that list held: a gardener with seven pots could not say seven. It is
 * the counting panel now, which has a floor and no ceiling at all.
 *
 * @param container - The container.
 * @returns The answer that stands, or null where nobody has answered.
 */
function standingFill(container: Container): string | null {
  const filled = container.already_filled;
  return filled === undefined ? null : FILLED_ANSWER_OF[filled ? 'true' : 'false'];
}

/** What each stored fill answer was offered under. */
const FILLED_ANSWER_OF: Readonly<Record<'true' | 'false', AlreadyFilledAnswer>> = {
  true: 'yes',
  false: 'no',
};

/**
 * One of the three size screens, with the band the gardener pressed marked.
 *
 * **Nothing is marked where the answer is not one of the bands on offer**, which
 * is a container whose figure somebody stated outright and one answered in the
 * other unit system, since the two tables share no band at all. That is the same
 * refusal `standingFill` makes: marking a band the gardener never pressed would
 * be the product telling them what they said, and pressing any band here answers
 * the question properly.
 *
 * It used to mark the band the stored figure fell in. That reads a band back off
 * a number, which is right only while the derivation never changes, and the
 * derivation changed on 12 September 2026.
 *
 * @param container - The container.
 * @param asked - The question, for its own words.
 * @param dimension - Which of the three, which chooses the table.
 * @param units - The gardener's two settings.
 * @returns The screen, or null where nobody was asked for that figure.
 */
function sizeAsk(
  container: Container,
  asked: Question,
  dimension: SizeDimension,
  units: UnitPreferences,
): ContainerAsk | null {
  const answer = sizeAnswerFor(container, dimension);
  if (answer === null) return null;
  const table = bandsFor(dimension, units.length);
  const standing = answer.kind === 'band' ? answer.band.id : null;
  return {
    title: asked.title,
    body: asked.body,
    answered: {
      kind: 'list',
      options: table.map((band) => ({
        value: band.id,
        label: bandLabel(band, units, UNDER, OPEN_HIGH[dimension], BAND_JOINER),
      })),
      standing: table.some((band) => band.id === standing) ? standing : null,
    },
  };
}

/**
 * The size a container takes once one of its three answers has been given again.
 *
 * The band is stored beside the figure it means, so the answer the gardener just
 * pressed survives the write and the figure stays a derivation. The other two
 * answers are carried across untouched and the volume is derived from whichever
 * three figures the container ends up with, so a bed that grows longer states a
 * volume that agrees with its own sides. `bedVolumeLitres` is the one derivation
 * and this does not restate it; a container with no length and width states no
 * volume, exactly as setting up writes one.
 *
 * @param container - The container as it stands.
 * @param question - Which of the three the gardener answered.
 * @param bandId - The band they pressed.
 * @param units - The gardener's two settings, which choose the band table.
 * @returns The size to store.
 */
export function containerSizeAfter(
  container: Container,
  question: SizeDimension,
  bandId: string,
  units: UnitPreferences,
): ContainerSize {
  const held = sizeOfContainer(container);
  if (question === 'depth') {
    const band = bandById(depthBands(units.length), bandId);
    return withVolume({ ...held, depthCm: figureOf(band), depthBand: band.id });
  }
  const band = bandById(lengthBands(units.length), bandId);
  const cm = figureOf(band);
  return withVolume(
    question === 'length'
      ? { ...held, lengthCm: cm, lengthBand: band.id }
      : { ...held, widthCm: cm, widthBand: band.id },
  );
}

/**
 * The same size with its volume worked out again from the three sides.
 *
 * One reading rather than one per answer, because a bed that grows longer has to
 * state a volume that agrees with its own sides however the gardener got there.
 *
 * @param size - The size, with whichever answer the gardener just gave in it.
 * @returns The size, with the volume its sides come to.
 */
function withVolume(size: ContainerSize): ContainerSize {
  return {
    ...size,
    volumeL:
      size.lengthCm === null || size.widthCm === null
        ? null
        : bedVolumeLitres(size.lengthCm, size.widthCm, size.depthCm),
  };
}
