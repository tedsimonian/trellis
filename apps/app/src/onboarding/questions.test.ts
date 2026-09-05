import type { Exposure } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { roomForAFirstGarden } from '../entitlement/caps';
import { CURRENT_ALLOWANCES } from '../entitlement/plan';
import { SUN_HOURS_ANSWERS } from './answers';
import {
  askedNumber,
  COUNT_OPENS_AT,
  countIsCapped,
  countWithin,
  isBed,
  onboardingQuestionsFor,
  questionsFor,
} from './questions';

/** A gardener with seven pots, which the four-answer list could not express. */
const SEVEN_POTS = 7;

/** A bed of forty containers, which is the acceptance the whole change is held to. */
const FORTY_CONTAINERS = 40;

/**
 * Every question that describes a container, and the narrowing setting up asks.
 *
 * "Four questions, and never a fifth" is the card's own line, and the captain
 * has overruled it three times: for what is in the container on 24 August 2026,
 * for how much sun the bed gets on 25 August, and in the other direction on
 * 5 September 2026, when the playtest took all but the container out of setting
 * up. So the table is the Garden tab's now, which reopens every one of its ten
 * screens from the bed's own settings, and `onboardingQuestionsFor` is the five
 * setting up walks.
 *
 * The thing that makes the table hard to hold is that a question is not a
 * screen: one question takes three screens where the container is a bed. So
 * every test here separates the two, how many screens there are and how many
 * questions those screens belong to, and `askedIn` counts the second off the
 * table rather than off a figure written down beside it.
 */

const EVERYWHERE: readonly Exposure[] = ['outdoor', 'greenhouse', 'indoor'];

/**
 * How many questions a place is really asked, read off the table itself.
 *
 * It was a figure of its own until 5 September 2026, exported for setting up's
 * own step 3 kicker to count to; nothing counts to it now, because the flow's
 * counter is the step rather than the question and the only surface still
 * printing a rank is the one that adds a container, which counts to three.
 */
function askedIn(exposure: Exposure): number {
  return new Set(questionsFor(exposure, 'raised_bed').map((one) => one.question)).size;
}

describe('the whole table, which the Garden tab reopens', () => {
  it('never asks a seventh, wherever the gardener is growing', () => {
    for (const exposure of EVERYWHERE) {
      const asked = new Set(questionsFor(exposure, 'raised_bed').map((one) => one.question));
      expect(asked.size).toBeLessThanOrEqual(6);
      expect(Math.max(...asked)).toBeLessThanOrEqual(6);
    }
  });

  it('asks six outdoors and five under cover, rather than six everywhere', () => {
    expect(askedIn('outdoor')).toBe(6);
    expect(askedIn('greenhouse')).toBe(5);
    expect(askedIn('indoor')).toBe(5);
  });

  it('asks the six in order, the light in the middle and the fill last', () => {
    // `scenario-four-questions.html` puts what is in it at the end, after the
    // questions about the light, and `garden-containers.html` draws the same
    // question as the last of the three adding a container asks. The sun leads
    // the three about the light, because it is the gardener's own observation
    // and the other two describe what stands around it. So the one a covered
    // place drops is the fifth rather than the last.
    expect([...new Set(questionsFor('outdoor', 'raised_bed').map((one) => one.question))]).toEqual([
      1, 2, 3, 4, 5, 6,
    ]);
    expect([
      ...new Set(questionsFor('greenhouse', 'raised_bed').map((one) => one.question)),
    ]).toEqual([1, 2, 3, 4, 6]);
  });

  it('asks how much sun it gets, of every place', () => {
    // The captain settled it on 25 August 2026. A windowsill gets a share of
    // the day exactly as a bed does, and `struggleFor` reads the answer
    // whatever the container is.
    for (const exposure of EVERYWHERE) {
      expect(questionsFor(exposure, 'pot').map((one) => one.id)).toContain('sunHours');
    }
  });

  it('offers a real answer to a gardener who has not watched the bed', () => {
    // Every band set in this flow carries one, and it is an answer rather than
    // a skip: `sunHoursFrom` turns it into the figure the plan is built on.
    const sun = questionsFor('outdoor', 'raised_bed').find((one) => one.id === 'sunHours');
    const offered = sun?.answered.kind === 'choice' ? sun.answered.options : [];
    expect(offered.map((option) => option.value)).toEqual([...SUN_HOURS_ANSWERS]);
    expect(offered.at(-1)?.value).toBe('not_sure');
  });

  it('counts what it asks without a gap, however the ordinals fall', () => {
    // A covered place is never asked what is above it, so its five questions
    // carry the ordinals one, two, three, four and six. What a kicker prints is
    // a rank among what is really asked, which is what stops it reading "5 of
    // 4"; the surface that adds a container is the one that still prints one.
    for (const exposure of EVERYWHERE) {
      const questions = questionsFor(exposure, 'raised_bed');
      const printed = [...new Set(questions.map((one) => askedNumber(questions, one.question)))];
      expect(printed).toEqual(
        Array.from({ length: askedIn(exposure) }, (_unused, index) => index + 1),
      );
    }
  });

  it('holds the rank still across every screen of one question', () => {
    // Question one takes two screens and question two takes three in a bed, and
    // all of them count the same number, which is the whole reason the line
    // exists.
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

  it("asks what is already growing in it last, and on question six's own ordinal", () => {
    // `garden-containers.html` draws the last question as two screens: whether
    // the container already holds its fill, then whether anything is growing in
    // it. They are one question, so they carry one ordinal, which is what keeps
    // the counter reading six of six across both rather than promising a
    // seventh.
    for (const exposure of EVERYWHERE) {
      const questions = questionsFor(exposure, 'pot');
      expect(questions.map((one) => one.id).slice(-2)).toStrictEqual([
        'alreadyFilled',
        'alreadyGrowing',
      ]);
      const both = questions.filter(
        (one) => one.id === 'alreadyFilled' || one.id === 'alreadyGrowing',
      );
      expect(new Set(both.map((one) => one.question)).size).toBe(1);
      expect(new Set(both.map((one) => askedNumber(questions, one.question))).size).toBe(1);
    }
  });

  it('asks a pot the same questions as a bed, on fewer screens', () => {
    // A container drops the length and the width, which are two screens of one
    // question rather than two questions, so the count a place is asked holds
    // still across every container it can hold.
    for (const exposure of EVERYWHERE) {
      const pot = questionsFor(exposure, 'pot');
      expect(new Set(pot.map((one) => one.question)).size).toBe(askedIn(exposure));
      expect(pot.length).toBeLessThan(questionsFor(exposure, 'raised_bed').length);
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

describe('what setting up asks, which is the container and nothing else', () => {
  /**
   * The captain's own third question of 5 September 2026: "what the containers
   * you have". So setting up asks what the container is, how many there are and
   * how big one is, and every other question the table holds is reached from
   * the bed's own settings instead.
   */
  it('asks the container, how many, and how big, and stops there', () => {
    expect(onboardingQuestionsFor('outdoor', 'raised_bed').map((one) => one.id)).toEqual([
      'containerKind',
      'count',
      'lengthBandId',
      'widthBandId',
      'depthBandId',
    ]);
  });

  it('asks a container for its depth alone, as the whole table does', () => {
    expect(onboardingQuestionsFor('outdoor', 'pot').map((one) => one.id)).toEqual([
      'containerKind',
      'count',
      'depthBandId',
    ]);
  });

  it('asks nothing about the light or the fill, wherever the gardener grows', () => {
    // The sun is a step of the flow in its own right and the other four are the
    // Garden tab's. A gardener setting up meets none of them here.
    for (const exposure of EVERYWHERE) {
      const asked = onboardingQuestionsFor(exposure, 'pot').map((one) => one.id);
      for (const dropped of ['sunHours', 'beside', 'above', 'alreadyFilled', 'alreadyGrowing']) {
        expect(asked).not.toContain(dropped);
      }
    }
  });

  it('is a narrowing of the one table rather than a second one', () => {
    // Two tables would let the two surfaces word one question differently, so
    // every screen setting up shows is the screen the Garden tab shows, down to
    // the words on it. The table is rebuilt on each call, so this is asked by
    // value rather than by identity.
    for (const exposure of EVERYWHERE) {
      const whole = questionsFor(exposure, 'raised_bed');
      for (const one of onboardingQuestionsFor(exposure, 'raised_bed')) {
        expect(one).toStrictEqual(whole.find((other) => other.id === one.id));
      }
    }
  });
});

describe('what can be drawn before the container is known', () => {
  it('offers the two screens that depend on nothing', () => {
    const opening = questionsFor('outdoor', null);
    expect(opening.map((one) => one.id)).toEqual(['containerKind', 'count']);
    expect(onboardingQuestionsFor('outdoor', null).map((one) => one.id)).toEqual(
      opening.map((one) => one.id),
    );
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
