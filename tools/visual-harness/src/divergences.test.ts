import { describe, expect, it } from 'vitest';

import { pairings } from './coverage.js';
import { DEVICE_HEIGHT, DEVICE_WIDTH } from './device.js';
import { DIVERGENCES } from './divergences.js';
import { excludedShare, registerFaults } from './register.js';

/**
 * The pairs whose counterpart carries no authority of its own, which is the only
 * thing a whole-picture entry is for.
 *
 * `garden-purpose` is judged against the prototype's onboarding step 5, and
 * `garden-plot.html` draws this screen as a card that deliberately takes three
 * of that screen's sentences away and its progress bar with them, so there is no
 * part of that drawing this screen is meant to match. `signin`'s counterpart is
 * a photograph of what this repository drew before the design system had a
 * sign-in card, so there is no part of it that judging the app against would
 * mean anything. Every other entry excuses the part of the screen its own
 * sentence is about, and both of these end the day their own drawing exists.
 */
const NOTHING_TO_JUDGE_AGAINST = ['garden-purpose', 'signin'];

/**
 * The surfaces whose band ends at the foot of the frame, each because that is
 * where the two drawings end rather than for want of a seam.
 *
 * A band that stops at the edge of the picture has one measured seam and one
 * that is only the edge, which is what left `onboarding-plants` judged on a
 * sixth of itself until 2026-08-19. So the edge has to be earned, and the three
 * below earned it on the pictures: the strip the phone reserves at the foot,
 * which `RESERVED_FOOT_TOP` names, is not clear on either side of any of them.
 *
 * `season-sheet` is drawn over the home bar, so those 24 rows are inside the
 * sheet's own scrolling body on both sides: the drawing files a job row across
 * rows 793 to 803 and the app paints its surface the whole way down, drawing no
 * row there only because the seeded season is short. The two task detail bands
 * are the same thing on a screen that scrolls: the drawing's home bar clips its
 * last answer at row 787 and the app's carries on under it, to row 797 with the
 * disclosures closed and to the last row of the frame with them open, because a
 * screen the gardener can scroll pays the strip under its last row rather than
 * in its viewport.
 *
 * `docs/visual-comparison-shortlist-and-sheet-seams-2026-08-19.md` is where all
 * three were measured. A fourth name here needs the same evidence.
 */
const MEASURED_TO_THE_FRAME_EDGE = ['season-sheet', 'task-detail', 'task-detail-expanded'];

/**
 * The register this repository ships, held to its own rules.
 *
 * `register.test.ts` proves the rules bite. This proves the entries obey them,
 * which is the check that catches the entry somebody adds in a hurry to make a
 * run go green. An entry with no authority is not an entry, and the fastest way
 * to prove that is to fail the build rather than to write it down again.
 */
describe('the shipped register', () => {
  it('reads', () => {
    expect(registerFaults(DIVERGENCES, new Set(pairings().map((pair) => pair.app)))).toEqual([]);
  });

  it('gives every entry an authority that names a decision', () => {
    const unauthorised = DIVERGENCES.filter(
      (entry) => !('pullRequest' in entry.authority) && !('captain' in entry.authority),
    );
    expect(unauthorised.map((entry) => entry.surface)).toEqual([]);
  });

  it('says something a person can read about each one', () => {
    const shortest = Math.min(...DIVERGENCES.map((entry) => entry.says.length));
    expect(shortest).toBeGreaterThan('It differs.'.length);
  });

  it('names the part of the screen it is about, except where nothing can be judged', () => {
    const wholePicture = DIVERGENCES.filter((entry) => entry.region === undefined);
    expect(wholePicture.map((entry) => entry.surface)).toEqual(NOTHING_TO_JUDGE_AGAINST);
  });

  it('ends a band at the foot of the frame only where that was measured', () => {
    const toTheEdge = DIVERGENCES.filter(
      (entry) =>
        entry.region !== undefined && entry.region.y + entry.region.height >= DEVICE_HEIGHT,
    );
    expect(toTheEdge.map((entry) => entry.surface)).toEqual(MEASURED_TO_THE_FRAME_EDGE);
  });

  it('leaves part of every other picture for the comparison to judge', () => {
    const shares = DIVERGENCES.filter((entry) => entry.region !== undefined).map((entry) =>
      excludedShare(entry, DEVICE_WIDTH, DEVICE_HEIGHT),
    );
    expect(Math.max(...shares)).toBeLessThan(1);
  });
});
