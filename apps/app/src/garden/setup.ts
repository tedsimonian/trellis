import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, UnitPreferences } from '@trellis/domain';

import { LETS_GO_TO_SETUP, STILL_TO_SET_UP } from './copy';
import { containerSpecs, outstandingCount, type ContainerSpec } from './spec';

/**
 * Setting a space up, which is one control on the space and a screen behind it.
 *
 * The captain settled the shape on 3 September 2026, in their own words: "If you
 * need the user to set up things then just have simple CTA's that will say let's
 * go to setup instead of showing a huge list of things that they need to do it
 * is messy hard to read and hard to follow".
 *
 * So the list of what every group in a bed needs to grow in is a screen rather
 * than a block at the foot of the space, and the space carries one control that
 * leads to it. Nothing about the list itself changes: `spec.ts` still decides
 * every card on it and `outstandingCount` is still the one count of what is not
 * sorted, so whether the control is drawn and what the screen behind it holds
 * are one reading rather than two.
 *
 * This module is the seam and holds no figure of its own. It exists so the
 * control and the screen are built from one reading of one space, which is what
 * a second reading somewhere else would eventually contradict.
 */

/** The one control on a space that leads to setting it up. */
export interface SetupCall {
  /** What the control says, which is the captain's own words. */
  readonly label: string;
  /**
   * What sits under it, saying setting up is unfinished rather than how much of it is.
   *
   * **The count comes off that sentence entirely**, which is firstmate's ruling
   * of 4 September 2026, resting on the captain's own instruction of the day
   * before: a simple call to action saying let's go to setup rather than a list
   * of what needs doing. Neither noun the sentence could reach was the answer,
   * because the figure is of plantings: `plant` is arithmetically false about
   * what `containerSpecs` writes one card per, and `group` is this repository's
   * own word for what a tap acts on rather than a gardener's. The number was a
   * preview of what the screen behind the control states in full one press
   * later, so losing it costs a beginner nothing.
   */
  readonly caption: string;
}

/**
 * The control, or null where the space has nothing outstanding.
 *
 * Null rather than a control saying there is nothing to do, because a control
 * that leads to a screen with nothing on it is a control that does not behave,
 * which is the rule a mark promising a destination already keeps. A gardener who
 * wants to read what their plants are standing in reaches the same screen from
 * the space's own settings, where `space-settings.ts` draws the row for it under
 * what is in the bed. That row is there at every count, because it is about the
 * record rather than about work still owed, so nothing on this screen becomes
 * unreachable on the press that answers the last card.
 *
 * @param outstanding - How many of the space's groups still need something.
 * @returns The control, or null.
 */
export function setupCall(outstanding: number): SetupCall | null {
  if (outstanding <= 0) return null;
  return { label: LETS_GO_TO_SETUP, caption: STILL_TO_SET_UP };
}

/** The screen that control opens. */
export interface SetupScreen {
  readonly spaceId: string;
  /** The bed's own name, which is what the bar over the screen says. */
  readonly name: string;
  /** One card per group, in the order the gardener added them. */
  readonly specs: readonly ContainerSpec[];
  /** How many of those are not sorted, which is what the foot of the list counts. */
  readonly outstanding: number;
}

/**
 * Everything the setup screen draws.
 *
 * @param space - The space being set up.
 * @param crops - The curated record behind every crop planted in it, by slug.
 * @param units - The gardener's two unit settings.
 * @returns The screen.
 */
export function setupScreen(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  units: UnitPreferences,
): SetupScreen {
  const specs = containerSpecs(space, crops, units);
  return {
    spaceId: space.id,
    name: space.name,
    specs,
    outstanding: outstandingCount(specs),
  };
}
