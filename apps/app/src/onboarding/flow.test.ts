import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { NO_ANSWERS, type OnboardingAnswers } from './answers';
import { backFrom, FIRST, nextAfter, type Cursor } from './flow';
import { questionsFor } from './questions';
import { ONBOARDING_ROUTES } from './steps';

/**
 * The line the gardener walks, and the way back along it.
 *
 * Every test here holds the answers still and asks where the flow goes, because
 * the branches are functions of the answers and of nothing else. What that buys
 * is the property at the bottom of the file: back is the exact inverse of next,
 * on every branch, which is the only way "back always works" can be checked
 * rather than asserted.
 */

/** A gardener who has said they will grow outdoors, in two raised beds. */
const OUTDOOR_BED: OnboardingAnswers = {
  ...NO_ANSWERS,
  exposure: 'outdoor',
  containerKind: 'raised_bed',
};

/** The same gardener, under glass. */
const GREENHOUSE_BED: OnboardingAnswers = { ...OUTDOOR_BED, exposure: 'greenhouse' };

/** A gardener who typed their town rather than letting the phone answer. */
const TYPED_TOWN: OnboardingAnswers = {
  ...OUTDOOR_BED,
  place: {
    location: {
      latitude: 44.98,
      longitude: -93.27,
      label: 'Minneapolis',
      country: 'US',
      timezone: 'America/Chicago',
      source: 'manual',
    },
    // No branch reads the climate, so the seeded cell stands in for it rather
    // than a hand-written one that would have to be kept true.
    climate: loadSeason().climate,
  },
};

/** Walks the whole flow forward and returns every screen it passed through. */
function walk(answers: OnboardingAnswers): Cursor[] {
  const seen: Cursor[] = [FIRST];
  let at: Cursor | null = FIRST;
  // The route list is the flow's whole vocabulary, so twice its length is a
  // ceiling no honest walk can reach and a loop would blow straight past.
  const CEILING = ONBOARDING_ROUTES.length * 2;
  while (at !== null && seen.length <= CEILING) {
    at = nextAfter(at, answers);
    if (at !== null) seen.push(at);
  }
  return seen;
}

describe('the line, forward', () => {
  it('ends, rather than running on', () => {
    const walked = walk(OUTDOOR_BED);
    expect(nextAfter(walked.at(-1) ?? FIRST, OUTDOOR_BED)).toBeNull();
  });

  it('walks the seven steps in order and stops on the shortlist', () => {
    expect(walk(OUTDOOR_BED).map((at) => at.route)).toEqual([
      'Live',
      'Found',
      'Grow',
      'Question',
      'Question',
      'Question',
      'Question',
      'Question',
      'Question',
      'Question',
      'ReadBack',
      'Facing',
      'Purpose',
      'Time',
      'Shortlist',
    ]);
  });

  it('asks step 3 exactly as many times as there are questions to ask', () => {
    const asked = walk(OUTDOOR_BED).filter((at) => at.route === 'Question');
    expect(asked).toHaveLength(questionsFor('outdoor', 'raised_bed').length);
    expect(asked.map((at) => at.question)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('asks a container fewer than a bed, because it has no length or width', () => {
    const pot = walk({ ...OUTDOOR_BED, containerKind: 'pot' }).filter(
      (at) => at.route === 'Question',
    );
    expect(pot).toHaveLength(5);
  });

  it('takes the greenhouse detour at step 2, and only there', () => {
    expect(walk(GREENHOUSE_BED).map((at) => at.route)).toContain('Greenhouse');
    expect(walk(OUTDOOR_BED).map((at) => at.route)).not.toContain('Greenhouse');
    expect(nextAfter({ route: 'Greenhouse', question: 0 }, GREENHOUSE_BED)).toEqual({
      route: 'Question',
      question: 0,
    });
  });

  it('never walks to the plant list, because it is an escape route and not a step', () => {
    expect(walk(OUTDOOR_BED).map((at) => at.route)).not.toContain('Plants');
  });

  it('lands on the same screen whether the place was found or typed', () => {
    expect(nextAfter(FIRST, NO_ANSWERS)).toEqual({ route: 'Found', question: 0 });
    expect(nextAfter({ route: 'Town', question: 0 }, TYPED_TOWN)).toEqual({
      route: 'Found',
      question: 0,
    });
  });
});

describe('the way back', () => {
  it('has nowhere to go from the first screen', () => {
    expect(backFrom(FIRST, NO_ANSWERS)).toBeNull();
  });

  it('goes back to the town a gardener typed, not to the button they declined', () => {
    expect(backFrom({ route: 'Found', question: 0 }, TYPED_TOWN)).toEqual({
      route: 'Town',
      question: 0,
    });
  });

  it('goes back to the button when the phone was the one that answered', () => {
    expect(backFrom({ route: 'Found', question: 0 }, NO_ANSWERS)).toEqual(FIRST);
  });

  it('leaves the town screen for the button that offered the alternative', () => {
    expect(backFrom({ route: 'Town', question: 0 }, TYPED_TOWN)).toEqual(FIRST);
  });

  it('goes back through the greenhouse rather than round it', () => {
    expect(backFrom({ route: 'Question', question: 0 }, GREENHOUSE_BED)).toEqual({
      route: 'Greenhouse',
      question: 0,
    });
    expect(backFrom({ route: 'Question', question: 0 }, OUTDOOR_BED)).toEqual({
      route: 'Grow',
      question: 0,
    });
  });

  it('goes back from the read-back to the last question that was asked', () => {
    const last = questionsFor('outdoor', 'raised_bed').length - 1;
    expect(backFrom({ route: 'ReadBack', question: 0 }, OUTDOOR_BED)).toEqual({
      route: 'Question',
      question: last,
    });
  });

  it('is the exact inverse of forward, on every branch', () => {
    const branches: readonly OnboardingAnswers[] = [
      OUTDOOR_BED,
      GREENHOUSE_BED,
      { ...OUTDOOR_BED, containerKind: 'pot' },
    ];
    for (const answers of branches) {
      const walked = walk(answers);
      for (const [step, here] of walked.entries()) {
        if (step === 0) continue;
        expect(backFrom(here, answers)).toEqual(walked[step - 1]);
      }
    }
  });
});
