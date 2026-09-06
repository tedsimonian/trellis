import type { GardenSpace, SpacePurpose } from '@trellis/domain';
import { SPACE_PURPOSE_VALUES } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { SEEDED_SPACE } from './garden.test-helper';
import { PURPOSE_ANSWERS, purposeLabel, purposeRow } from './purpose';

/**
 * The seeded space with whatever answer a case is about, or with none at all.
 *
 * Built by copying the fields a space is made of rather than by deleting one,
 * because `purpose` is optional on the schema and a key that is present and
 * undefined is a different value from a key that is absent.
 */
function spaceFor(purpose: SpacePurpose | undefined): GardenSpace {
  const bare = Object.fromEntries(
    Object.entries(SEEDED_SPACE).filter(([key]) => key !== 'purpose'),
  ) as GardenSpace;
  return purpose === undefined ? bare : { ...bare, purpose };
}

describe('the four answers', () => {
  it('are the four the enumeration allows, and no others', () => {
    // Not a hand-written list of four: a value added to
    // `data/enums/space_purpose.yaml` has to gain words here, and the test that
    // notices is this one.
    expect([...PURPOSE_ANSWERS.map((answer) => answer.value)].sort()).toEqual(
      [...SPACE_PURPOSE_VALUES].sort(),
    );
  });

  it('stand in the order setting up drew them', () => {
    expect(PURPOSE_ANSWERS.map((answer) => answer.value)).toEqual([
      'food',
      'flowers',
      'both',
      'trying_it',
    ]);
  });

  it("carry setting up's own words", () => {
    expect(PURPOSE_ANSWERS.map((answer) => answer.label)).toEqual([
      'Something to eat',
      'Flowers to look at',
      'Both',
      'I just want to try it',
    ]);
  });

  it('never share a wording between two answers', () => {
    const labels = PURPOSE_ANSWERS.map((answer) => answer.label);
    expect(new Set(labels).size).toBe(labels.length);
  });
});

describe('one answer in words', () => {
  it('is the words it was offered as', () => {
    expect(purposeLabel('food')).toBe('Something to eat');
    expect(purposeLabel('trying_it')).toBe('I just want to try it');
  });

  it('is nothing at all for a value the table has no words for', () => {
    // Cast because the point is a catalogue that has moved ahead of this table,
    // which is a state the type system is meant to make unreachable and storage
    // can still produce.
    expect(purposeLabel('orchard' as SpacePurpose)).toBeNull();
  });
});

describe('the row at the foot of a space', () => {
  it('states the standing answer over what the answer is', () => {
    expect(purposeRow(spaceFor('flowers'))).toEqual({
      label: 'Flowers to look at',
      caption: 'What this bed is for',
    });
  });

  it('is absent on a space that was never asked', () => {
    // A space built before the question existed. The row offers to change an
    // answer, and there is no answer to change.
    expect(purposeRow(spaceFor(undefined))).toBeNull();
  });

  it('is absent rather than blank where the answer has no words', () => {
    expect(purposeRow(spaceFor('orchard' as SpacePurpose))).toBeNull();
  });

  it('is drawn on the seeded garden, which was asked', () => {
    expect(purposeRow(SEEDED_SPACE)?.label).toBe('Something to eat');
  });
});
