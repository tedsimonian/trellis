import type { GardenSpace } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { shadeLevelFrom } from '../onboarding/answers';
import { questionsFor } from '../onboarding/questions';

import { gardenSpaceOf } from './garden.test-helper';
import { sunAnswer, sunQuestionsFor, sunScreen } from './sun';

/**
 * The one fact on the settings screen that moves, and the two screens it is
 * corrected on.
 *
 * The card's rule is that the screen behind the row asks no new question, so
 * what is worth holding is that every word on it comes out of the four
 * questions rather than being written again here.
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

describe('sunQuestionsFor', () => {
  it('asks a bed in the open both of them, in the order the four questions ask them', () => {
    expect(sunQuestionsFor(outdoors())).toStrictEqual(['beside', 'above']);
  });

  it('asks a house under glass only what is beside it', () => {
    // The four questions already drop question four under cover, because a
    // greenhouse is by definition covered.
    expect(sunQuestionsFor(underGlass())).toStrictEqual(['beside']);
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

  it('offers the same answers setting up offers, rather than a second list', () => {
    const space = outdoors();
    const screen = sunScreen(space, 'above');
    const asked = questionsFor(space.exposure, space.containers[0]?.kind ?? 'raised_bed').find(
      (question) => question.id === 'above',
    );
    const options = asked?.answered.kind === 'choice' ? asked.answered.options : [];

    expect(screen?.options).toStrictEqual(options);
  });

  it('states the reason the screen exists under the answers', () => {
    expect(sunScreen(outdoors(), 'beside')?.note.length).toBeGreaterThan(0);
  });

  it('draws no screen at all for the question a house does not ask', () => {
    // Null rather than an empty screen, so a route that reaches question four
    // on a greenhouse states the absence rather than drawing a question with
    // nothing under it.
    expect(sunScreen(underGlass(), 'above')).toBeNull();
  });

  it('marks nothing, because neither answer can be read back off what is stored', () => {
    // `garden_spaces.shade_level` is the heavier of the two answers: `open` and
    // `not_sure` both store `none`, and a stored `partial` could have come from
    // either screen. Marking a representative answer would be the product
    // telling the gardener what they said.
    const screen = sunScreen(outdoors(), 'beside');

    expect(screen).not.toBeNull();
    expect(Object.keys(screen ?? {})).not.toContain('standing');
  });
});

describe('sunAnswer', () => {
  it('keeps the hours the bed was planned against and moves only the word', () => {
    // Six hours is assumed on every route setting up takes, so what the
    // gardener corrects is the two facts the figure is worked out from.
    const space = outdoors();

    expect(sunAnswer(space, 'two_or_more', 'tree')).toStrictEqual({
      hours: space.sun_hours_estimate,
      shade: shadeLevelFrom('two_or_more', 'tree'),
    });
  });

  it('reads a house with nothing over it as covered rather than as unanswered', () => {
    expect(sunAnswer(underGlass(), 'open', null).shade).toBe(shadeLevelFrom('open', null));
  });
});
