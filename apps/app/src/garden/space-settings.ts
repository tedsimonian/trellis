import {
  containerCount,
  uniformContainerKind,
  type GardenSpace,
  type GreenhouseThermometer,
  type GreenhouseVentilation,
} from '@trellis/domain';

import { BEARING_NAME } from '../onboarding/copy';

import {
  A_THERMOMETER,
  ADD_ONE_TAKE_ONE_OUT,
  CHANGE_WHAT_I_PLAN_AGAINST,
  containersHere,
  coverRowLabel,
  FITTED,
  FROST_REACHES_THEM_APART,
  HOW_MUCH_SUN_I_THINK,
  NOT_FITTED,
  RESTING_AND_REMOVING,
  SO_I_CAN_READ_IT,
  SO_I_KNOW_IT_CAN_VENT,
  sunRowLabel,
  THOSE_LAST_THREE_STAY,
  VENTS,
  WHAT_I_PLAN_THIS_BED_AGAINST,
  WHAT_IS_IN_IT,
  WHAT_YOU_HAVE_FITTED,
  WHETHER_I_PLAN_ANYTHING,
  WHICH_WAY_IT_FACES,
} from './copy';
import { restingRowLabel } from './resting';
import { removalRow } from './removal-row';
import { cityRow } from './space-city';

/**
 * What a garden space lets a gardener change, and why the rest of it does not.
 *
 * The captain settled the split on 24 August 2026 and it is one sentence:
 * **anything the task generator reads to decide what to grow and when is fixed
 * for the life of the space**. Three facts answer to that, so this screen states
 * them and changes none of them, and everything else about a bed is changed from
 * here.
 *
 * `garden-space-settings.html` draws it, and the one rule worth knowing before
 * touching the drawing is that a read-only row is the same row with the chevron
 * and the press taken off. Same box, same height, same two lines, same hairline,
 * same ink. It is **never** greyed out: `text.disabled` means a control is shut,
 * which is a thing that could be open and is not, and these three could never be
 * open. Drawing them shut would say the wrong thing twice, and it would put the
 * reason a gardener has to read into the ink this system reserves for text
 * nobody has to.
 *
 * Which groups there are is decided here rather than in the drawing, so the
 * greenhouse group appearing is a property of the space rather than a branch
 * inside a component. That is the split every other surface in this app keeps.
 */

/** One row of the settings screen, and what pressing it does. */
export type SettingsRow =
  /** How much sun the bed gets, which opens the two questions the figure comes from. */
  | { readonly kind: 'sun'; readonly label: string; readonly caption: string }
  /**
   * A fact that is fixed for the life of the space, with the reason on the row.
   *
   * It opens nothing, so it carries no hint: there is nowhere for it to lead and
   * a mark promising a destination is drawn only where one exists.
   */
  | { readonly kind: 'stated'; readonly label: string; readonly caption: string }
  /** What there is in the bed to plant in, which opens the container list. */
  | { readonly kind: 'containers'; readonly label: string; readonly caption: string }
  /**
   * A thing fitted in a greenhouse, which opens nothing: one press is the answer.
   *
   * Two answers and no screen behind them, so it takes the shape the theme and
   * unit rows already have, with the answer at the right rather than a chevron.
   * A switch would be a control this system does not draw anywhere.
   */
  | {
      readonly kind: 'fitting';
      /** Which of the two it is, which is what a press writes. */
      readonly fitting: 'thermometer' | 'vents';
      readonly label: string;
      readonly caption: string;
      /** The answer that stands, at the right of the row. */
      readonly value: string;
      /** Whether it is fitted, which is what a press turns over. */
      readonly fitted: boolean;
    }
  /** Whether the product plans anything for this bed, which opens the two answers. */
  | { readonly kind: 'resting'; readonly label: string; readonly caption: string }
  /** Taking the bed out, which opens the confirmation. */
  | {
      readonly kind: 'delete';
      readonly label: string;
      readonly caption: string;
      /** What a screen reader hears, or null on the only bed a garden has. */
      readonly hint: string | null;
    };

/** One group of the settings screen, under a heading of its own. */
export interface SettingsGroup {
  /** The heading over it. */
  readonly heading: string;
  /** The rows, in the order the card draws them. */
  readonly rows: readonly SettingsRow[];
  /** The line under the group, or null where it has none. */
  readonly caption: string | null;
}

/**
 * The first group, which is the four facts the generator reads about a space.
 *
 * The sun leads because it is the only one of the four a gardener changes, and
 * the reason each of the other three is fixed is on its own second line, in the
 * same slot the sun row uses for the question it answers.
 *
 * @param space - The space being looked at.
 * @returns The group.
 */
function whatIPlanAgainst(space: GardenSpace): SettingsGroup {
  return {
    heading: WHAT_I_PLAN_THIS_BED_AGAINST,
    rows: [
      {
        kind: 'sun',
        label: sunRowLabel(space.sun_hours_estimate),
        caption: HOW_MUCH_SUN_I_THINK,
      },
      // Read through `space-city.ts` rather than built again here: the city
      // row arrived on the space itself before this screen existed, and one
      // row written twice is two places for it to disagree about the same bed.
      { kind: 'stated', ...cityRow(space) },
      { kind: 'stated', label: coverRowLabel(space.exposure), caption: FROST_REACHES_THEM_APART },
      { kind: 'stated', label: facingRowLabel(space), caption: WHICH_WAY_IT_FACES },
    ],
    caption: THOSE_LAST_THREE_STAY,
  };
}

/**
 * Which way the bed faces, in the words the compass itself uses.
 *
 * A gardener who said they were not sure gets the compass's own fourth answer
 * rather than no row at all, because the caption under the group counts three
 * fixed facts and a bed with two of them would make that sentence false. The
 * bearing is fixed either way: nothing in the product can change it, whether it
 * was answered or not.
 *
 * @param space - The space.
 * @returns The row's own heading.
 */
function facingRowLabel(space: GardenSpace): string {
  const bearing = bearingOf(space.aspect_degrees);
  return BEARING_NAME[bearing];
}

/** How far round the compass each bearing sits, which is what was stored. */
const BEARING_DEGREES = { east: 90, south: 180, west: 270 } as const;

/**
 * Which bearing a stored angle is, or the compass's fourth answer.
 *
 * The three the compass offers are the three the app can store, so an angle is
 * matched against them rather than rounded into a sector: onboarding writes one
 * of exactly three figures and a space that answered nothing carries none.
 *
 * @param degrees - What the space carries, or undefined.
 * @returns The bearing, or `not_sure`.
 */
function bearingOf(degrees: number | undefined): keyof typeof BEARING_NAME {
  if (degrees === BEARING_DEGREES.east) return 'east';
  if (degrees === BEARING_DEGREES.south) return 'south';
  if (degrees === BEARING_DEGREES.west) return 'west';
  return 'not_sure';
}

/**
 * The second group, which is one row into the list of what is in the bed.
 *
 * The row's own heading is what the containers are, in the words the garden
 * index already names them by, so the settings screen and the index cannot come
 * to call one bed two things.
 *
 * @param space - The space being looked at.
 * @returns The group.
 */
function whatIsInIt(space: GardenSpace): SettingsGroup {
  return {
    heading: WHAT_IS_IN_IT,
    rows: [
      {
        kind: 'containers',
        label: containersHere(uniformContainerKind(space.containers), containerCount(space)),
        caption: ADD_ONE_TAKE_ONE_OUT,
      },
    ],
    caption: null,
  };
}

/**
 * The third group, which a space under glass has and no other space does.
 *
 * A thermometer and a set of vents are hardware, and hardware arrives after the
 * house does, which is what makes them changeable where the exposure above them
 * is not: fitting a thermometer tells the product something truer about a house
 * it already plans correctly, and moving a bed under glass would be a different
 * plan for a different bed.
 *
 * @param space - The space being looked at.
 * @returns The group, or null where the space is not under glass.
 */
function whatYouHaveFitted(space: GardenSpace): SettingsGroup | null {
  const glass = space.greenhouse;
  if (glass === undefined) return null;
  const thermometer = glass.thermometer !== 'none';
  const vents = glass.ventilation !== 'none';
  return {
    heading: WHAT_YOU_HAVE_FITTED,
    rows: [
      {
        kind: 'fitting',
        fitting: 'thermometer',
        label: A_THERMOMETER,
        caption: SO_I_CAN_READ_IT,
        value: thermometer ? FITTED : NOT_FITTED,
        fitted: thermometer,
      },
      {
        kind: 'fitting',
        fitting: 'vents',
        label: VENTS,
        caption: SO_I_KNOW_IT_CAN_VENT,
        value: vents ? FITTED : NOT_FITTED,
        fitted: vents,
      },
    ],
    caption: null,
  };
}

/**
 * The last group, which is the two acts that stop a bed generating work.
 *
 * In the order of how much they take, which is the card's own reason for the
 * heading. Resting is undone by one press on the same row that made it and
 * takes no confirmation; deleting takes the plants and the jobs with it and goes
 * through the one confirmation every destructive act in this product goes
 * through.
 *
 * @param space - The space being looked at.
 * @param spaces - How many spaces the garden holds.
 * @returns The group.
 */
function restingAndRemoving(space: GardenSpace, spaces: number): SettingsGroup {
  const removal = removalRow(spaces);
  return {
    heading: RESTING_AND_REMOVING,
    rows: [
      {
        kind: 'resting',
        label: restingRowLabel(space),
        caption: WHETHER_I_PLAN_ANYTHING,
      },
      {
        kind: 'delete',
        label: removal.label,
        caption: removal.caption,
        hint: removal.hint,
      },
    ],
    caption: null,
  };
}

/**
 * What a press on one of the two fitting rows writes.
 *
 * The row has two answers and the vocabularies behind it have four each, so a
 * press has to name one of the four and the plainest is what it names: a min and
 * max thermometer is the ordinary greenhouse instrument, and vents somebody
 * opens are the ordinary vents. Neither is a guess about the gardener's own
 * equipment past the answer they gave, and each errs the safe way: the
 * thermometer answer is only ever read as fitted or not, and the venting rule
 * treats manual vents as an instruction the gardener has to act on, so a house
 * with automatic openers is told to do something it did not need rather than
 * left unwarned.
 *
 * Whether the row should offer the whole vocabulary instead of two answers is
 * the design system's, and is raised in
 * `docs/design-requests/2026-08-24-what-a-space-lets-you-change.md`.
 *
 * @param fitting - Which of the two.
 * @param fitted - Whether it is fitted now, which a press turns over.
 * @returns What to write.
 */
export function fittingAfterPress(
  fitting: 'thermometer' | 'vents',
  fitted: boolean,
):
  | { readonly thermometer: GreenhouseThermometer }
  | { readonly ventilation: GreenhouseVentilation } {
  if (fitting === 'thermometer') {
    return { thermometer: fitted ? 'none' : 'min_max_thermometer' };
  }
  return { ventilation: fitted ? 'none' : 'manual_vents_only' };
}

/**
 * The row at the foot of the space that opens this screen.
 *
 * It carries no label of its own, because the label is `SpaceView.meta`: the
 * card is emphatic that the bar and this row state the same three facts in the
 * same words, and two builders would be two wordings free to drift.
 */
export interface SettingsRowLine {
  /** What the row promises, under the three facts. */
  readonly caption: string;
  /** What a screen reader hears about where it leads. */
  readonly hint: string;
}

/**
 * That row.
 *
 * A function rather than a constant so that the screen assembles it the way it
 * assembles every other row of the same block, and so that a row that later has
 * to read the space has somewhere to read it.
 *
 * @returns The row.
 */
export function settingsRowLine(): SettingsRowLine {
  return { caption: WHAT_I_PLAN_THIS_BED_AGAINST, hint: CHANGE_WHAT_I_PLAN_AGAINST };
}

/**
 * Every group of the settings screen, in the order the card draws them.
 *
 * @param space - The space being looked at.
 * @param spaces - How many spaces the garden holds, which the delete row reads.
 * @returns The groups.
 */
export function spaceSettings(space: GardenSpace, spaces: number): readonly SettingsGroup[] {
  const fitted = whatYouHaveFitted(space);
  return [
    whatIPlanAgainst(space),
    whatIsInIt(space),
    ...(fitted === null ? [] : [fitted]),
    restingAndRemoving(space, spaces),
  ];
}
