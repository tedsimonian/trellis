import { describe, expect, it } from 'vitest';

import { FACING, NOT_SURE } from '../garden/copy';
import { gardenSpaceOf } from '../garden/garden.test-helper';
import { spaceSettings } from '../garden/space-settings';

import { bearingFromDegrees, ASPECT_ANSWERS } from './answers';
import type { AspectAnswer, Bearing } from './answers';
import { BEARING_NAME, BEARING_WORD } from './copy';

/**
 * The fourth bearing, from the angle a bed carries to the sentence a gardener
 * reads.
 *
 * `scenario-onboarding.html` published north on 29 August 2026, and until then a
 * gardener standing in front of a north-facing bed had no answer to give and
 * nothing anywhere said why the option was absent. The route below the compass
 * was not it either: "I am not sure" says the gardener does not know which way
 * the bed faces, and this gardener knows exactly.
 *
 * **The question went with the captain's playtest of 5 September 2026**, along
 * with the compass, its letters and the four sentences that said what each
 * bearing meant for the bed. So the half this file still measures is the
 * reading: a bed described before that day carries a real angle, the two
 * surfaces that state one are read-only, and nought degrees is still an answer
 * and a falsy one.
 * `docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md` stages the
 * cut, because `scenario-onboarding.html` still draws the drawing.
 */
describe('a north-facing bed already described', () => {
  /** The four a compass offered, which is every answer but `not_sure`. */
  const BEARINGS = ASPECT_ANSWERS.filter((answer): answer is Bearing => answer !== 'not_sure');

  it('keeps the four in compass order', () => {
    expect(BEARINGS).toEqual(['north', 'east', 'south', 'west']);
  });

  it('reads nought degrees back as north', () => {
    expect(bearingFromDegrees(0)).toBe('north');
  });

  it('names it the way the card heads that sentence', () => {
    expect(BEARING_NAME.north).toBe('North facing');
  });

  it('carries it into the place a bearing is said as a bare word', () => {
    expect(BEARING_WORD.north).toBe('north');
  });

  /**
   * Every table keyed on `Bearing` answers for every bearing, read off the
   * answer vocabulary rather than off a list written here, so a fifth bearing
   * would fail this as well as the compiler.
   */
  it('answers for every bearing in both tables a bearing is read from', () => {
    for (const bearing of BEARINGS) {
      expect(BEARING_NAME[bearing]).toBeTruthy();
      expect(BEARING_WORD[bearing]).toBeTruthy();
    }
  });

  it('keeps not sure a first-class answer rather than a bearing', () => {
    const notSure: AspectAnswer = 'not_sure';
    expect(BEARING_NAME[notSure]).toBe('Not sure which way');
  });

  /**
   * The bed's own settings screen states the bearing back, and it read a
   * `BEARING_DEGREES` table of its own until 29 August 2026. North stores nought
   * degrees, which that table did not hold, so a gardener who had just described
   * a north-facing bed read `Not sure which way` on the bed they had described.
   *
   * The bearing was the row's own heading until 6 September 2026, so the claim
   * is about what the row states rather than what it is called: the row is named
   * `Facing` and the bearing is the answer beside it.
   */
  it('states north back on the bed own settings, rather than not sure', () => {
    const bed = gardenSpaceOf({
      id: 'space-1',
      name: 'Back beds',
      aspect: 0,
      containers: [{ id: 'bed', label: 'Two raised beds', quantity: 2 }],
    });
    const [planned] = spaceSettings(bed, 2);
    const facing = planned?.rows.find((row) => row.label === FACING);
    const stated = planned?.rows.map((row) => (row.kind === 'stated' ? row.value : null));
    expect(facing?.kind === 'stated' ? facing.value : null).toBe('North');
    expect(stated).not.toContain(NOT_SURE);
  });

  /**
   * The named loss of 5 September 2026, stated rather than left to be found.
   *
   * Setting up asks nothing about which way a bed faces, so `spaceFrom` writes
   * no `aspect_degrees` at all, and the row on the bed's own settings is
   * read-only by the captain's ruling of 24 August 2026. So a bed described
   * from that day on reads *Not sure* for good, and there is nowhere in the
   * product to correct it.
   *
   * The bearing is read off the row's answer rather than its name, for the
   * reason the test above states: since 6 September 2026 the row is named
   * `Facing` and the bearing is the value beside it. What setting up itself
   * writes is `space.test.ts`'s own claim, which this states from the other end.
   */
  it('states not sure for a bed described since the question went', () => {
    const bed = gardenSpaceOf({
      id: 'space-1',
      name: 'Back beds',
      containers: [{ id: 'bed', label: 'Two raised beds', quantity: 2 }],
    });
    const [planned] = spaceSettings(bed, 2);
    const facing = planned?.rows.find((row) => row.label === FACING);
    expect(facing?.kind === 'stated' ? facing.value : null).toBe(NOT_SURE);
  });
});
