import type { Exposure } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { roomForAFirstGarden } from '../entitlement/caps';
import { CURRENT_ALLOWANCES } from '../entitlement/plan';
import {
  askedNumber,
  COUNT_OPENS_AT,
  countIsCapped,
  countWithin,
  isBed,
  questionsFor,
  totalQuestions,
} from './questions';

/** A gardener with seven pots, which the four-answer list could not express. */
const SEVEN_POTS = 7;

/** A bed of forty containers, which is the acceptance the whole change is held to. */
const FORTY_CONTAINERS = 40;

/**
 * Step 3, and the count that is a contract.
 *
 * "Five questions, and never a sixth" is the card's own line, and the thing
 * that makes it hard to keep is that two of the five take several screens. So
 * every test here separates the two: how many screens there are, and how many
 * questions those screens belong to.
 */

const EVERYWHERE: readonly Exposure[] = ['outdoor', 'greenhouse', 'indoor'];

describe('the count, which is the contract', () => {
  it('never asks a sixth, wherever the gardener is growing', () => {
    for (const exposure of EVERYWHERE) {
      const asked = new Set(questionsFor(exposure, 'raised_bed').map((one) => one.question));
      expect(asked.size).toBeLessThanOrEqual(5);
      expect(Math.max(...asked)).toBeLessThanOrEqual(5);
    }
  });

  it('promises four under cover and five outdoors, not five everywhere', () => {
    expect(totalQuestions('outdoor')).toBe(5);
    expect(totalQuestions('greenhouse')).toBe(4);
    expect(totalQuestions('indoor')).toBe(4);
  });

  it('asks the five in the order both cards draw them, fill last', () => {
    // `scenario-four-questions.html` numbers its own five panels and puts what
    // is in it at the end, after the two about the light, and
    // `garden-containers.html` draws the same question as the last of the three
    // adding a container asks. So the ordinals run in that order and the one a
    // covered place drops is the fourth rather than the last.
    expect([...new Set(questionsFor('outdoor', 'raised_bed').map((one) => one.question))]).toEqual([
      1, 2, 3, 4, 5,
    ]);
    expect([
      ...new Set(questionsFor('greenhouse', 'raised_bed').map((one) => one.question)),
    ]).toEqual([1, 2, 3, 5]);
  });

  it('counts what it asks without a gap, however the ordinals fall', () => {
    // A covered place is never asked what is above it, so its four questions
    // carry the ordinals one, two, three and five. What the kicker prints is a
    // rank among what is really asked, which is what stops it reading "5 of 4".
    for (const exposure of EVERYWHERE) {
      const questions = questionsFor(exposure, 'raised_bed');
      const printed = [...new Set(questions.map((one) => askedNumber(questions, one.question)))];
      expect(printed).toEqual(
        Array.from({ length: totalQuestions(exposure) }, (_unused, index) => index + 1),
      );
    }
  });

  it('holds the kicker still across every screen of one question', () => {
    // Question one takes two screens and question two takes three in a bed, and
    // all five count the same number, which is the whole reason the line exists.
    const questions = questionsFor('outdoor', 'raised_bed');
    const sizes = questions.filter((one) => one.question === 2);
    expect(sizes).toHaveLength(3);
    expect(new Set(sizes.map((one) => askedNumber(questions, one.question))).size).toBe(1);
  });

  it('asks whether the container already holds its fill, of every place', () => {
    // The captain settled it on 24 August 2026, against the card's own
    // four-question contract: a pot on a sill needs compost exactly as a raised
    // bed needs soil, and `fillVolume` in the engine reads the answer whatever
    // the container is.
    for (const exposure of EVERYWHERE) {
      expect(questionsFor(exposure, 'pot').map((one) => one.id)).toContain('alreadyFilled');
    }
  });

  it('asks exactly as many as it promised', () => {
    for (const exposure of EVERYWHERE) {
      const asked = new Set(questionsFor(exposure, 'pot').map((one) => one.question));
      expect(asked.size).toBe(totalQuestions(exposure));
    }
  });

  it('drops the overhead question under cover, and only that one', () => {
    const outdoors = questionsFor('outdoor', 'pot').map((one) => one.id);
    const under = questionsFor('greenhouse', 'pot').map((one) => one.id);
    expect(outdoors).toContain('above');
    expect(under).not.toContain('above');
    expect(under).toEqual(outdoors.filter((id) => id !== 'above'));
  });
});

describe('the screens, which are not the questions', () => {
  it('takes three screens over question two for a bed and one for a container', () => {
    const bed = questionsFor('outdoor', 'raised_bed').filter((one) => one.question === 2);
    expect(bed.map((one) => one.id)).toEqual(['lengthBandId', 'widthBandId', 'depthBandId']);
    expect(questionsFor('outdoor', 'pot').filter((one) => one.question === 2)).toHaveLength(1);
  });

  it('holds the question number still across the screens it takes', () => {
    const bed = questionsFor('outdoor', 'raised_bed').filter((one) => one.question === 2);
    expect(bed.every((one) => one.question === 2)).toBe(true);
  });

  it('asks a bed for its length and a container for nothing but depth', () => {
    expect(isBed('raised_bed')).toBe(true);
    expect(isBed('ground')).toBe(true);
    expect(isBed('pot')).toBe(false);
    expect(isBed('grow_bag')).toBe(false);
    expect(isBed('windowsill_tray')).toBe(false);
  });

  it('gives every screen a title, and never an empty one', () => {
    for (const exposure of EVERYWHERE) {
      for (const one of questionsFor(exposure, 'raised_bed')) {
        expect(one.title.length).toBeGreaterThan(0);
        expect(one.body === null || one.body.length > 0).toBe(true);
      }
    }
  });
});

describe('what can be drawn before the container is known', () => {
  it('offers the two screens that depend on nothing', () => {
    const opening = questionsFor('outdoor', null);
    expect(opening.map((one) => one.id)).toEqual(['containerKind', 'count']);
  });

  it('grows once the container is answered', () => {
    expect(questionsFor('outdoor', 'raised_bed').length).toBeGreaterThan(
      questionsFor('outdoor', null).length,
    );
  });
});

describe('what each place can hold', () => {
  it('offers no bed and no grow bag indoors', () => {
    const [container] = questionsFor('indoor', null);
    const offered =
      container?.answered.kind === 'choice'
        ? container.answered.options.map((option) => option.value)
        : [];
    expect(offered).toEqual(['windowsill_tray', 'pot', 'plastic_container']);
  });

  it('offers the ground under glass, because a greenhouse often has a border', () => {
    const [container] = questionsFor('greenhouse', null);
    const offered =
      container?.answered.kind === 'choice'
        ? container.answered.options.map((option) => option.value)
        : [];
    expect(offered).toContain('ground');
  });

  it('labels every choice it offers', () => {
    for (const one of questionsFor('outdoor', 'raised_bed')) {
      if (one.answered.kind !== 'choice') continue;
      expect(one.answered.options.length).toBeGreaterThan(0);
      expect(one.answered.options.every((option) => option.label.length > 0)).toBe(true);
    }
  });
});

describe('the count, which the plan alone may ever bound', () => {
  /** The count question, whichever branch of step 3 it is asked on. */
  function countQuestion() {
    const found = questionsFor('outdoor', 'raised_bed').find((one) => one.id === 'count');
    if (found === undefined) throw new Error('Step 3 no longer asks how many there are.');
    return found;
  }

  it('is answered by counting rather than from a list', () => {
    // The whole of the fix of 25 August 2026. It was a list of four answers, so
    // the largest exact number a gardener could describe was three and the
    // fourth answer was open ended and stored as the number it opened at.
    expect(countQuestion().answered.kind).toBe('count');
  });

  it('opens on one, which is the fewest a gardener can have', () => {
    expect(COUNT_OPENS_AT).toBe(1);
    expect(countWithin(COUNT_OPENS_AT, null)).toBe(COUNT_OPENS_AT);
  });

  it('can express seven, and seven is what it answers', () => {
    // The acceptance case: a gardener with seven pots says seven.
    expect(countWithin(SEVEN_POTS, null)).toBe(SEVEN_POTS);
    expect(countIsCapped(SEVEN_POTS, null)).toBe(false);
  });

  it('can express forty, because nothing here has a ceiling of its own', () => {
    expect(countWithin(FORTY_CONTAINERS, null)).toBe(FORTY_CONTAINERS);
    expect(countIsCapped(FORTY_CONTAINERS, null)).toBe(false);
  });

  it('lets a gardener setting up today say any number at all', () => {
    // The rule above joined to what the app really hands it. Setting up and
    // adding a space both pass the room a first garden has, and while the MVP
    // is being tested that is no ceiling at all.
    const room = roomForAFirstGarden(CURRENT_ALLOWANCES);
    expect(room.containers).toBeNull();
    expect(countWithin(FORTY_CONTAINERS, room.containers)).toBe(FORTY_CONTAINERS);
  });

  it('never falls under one, however little room a plan leaves', () => {
    // A plan with no room left is a refusal the flow makes before it opens, so
    // the panel never draws nought: nought containers is not a garden space.
    expect(countWithin(0, null)).toBe(COUNT_OPENS_AT);
    expect(countWithin(SEVEN_POTS, 0)).toBe(COUNT_OPENS_AT);
  });

  it('stops at the number the plan has room for, and says it is standing there', () => {
    const room = 2;
    expect(countWithin(SEVEN_POTS, room)).toBe(room);
    expect(countIsCapped(room, room)).toBe(true);
    expect(countIsCapped(room - 1, room)).toBe(false);
  });

  it('leaves every other question answered from its own list', () => {
    for (const question of questionsFor('outdoor', 'raised_bed')) {
      if (question.id === 'count') continue;
      expect(question.answered.kind).not.toBe('count');
    }
  });
});
