import { containerNoun } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { gardenSpaceOf, SEEDED_SPACE } from './garden.test-helper';
import { nameGiven, nameRowFor, nameRows, NAME_MAX_CHARS } from './naming';

/**
 * What a gardener calls a bed and what they call the thing the plants are in.
 *
 * Three claims. That the block names the space first and then everything in it,
 * one row per record and never one per bed inside a record. That every row asks
 * its question in the noun of the thing it is about. And that a name of nothing
 * but spaces is not a name, which is what shuts the control on the screen.
 */

/** A bed holding two records, one of which stands for four pots. */
const SPACE = gardenSpaceOf({
  id: 'back-beds',
  name: 'Back beds',
  containers: [
    { id: 'the-bed', kind: 'raised_bed', label: 'two raised beds' },
    { id: 'the-pots', kind: 'pot', label: 'four pots', quantity: 4 },
  ],
});

describe('the rows of the block', () => {
  it('names the space first and then everything in it', () => {
    expect(nameRows(SPACE).map((row) => row.label)).toStrictEqual([
      'Back beds',
      'two raised beds',
      'four pots',
    ]);
  });

  it('is one row per record, however many beds one record stands for', () => {
    // The pots record carries a quantity of four and one name for all of them,
    // which is what the drawing captions. Splitting them is adding a container.
    expect(nameRows(SPACE)).toHaveLength(SPACE.containers.length + 1);
  });

  it('asks each question in the noun of the thing it is about', () => {
    const [space, bed, pots] = nameRows(SPACE);
    expect(space?.question).toBe('What do you call this space?');
    expect(bed?.question).toBe('What do you call this bed?');
    expect(pots?.question).toBe('What do you call this pot?');
  });

  it('says the same noun on the caption and in the hint', () => {
    const [, bed] = nameRows(SPACE);
    expect(bed?.caption).toBe('What you call this bed');
    expect(bed?.hint).toBe('Change what you call this bed');
  });

  it('takes the noun from the enumeration rather than from a table of its own', () => {
    const [, , pots] = nameRows(SPACE);
    expect(pots?.question).toContain(containerNoun('pot'));
  });

  it('draws a row for the seeded garden, which is what the app opens on', () => {
    // Every space carries a name and every container carries a label, because
    // the schema takes neither without one, so this is never empty.
    expect(nameRows(SEEDED_SPACE).length).toBeGreaterThan(0);
  });
});

describe('the row one screen is about', () => {
  it('is found by the space it names', () => {
    expect(nameRowFor(SPACE, { thing: 'space', spaceId: 'back-beds' })?.label).toBe('Back beds');
  });

  it('is found by the container it names', () => {
    const found = nameRowFor(SPACE, {
      thing: 'container',
      spaceId: 'back-beds',
      containerId: 'the-pots',
    });
    expect(found?.label).toBe('four pots');
  });

  it('is nothing where the container went while the screen was opening', () => {
    const found = nameRowFor(SPACE, {
      thing: 'container',
      spaceId: 'back-beds',
      containerId: 'a-pot-that-went',
    });
    expect(found).toBeNull();
  });

  it('never answers a container row with the space it stands in', () => {
    // The two carry different identifiers, and a match that read only the space
    // would hand a container's screen the bed's own name.
    const found = nameRowFor(SPACE, {
      thing: 'container',
      spaceId: 'back-beds',
      containerId: 'back-beds',
    });
    expect(found).toBeNull();
  });
});

describe('the name a gardener has given', () => {
  it('is what they typed', () => {
    expect(nameGiven('Back beds')).toBe('Back beds');
  });

  it('is trimmed on the way out, so a stray space is not part of the name', () => {
    expect(nameGiven('  Back beds  ')).toBe('Back beds');
  });

  it('keeps the space between two words, which is why nothing trims as they type', () => {
    expect(nameGiven('Back beds ')).toBe('Back beds');
  });

  it('is nothing at all where the field holds nothing', () => {
    expect(nameGiven('')).toBeNull();
  });

  it('is nothing at all where the field holds only spaces', () => {
    expect(nameGiven('   ')).toBeNull();
  });
});

describe('the cap', () => {
  it('is the figure the naming card measured, and is not the kicker cap', () => {
    // The two were the same number until the kicker moved to 31, and they part
    // the other way now that that cap publishes 27. The card says outright that
    // they were never derived from one another.
    expect(NAME_MAX_CHARS).toBe(28);
  });

  it('holds the longest name the design system itself writes, with room over', () => {
    // `Seed trays, cold frame` is the longest name any card draws.
    expect('Seed trays, cold frame'.length).toBeLessThan(NAME_MAX_CHARS);
  });
});
