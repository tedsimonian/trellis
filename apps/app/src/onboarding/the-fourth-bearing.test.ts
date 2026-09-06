import { describe, expect, it } from 'vitest';

import { FACING, NOT_SURE } from '../garden/copy';
import { gardenSpaceOf } from '../garden/garden.test-helper';
import { spaceSettings } from '../garden/space-settings';

import { aspectDegreesFrom, bearingFromDegrees, ASPECT_ANSWERS } from './answers';
import type { AspectAnswer, Bearing } from './answers';
import {
  BEARING_CLAUSE,
  BEARING_LETTER,
  BEARING_MEANING,
  BEARING_NAME,
  BEARING_WORD,
} from './copy';

/**
 * The fourth bearing, from the answer a gardener gives to the sentence they read.
 *
 * `scenario-onboarding.html` published north on 29 August 2026, and until then a
 * gardener standing in front of a north-facing bed had no answer to give and
 * nothing anywhere said why the option was absent. The route below the compass
 * was not it either: "I am not sure" says the gardener does not know which way
 * the bed faces, and this gardener knows exactly.
 *
 * Every sentence asserted here is quoted from that card rather than written
 * about it, so this file fails the day the app and the design system part.
 */
describe('a north-facing bed can be described', () => {
  /** The four the compass offers, which is every answer but `not_sure`. */
  const BEARINGS = ASPECT_ANSWERS.filter((answer): answer is Bearing => answer !== 'not_sure');

  it('offers north on the compass, in compass order', () => {
    expect(BEARINGS).toEqual(['north', 'east', 'south', 'west']);
  });

  it('stores it as nought degrees, and reads that back as north', () => {
    expect(aspectDegreesFrom('north')).toBe(0);
    expect(bearingFromDegrees(0)).toBe('north');
  });

  // The sentence is the card's, word for word, from "What each bearing says".
  it('says what the bearing means for the bed, in the card own words', () => {
    expect(BEARING_MEANING.north).toBe(
      'Shade through the middle of the day, because the sun passes to the south of it. Midsummer gives it a little at each end, and winter gives it none.',
    );
  });

  it('names it the way the card heads that sentence', () => {
    expect(BEARING_NAME.north).toBe('North facing');
    expect(BEARING_LETTER.north).toBe('N');
  });

  it('carries it into the two places a bearing is said as a bare word', () => {
    expect(BEARING_WORD.north).toBe('north');
    expect(BEARING_CLAUSE.north).toBe('north-facing');
  });

  /**
   * Every table keyed on `Bearing` answers for every bearing, read off the
   * answer vocabulary rather than off a list written here, so a fifth bearing
   * would fail this as well as the compiler.
   */
  it('answers for every bearing in every table a bearing is read from', () => {
    for (const bearing of BEARINGS) {
      expect(BEARING_LETTER[bearing]).toBeTruthy();
      expect(BEARING_NAME[bearing]).toBeTruthy();
      expect(BEARING_WORD[bearing]).toBeTruthy();
      expect(BEARING_CLAUSE[bearing]).toBeTruthy();
      expect(BEARING_MEANING[bearing]).toBeTruthy();
      expect(aspectDegreesFrom(bearing)).not.toBeNull();
    }
  });

  it('keeps not sure a first-class answer rather than a bearing', () => {
    const notSure: AspectAnswer = 'not_sure';
    expect(aspectDegreesFrom(notSure)).toBeNull();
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
});
