import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';
import { NO_ANSWERS, type OnboardingAnswers } from './answers';
import { backFrom, firstCursor, nextAfter, type Cursor } from './flow';
import { onboardingQuestionsFor } from './questions';
import { ONBOARDING_ROUTES, type FlowKind } from './steps';

/**
 * The line the gardener walks, and the way back along it.
 *
 * Every test here holds the answers still and asks where the flow goes, because
 * the branches are functions of the answers and of nothing else. What that buys
 * is the property at the bottom of the file: back is the exact inverse of next,
 * on every branch of both flows, which is the only way "back always works" can
 * be checked rather than asserted.
 */

/** Setting up a first garden, which is where the flow began. */
const FIRST_GARDEN: FlowKind = 'first-garden';

/** Adding one more space to a garden that already exists. */
const ANOTHER_SPACE: FlowKind = 'another-space';

/**
 * The screen setting up opens on, which asks where the gardener lives.
 *
 * It was the second screen from 24 August 2026, behind a preface stating which
 * three answers stay as the gardener sets them. The captain's playtest of
 * 5 September 2026 took that preface out, so the head of the flow and the
 * question about where the gardener lives are one screen again, and this is
 * read off `firstCursor` rather than written out so the two cannot part.
 */
const LIVE: Cursor = firstCursor(FIRST_GARDEN);

/** Where a gardener ends up, whichever of the two ways they got there. */
const MINNEAPOLIS = {
  latitude: 44.98,
  longitude: -93.27,
  label: 'Minneapolis',
  country: 'US',
  timezone: 'America/Chicago',
} as const;

/**
 * The place the phone's own fix answered with.
 *
 * No branch reads the climate, so the seeded cell stands in for it rather than a
 * hand-written one that would have to be kept true.
 */
const FOUND_PLACE = {
  location: { ...MINNEAPOLIS, source: 'gps' },
  climate: loadSeason().climate,
} as const;

/**
 * A gardener who has said they will grow outdoors, in two raised beds.
 *
 * They hold a place, because every screen after step one is reached by giving
 * one: the two ways through step one both end in an answer, and a gardener who
 * gives neither never leaves it. See the refusal branch below.
 */
const OUTDOOR_BED: OnboardingAnswers = {
  ...NO_ANSWERS,
  place: FOUND_PLACE,
  exposure: 'outdoor',
  containerKind: 'raised_bed',
};

/** The same gardener, under glass. */
const GREENHOUSE_BED: OnboardingAnswers = { ...OUTDOOR_BED, exposure: 'greenhouse' };

/**
 * The same gardener, with two crops the product could start more than one way.
 *
 * The flow reads how many of those there are and nothing else about them, so
 * these are written out rather than narrowed from the catalogue: what is under
 * test here is the repeat, and `route.test.ts` is where the judgement behind it
 * is tied to the curated records.
 */
const TWO_ROUTES_TO_SETTLE: OnboardingAnswers = {
  ...OUTDOOR_BED,
  routes: [
    { slug: 'basil', route: 'under_cover', asked: true },
    { slug: 'cabbage', route: 'where_it_grows', asked: true },
  ],
};

/** A gardener every one of whose picks the product can only start one way. */
const NOTHING_TO_SETTLE: OnboardingAnswers = {
  ...OUTDOOR_BED,
  routes: [{ slug: 'radish', route: 'where_it_grows', asked: false }],
};

/** A gardener who typed their town rather than letting the phone answer. */
const TYPED_TOWN: OnboardingAnswers = {
  ...OUTDOOR_BED,
  place: { ...FOUND_PLACE, location: { ...MINNEAPOLIS, source: 'manual' } },
};

/** How many screens the container step has for a bed, which is the longest branch. */
const BED_QUESTIONS = onboardingQuestionsFor('outdoor', 'raised_bed').length;

/** Walks a whole flow forward and returns every screen it passed through. */
function walk(answers: OnboardingAnswers, kind: FlowKind = FIRST_GARDEN): Cursor[] {
  const start = firstCursor(kind);
  const seen: Cursor[] = [start];
  let at: Cursor | null = start;
  // The route list is the flow's whole vocabulary, so twice its length is a
  // ceiling no honest walk can reach and a loop would blow straight past.
  const CEILING = ONBOARDING_ROUTES.length * 2;
  while (at !== null && seen.length <= CEILING) {
    at = nextAfter(at, answers, kind);
    if (at !== null) seen.push(at);
  }
  return seen;
}

describe('the line, forward', () => {
  it('ends, rather than running on', () => {
    const walked = walk(OUTDOOR_BED);
    expect(nextAfter(walked.at(-1) ?? LIVE, OUTDOOR_BED, FIRST_GARDEN)).toBeNull();
  });

  it('walks the six steps in the order the captain asked for, and stops on the shortlist', () => {
    // Where the gardener is, where they will grow, what they will grow in, how
    // much time a week, how much sun, and then the plants. That is the whole of
    // the instruction of 5 September 2026, and this is the walk that holds it.
    expect(walk(OUTDOOR_BED).map((at) => at.route)).toEqual([
      'Live',
      'Found',
      'Grow',
      'Question',
      'Question',
      'Question',
      'Question',
      'Question',
      'Time',
      'Sun',
      'Plants',
      'Shortlist',
    ]);
  });

  it('asks step 3 exactly as many times as there are questions to ask', () => {
    const asked = walk(OUTDOOR_BED).filter((at) => at.route === 'Question');
    expect(asked).toHaveLength(BED_QUESTIONS);
    expect(asked.map((at) => at.question)).toEqual([0, 1, 2, 3, 4]);
  });

  it('asks two fewer for a container than for a bed, which has a length and a width', () => {
    const pot = walk({ ...OUTDOOR_BED, containerKind: 'pot' }).filter(
      (at) => at.route === 'Question',
    );
    expect(pot).toHaveLength(BED_QUESTIONS - 2);
  });

  it('takes the greenhouse detour at step 2, and only there', () => {
    expect(walk(GREENHOUSE_BED).map((at) => at.route)).toContain('Greenhouse');
    expect(walk(OUTDOOR_BED).map((at) => at.route)).not.toContain('Greenhouse');
    expect(nextAfter({ route: 'Greenhouse', question: 0 }, GREENHOUSE_BED, FIRST_GARDEN)).toEqual({
      route: 'Question',
      question: 0,
    });
  });

  it('walks the whole catalogue before the shortlist, which is what the captain asked for', () => {
    // "You need a step before recommending plants and allowing the user to
    // select the plants they want." The plant list was an escape route opened
    // from the shortlist until 5 September 2026, so the recommendation came
    // first and everything else was behind it.
    const walked = walk(OUTDOOR_BED).map((at) => at.route);
    expect(walked.indexOf('Plants')).toBe(walked.indexOf('Shortlist') - 1);
  });

  it('lands on the same screen whether the place was found or typed', () => {
    expect(nextAfter(LIVE, OUTDOOR_BED, FIRST_GARDEN)).toEqual({ route: 'Found', question: 0 });
    expect(nextAfter({ route: 'Town', question: 0 }, TYPED_TOWN, FIRST_GARDEN)).toEqual({
      route: 'Found',
      question: 0,
    });
  });

  it('sends a gardener with no place to the town, not to a screen that has nothing to say', () => {
    // The whole typed route was unreachable until 2026-08-13, because both ways
    // out of step one led to the screen that states what was found. A gardener
    // who refused the permission walked from there to the end of the flow with
    // no place at all, past two screens that could draw nothing without one.
    expect(nextAfter(LIVE, NO_ANSWERS, FIRST_GARDEN)).toEqual({ route: 'Town', question: 0 });
  });

  it('holds still on the town until a place has been found', () => {
    expect(nextAfter({ route: 'Town', question: 0 }, NO_ANSWERS, FIRST_GARDEN)).toEqual({
      route: 'Town',
      question: 0,
    });
  });
});

describe('the way back', () => {
  it('has nowhere to go from the first screen', () => {
    expect(backFrom(LIVE, NO_ANSWERS, FIRST_GARDEN)).toBeNull();
  });

  it('goes back to the town a gardener typed, not to the button they declined', () => {
    expect(backFrom({ route: 'Found', question: 0 }, TYPED_TOWN, FIRST_GARDEN)).toEqual({
      route: 'Town',
      question: 0,
    });
  });

  it('goes back to the button when the phone was the one that answered', () => {
    expect(backFrom({ route: 'Found', question: 0 }, OUTDOOR_BED, FIRST_GARDEN)).toEqual(LIVE);
  });

  it('leaves the town screen for the button that offered the alternative', () => {
    expect(backFrom({ route: 'Town', question: 0 }, TYPED_TOWN, FIRST_GARDEN)).toEqual(LIVE);
  });

  it('goes back through the greenhouse rather than round it', () => {
    expect(backFrom({ route: 'Question', question: 0 }, GREENHOUSE_BED, FIRST_GARDEN)).toEqual({
      route: 'Greenhouse',
      question: 0,
    });
    expect(backFrom({ route: 'Question', question: 0 }, OUTDOOR_BED, FIRST_GARDEN)).toEqual({
      route: 'Grow',
      question: 0,
    });
  });

  it('goes back from the week to the last question the container step asked', () => {
    expect(backFrom({ route: 'Time', question: 0 }, OUTDOOR_BED, FIRST_GARDEN)).toEqual({
      route: 'Question',
      question: BED_QUESTIONS - 1,
    });
  });

  it('is the exact inverse of forward, on every branch of both flows', () => {
    const branches: readonly OnboardingAnswers[] = [
      OUTDOOR_BED,
      GREENHOUSE_BED,
      { ...OUTDOOR_BED, containerKind: 'pot' },
      TWO_ROUTES_TO_SETTLE,
      NOTHING_TO_SETTLE,
    ];
    for (const kind of [FIRST_GARDEN, ANOTHER_SPACE]) {
      for (const answers of branches) {
        const walked = walk(answers, kind);
        for (const [step, here] of walked.entries()) {
          if (step === 0) continue;
          expect(backFrom(here, answers, kind)).toEqual(walked[step - 1]);
        }
      }
    }
  });
});

describe('adding a space, which is four of the same steps and a name', () => {
  it('never asks where the gardener lives or how much time they have', () => {
    const routes = walk(OUTDOOR_BED, ANOTHER_SPACE).map((at) => at.route);
    expect(routes).not.toContain('Live');
    expect(routes).not.toContain('Town');
    expect(routes).not.toContain('Found');
    expect(routes).not.toContain('Time');
  });

  it('walks the four in the same order setting up walks them, and ends on the name', () => {
    const routes = walk(OUTDOOR_BED, ANOTHER_SPACE).map((at) => at.route);
    expect([...new Set(routes)]).toEqual([
      'Grow',
      'Question',
      'Sun',
      'Plants',
      'Shortlist',
      'Name',
    ]);
    expect(routes.at(-1)).toBe('Name');
  });

  it('takes the same greenhouse detour, because a greenhouse cannot be inherited', () => {
    expect(walk(GREENHOUSE_BED, ANOTHER_SPACE).map((at) => at.route)).toContain('Greenhouse');
  });

  it('has nowhere to step back to from its first question, which is the way out', () => {
    expect(backFrom(firstCursor(ANOTHER_SPACE), OUTDOOR_BED, ANOTHER_SPACE)).toBeNull();
  });

  it('goes back from the name to the shortlist, skipping the step that was never asked', () => {
    expect(backFrom({ route: 'Name', question: 0 }, OUTDOOR_BED, ANOTHER_SPACE)).toEqual({
      route: 'Shortlist',
      question: 0,
    });
    // The same screen under setting up has no name after it at all.
    expect(nextAfter({ route: 'Shortlist', question: 0 }, OUTDOOR_BED, FIRST_GARDEN)).toBeNull();
  });

  it('steps from the sun straight to the plants, with no week question between', () => {
    expect(nextAfter({ route: 'Sun', question: 0 }, OUTDOOR_BED, ANOTHER_SPACE)).toEqual({
      route: 'Plants',
      question: 0,
    });
  });
});

describe('how each crop is started, which repeats once per crop that has a say', () => {
  it('asks it after the shortlist, once per crop the product could plan two ways', () => {
    const walked = walk(TWO_ROUTES_TO_SETTLE).map((at) => at.route);
    expect(walked.filter((route) => route === 'Route')).toHaveLength(2);
    expect(walked.indexOf('Route')).toBe(walked.indexOf('Shortlist') + 1);
  });

  it('counts the questions from nought, as every repeated screen does', () => {
    expect(
      walk(TWO_ROUTES_TO_SETTLE)
        .filter((at) => at.route === 'Route')
        .map((at) => at.question),
    ).toEqual([0, 1]);
  });

  it('skips it whole where every pick has one route, which is a bed of radishes', () => {
    expect(walk(NOTHING_TO_SETTLE).map((at) => at.route)).not.toContain('Route');
    expect(
      nextAfter({ route: 'Shortlist', question: 0 }, NOTHING_TO_SETTLE, FIRST_GARDEN),
    ).toBeNull();
  });

  it('steps back off the first of them to the shortlist that made the picks', () => {
    expect(backFrom({ route: 'Route', question: 0 }, TWO_ROUTES_TO_SETTLE, FIRST_GARDEN)).toEqual({
      route: 'Shortlist',
      question: 0,
    });
  });

  it('steps back onto the last of them rather than the first, from the screen after', () => {
    expect(backFrom({ route: 'Name', question: 0 }, TWO_ROUTES_TO_SETTLE, ANOTHER_SPACE)).toEqual({
      route: 'Route',
      question: 1,
    });
  });

  it('leaves the count of steps alone, because it sits inside the last step', () => {
    // The whole reason it is not a step of its own: a screen added to the line
    // renumbers the kicker on every screen of the flow, and the number a
    // gardener was promised at step one would change with what they ticked.
    expect(walk(TWO_ROUTES_TO_SETTLE, ANOTHER_SPACE).at(-1)?.route).toBe('Name');
  });
});
