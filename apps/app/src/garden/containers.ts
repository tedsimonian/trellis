import { CONTAINER_KIND_NAMES, type Container, type GardenSpace } from '@trellis/domain';
import type { Measurement, UnitPreferences } from '@trellis/domain';

import {
  bandById,
  bandHolding,
  bandLabel,
  bedVolumeLitres,
  depthBands,
  figureInBandUnit,
  figureOf,
  lengthBands,
  type Band,
} from '../onboarding/bands';
import { countWord } from '../day/copy';
import { isTheOnlyContainer } from '../removal/gone';
import type { AlreadyFilledAnswer } from '../onboarding/answers';
import { questionsFor, type Question } from '../onboarding/questions';
import { BAND_JOINER, DEEPER_THAN, LONGER_THAN, UNDER, WIDER_THAN } from '../onboarding/copy';

import {
  ADD_A_CONTAINER,
  ANOTHER_KIND_IS_ANOTHER,
  containerRestingClause,
  containerSizeClause,
  HOW_BIG_EACH_ONE_IS,
  HOW_DEEP_THE_SOIL_IS,
  HOW_LONG_EACH_ONE_IS,
  HOW_MANY_THERE_ARE,
  HOW_WIDE_EACH_ONE_IS,
  NEEDS_FILLING,
  NOT_SAID_YET,
  NOTHING_IN_THEM_YET,
  plantsGoTooLine,
  plantsInThemLabel,
  READY_TO_PLANT,
  RESTING_AND_REMOVING,
  TAKE_THESE_OUT,
  THAT_IS_HOW_MANY,
  THE_ONLY_THING_TO_PLANT_IN,
  WHAT_IS_IN_THEM,
  WHAT_IS_IN_THIS_BED,
  WHAT_IT_IS,
  WHAT_YOU_CALL_THEM,
  WHETHER_I_PLAN_ANYTHING_FOR_THESE,
  WHETHER_THERE_IS_SOIL,
  YOU_ADD_PLANTS_ON_THE_BED,
} from './copy';
import { sentenceCase } from './copy';
import { sizeOfContainer, type ContainerSize } from './edits';
import type { AskAnswers } from './ask';
import { containerRestingRowLabel } from './resting';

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
 * **The kind is fixed, and the row says why.** A kind decides what fills a
 * container, what fits in it and how deep it goes, so a raised bed turning into
 * a grow bag is not a correction, it is a different container. That is the same
 * split the space's own settings make, one level down.
 */

/** One row of a container's own screen, and what pressing it does. */
export type ContainerRow =
  /** A fact fixed for the life of the container, with the reason on the row. */
  | { readonly kind: 'stated'; readonly label: string; readonly caption: string }
  /** How many of them there are, which opens the four bands the count is asked in. */
  | { readonly kind: 'count'; readonly label: string; readonly caption: string }
  /** What the gardener calls them, which opens the naming screen. */
  | { readonly kind: 'label'; readonly label: string; readonly caption: string }
  /** One of the three size answers, which opens that answer's own bands. */
  | {
      readonly kind: 'size';
      /** Which of the three it is, which says which table of bands opens. */
      readonly dimension: 'length' | 'width' | 'depth';
      readonly label: string;
      readonly caption: string;
    }
  /** Whether it holds its fill already, which is one press and no screen. */
  | {
      readonly kind: 'filled';
      readonly label: string;
      readonly caption: string;
      /** What the gardener said, or null where nobody has asked. */
      readonly filled: boolean | null;
    }
  /** Whether the product is planning for the group at all, which opens the resting screen. */
  | { readonly kind: 'resting'; readonly label: string; readonly caption: string }
  /** Taking the group out, which opens the confirmation, or states why it cannot. */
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
 * The three size answers, each in the unit its own question was answered in.
 *
 * A length is answered in metres and a depth in centimetres, so the figures come
 * back through the band tables rather than out of the stored centimetres: a bed
 * a metre and a half long reads `1.5 m` and never `150 cm`. Length and width are
 * null on a container nobody was asked about, which is every pot, every grow bag
 * and every container described before 24 August 2026.
 *
 * @param container - The container.
 * @param units - The gardener's two settings, which choose the band table.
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
  const lengths = lengthBands(units.length);
  const measure = (cm: number | undefined, bands: readonly Band[]): Measurement | null =>
    cm === undefined ? null : figureInBandUnit(bandHolding(bands, cm), cm);
  const depths = depthBands(units.length);
  return {
    depth: figureInBandUnit(bandHolding(depths, container.depth_cm), container.depth_cm),
    length: measure(container.length_cm, lengths),
    width: measure(container.width_cm, lengths),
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
    heading: WHAT_IS_IN_THIS_BED,
    rows: space.containers.map((container) => ({
      containerId: container.id,
      label: container.label,
      caption: listCaptionFor(space, container, units),
    })),
    add: ADD_A_CONTAINER,
  };
}

/**
 * The second line of one row of that list.
 *
 * The size always, and then one clause after it. Resting comes first where a
 * group is resting, because it is what the product is doing about the container
 * and it is true whether or not anything is growing in it; a group being tended
 * says nothing is growing in it where nothing is. A container that already holds
 * plants and is being tended says nothing about them here, because the picture
 * above the list already draws them and the row is about the container.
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
function fillLabel(filled: boolean | undefined): string {
  if (filled === undefined) return NOT_SAID_YET;
  return filled ? READY_TO_PLANT : NEEDS_FILLING;
}

/**
 * How many of a thing there are, as the count row states it.
 *
 * `countWord` is the one spelling of a count in this app, which spells one to
 * nine and states the digits from ten. It carried a table of its own here until
 * 25 August 2026, spelling exactly one, two, three and four because those were
 * the only four answers the count question offered; a bed of seven pots then
 * read *7 of them* beside a bed of three that read *Three of them*, which is one
 * row of one list written two ways. Nothing caps what a gardener builds, so
 * nothing about how a count is spelled may stop at a number either.
 */
function countLabel(quantity: number): string {
  return sentenceCase(`${countWord(quantity)} of them`);
}

/**
 * The first group, which is what the container is and what it is called.
 *
 * @param container - The container.
 * @returns The group.
 */
function whatItIs(container: Container): ContainerGroup {
  return {
    heading: WHAT_IT_IS,
    rows: [
      {
        kind: 'stated',
        label: sentenceCase(CONTAINER_KIND_NAMES[container.kind]),
        caption: ANOTHER_KIND_IS_ANOTHER,
      },
      { kind: 'count', label: countLabel(container.quantity), caption: HOW_MANY_THERE_ARE },
      { kind: 'label', label: container.label, caption: WHAT_YOU_CALL_THEM },
    ],
  };
}

/** What each of the three size rows is called and what it opens. */
const SIZE_ROWS = [
  { dimension: 'length', caption: HOW_LONG_EACH_ONE_IS, openHigh: LONGER_THAN },
  { dimension: 'width', caption: HOW_WIDE_EACH_ONE_IS, openHigh: WIDER_THAN },
  { dimension: 'depth', caption: HOW_DEEP_THE_SOIL_IS, openHigh: DEEPER_THAN },
] as const;

/**
 * The size group, which is one row per answer the gardener gave.
 *
 * A container whose own shape is not a box was asked for its depth alone, so it
 * has one row rather than three. Drawing a length row for a pot would be the
 * product asking a question it refuses to ask when the pot is described.
 *
 * @param container - The container.
 * @param units - The gardener's two settings.
 * @returns The group.
 */
function howBigItIs(container: Container, units: UnitPreferences): ContainerGroup {
  const stored = {
    length: container.length_cm,
    width: container.width_cm,
    depth: container.depth_cm,
  };
  const table = (dimension: 'length' | 'width' | 'depth'): readonly Band[] =>
    dimension === 'depth' ? depthBands(units.length) : lengthBands(units.length);
  return {
    heading: HOW_BIG_EACH_ONE_IS,
    rows: SIZE_ROWS.flatMap((row) => {
      const cm = stored[row.dimension];
      if (cm === undefined) return [];
      const band = bandHolding(table(row.dimension), cm);
      return [
        {
          kind: 'size' as const,
          dimension: row.dimension,
          label: bandLabel(band, units, UNDER, row.openHigh, BAND_JOINER),
          caption: row.caption,
        },
      ];
    }),
  };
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
    heading: WHAT_IS_IN_THEM,
    rows: [
      {
        kind: 'filled',
        label: fillLabel(container.already_filled),
        caption: WHETHER_THERE_IS_SOIL,
        filled: container.already_filled ?? null,
      },
      { kind: 'stated', label: plantsInThemLabel(plants), caption: YOU_ADD_PLANTS_ON_THE_BED },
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
      {
        kind: 'resting',
        label: containerRestingRowLabel(container),
        caption: WHETHER_I_PLAN_ANYTHING_FOR_THESE,
      },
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
 * One of the three size screens, with the band the stored figure falls in marked.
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
  dimension: 'length' | 'width' | 'depth',
  units: UnitPreferences,
): ContainerAsk | null {
  const cm = { length: container.length_cm, width: container.width_cm, depth: container.depth_cm }[
    dimension
  ];
  if (cm === undefined) return null;
  const table = dimension === 'depth' ? depthBands(units.length) : lengthBands(units.length);
  return {
    title: asked.title,
    body: asked.body,
    answered: {
      kind: 'list',
      options: table.map((band) => ({
        value: band.id,
        label: bandLabel(band, units, UNDER, OPEN_HIGH[dimension], BAND_JOINER),
      })),
      standing: bandHolding(table, cm).id,
    },
  };
}

/**
 * The size a container takes once one of its three answers has been given again.
 *
 * The other two are carried across untouched and the volume is derived from
 * whichever three figures the container ends up with, so a bed that grows longer
 * states a volume that agrees with its own sides. `bedVolumeLitres` is the one
 * derivation and this does not restate it; a container with no length and width
 * states no volume, exactly as setting up writes one.
 *
 * @param container - The container as it stands.
 * @param question - Which of the three the gardener answered.
 * @param bandId - The band they pressed.
 * @param units - The gardener's two settings, which choose the band table.
 * @returns The size to store.
 */
export function containerSizeAfter(
  container: Container,
  question: 'length' | 'width' | 'depth',
  bandId: string,
  units: UnitPreferences,
): ContainerSize {
  const table = question === 'depth' ? depthBands(units.length) : lengthBands(units.length);
  const answered = figureOf(bandById(table, bandId));
  const held = sizeOfContainer(container);
  const size = {
    depthCm: question === 'depth' ? answered : held.depthCm,
    lengthCm: question === 'length' ? answered : held.lengthCm,
    widthCm: question === 'width' ? answered : held.widthCm,
  };
  return {
    ...size,
    volumeL:
      size.lengthCm === null || size.widthCm === null
        ? null
        : bedVolumeLitres(size.lengthCm, size.widthCm, size.depthCm),
  };
}
