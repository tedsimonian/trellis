import type { GardenSpace } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { shadeLevelFrom, sunHoursFrom } from '../onboarding/answers';
import { questionsFor, type ChoiceOption } from '../onboarding/questions';

import { THINGS_GROW_AND_FENCES_GO_UP } from './copy';
import { gardenSpaceOf } from './garden.test-helper';
import {
  sunAnswer,
  sunQuestionAfter,
  sunQuestionsFor,
  sunRunAfter,
  sunScreen,
  type SunRun,
  type SunScreen,
} from './sun';

/**
 * The one fact on the settings screen that moves, and the screens it is
 * corrected on.
 *
 * The card's rule is that the screen behind the row asks no new question, so
 * what is worth holding is that every word on it comes out of the six questions
 * rather than being written again here.
 */

/** A bed in the open sky. */
function outdoors(): GardenSpace {
  return gardenSpaceOf({ id: 'space-1', containers: [{ id: 'space-1-bed' }] });
}

/** The same garden under glass. */
function underGlass(): GardenSpace {
  return gardenSpaceOf({
    id: 'glass',
    exposure: 'greenhouse',
    containers: [{ id: 'glass-bed' }],
  });
}

/** What a screen offers, which is always a list on this run. */
function answersOf(screen: SunScreen | null): readonly ChoiceOption[] {
  return screen?.answered.kind === 'list' ? screen.answered.options : [];
}

/** Which of those answers is marked, if any. */
function standingOn(screen: SunScreen | null): string | null {
  return screen?.answered.kind === 'list' ? screen.answered.standing : 'said';
}

describe('sunQuestionsFor', () => {
  it('asks a bed in the open all three, in the order the six questions ask them', () => {
    // The hours lead, because that is the figure the row itself states and the
    // one the gardener came here to change.
    expect(sunQuestionsFor(outdoors())).toStrictEqual(['sunHours', 'beside', 'above']);
  });

  it('asks a house under glass everything but what is above it', () => {
    // The six questions already drop question five under cover, because a
    // greenhouse is by definition covered.
    expect(sunQuestionsFor(underGlass())).toStrictEqual(['sunHours', 'beside']);
  });
});

describe('sunScreen', () => {
  it('asks each question in the words setting up asks it in', () => {
    const space = outdoors();
    const screen = sunScreen(space, 'beside');
    const asked = questionsFor(space.exposure, space.containers[0]?.kind ?? 'raised_bed').find(
      (question) => question.id === 'beside',
    );

    expect(screen?.title).toBe(asked?.title);
    expect(screen?.body).toBe(asked?.body);
  });

  it('asks how much sun in the words setting up asks it in', () => {
    const space = outdoors();
    const screen = sunScreen(space, 'sunHours');
    const asked = questionsFor(space.exposure, space.containers[0]?.kind ?? 'raised_bed').find(
      (question) => question.id === 'sunHours',
    );
    const options = asked?.answered.kind === 'choice' ? asked.answered.options : [];

    expect(screen?.title).toBe(asked?.title);
    expect(answersOf(screen)).toStrictEqual(options);
  });

  it('offers the same answers setting up offers, rather than a second list', () => {
    const space = outdoors();
    const screen = sunScreen(space, 'above');
    const asked = questionsFor(space.exposure, space.containers[0]?.kind ?? 'raised_bed').find(
      (question) => question.id === 'above',
    );
    const options = asked?.answered.kind === 'choice' ? asked.answered.options : [];

    expect(answersOf(screen)).toStrictEqual(options);
  });

  it('states the reason the screen exists under the answers', () => {
    expect(sunScreen(outdoors(), 'beside')?.note).toBe(THINGS_GROW_AND_FENCES_GO_UP);
  });

  it('draws no screen at all for the question a house does not ask', () => {
    // Null rather than an empty screen, so a route that reaches question five
    // on a greenhouse states the absence rather than drawing a question with
    // nothing under it.
    expect(sunScreen(underGlass(), 'above')).toBeNull();
  });

  it('marks the band the stored figure came from', () => {
    // The hours are the one answer of the three that can be read back, because
    // `sun_hours_estimate` is a figure one band was turned into.
    const space = gardenSpaceOf({
      id: 'space-1',
      containers: [{ id: 'space-1-bed' }],
      sunHours: sunHoursFrom('4h_to_6h') ?? null,
    });

    expect(standingOn(sunScreen(space, 'sunHours'))).toBe('4h_to_6h');
  });

  it('marks nothing on the two answers that cannot be read back off what is stored', () => {
    // `garden_spaces.shade_level` is the heavier of them: `open` and `not_sure`
    // both store `none`, and a stored `partial` could have come from either
    // screen. Marking a representative answer would be the product telling the
    // gardener what they said.
    expect(standingOn(sunScreen(outdoors(), 'beside'))).toBeNull();
    expect(standingOn(sunScreen(outdoors(), 'above'))).toBeNull();
  });
});

describe('sunQuestionAfter', () => {
  it('walks a bed in the open through all three and then stops', () => {
    const space = outdoors();

    expect(sunQuestionAfter(space, 'sunHours')).toBe('beside');
    expect(sunQuestionAfter(space, 'beside')).toBe('above');
    expect(sunQuestionAfter(space, 'above')).toBeNull();
  });

  it('ends a house under glass after what is beside it', () => {
    expect(sunQuestionAfter(underGlass(), 'beside')).toBeNull();
  });
});

describe('sunRunAfter', () => {
  it('folds each press onto the answer it belongs to', () => {
    const opened: SunRun = {};
    const said = sunRunAfter(sunRunAfter(opened, 'sunHours', 'over_8h'), 'beside', 'one_side');

    expect(said).toStrictEqual({ hours: 'over_8h', beside: 'one_side' });
  });
});

describe('sunAnswer', () => {
  it('states the hours the gardener answered, not the figure the bed carried', () => {
    // The whole of what changed on 25 August 2026: the hours were the bed's own
    // stored figure and could not be corrected from anywhere.
    const run: SunRun = { hours: 'under_4h', beside: 'two_or_more', above: 'tree' };

    expect(sunAnswer(run)).toStrictEqual({
      hours: sunHoursFrom('under_4h'),
      shade: shadeLevelFrom('two_or_more', 'tree'),
    });
  });

  it('reads a house with nothing over it as covered rather than as unanswered', () => {
    const run: SunRun = { hours: 'not_sure', beside: 'open' };

    expect(sunAnswer(run)?.shade).toBe(shadeLevelFrom('open', null));
  });

  it('writes nothing at all for a run that is missing an answer', () => {
    // Not reachable in the app, and abandoned rather than half written: the two
    // shade answers cannot be read back, so a bed carrying half a correction
    // would say so nowhere.
    expect(sunAnswer({ beside: 'open' })).toBeNull();
    expect(sunAnswer({ hours: 'not_sure' })).toBeNull();
  });
});
