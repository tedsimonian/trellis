import { describe, expect, it } from 'vitest';

import {
  ADDING_THIS_SPACE,
  ADD_THIS_SPACE,
  COULD_NOT_ADD_THIS_SPACE,
  COULD_NOT_FINISH,
  COULD_NOT_PLANT_THAT,
  COULD_NOT_PLANT_YOUR_GARDEN,
  PLANTING_IT,
  PLANTING_YOUR_GARDEN,
  PLANT_NOTHING_YET,
  plantLabel,
} from './copy';
import { endingControl, type EndingKind, type EndingState } from './ending';
import type { Phase } from './use-onboarding';

/**
 * The control that ends a flow, in all three of the states it has.
 *
 * The captain pressed it on a real phone on 14 August 2026 and reported a
 * button that does nothing. It was doing a great deal: deriving a climate cell,
 * fetching a forecast and replaying a whole season, for about eight seconds.
 * Nothing on the screen said so, and when it did not work the flow set a failed
 * phase that no screen read at all.
 *
 * Both cures are the design system's own rules and both are asserted here: a
 * control mid-act draws its working state, and a failure the app has to say is
 * the ruled card above the control that failed.
 */

/**
 * A flow standing at its last question.
 *
 * Built rather than driven, because what is under test is what one state says
 * about one control. `use-onboarding.test.ts` is where the reducer is walked.
 *
 * @param kind - Which of the three acts.
 * @param picks - The slugs the gardener has ticked.
 * @param phase - Where the flow stands.
 * @returns The state.
 */
function standing(kind: EndingKind, picks: readonly string[], phase: Phase): EndingState {
  return { kind, picks: picks.length, phase };
}

/** Nothing has happened yet, which is where every flow starts. */
const ASKING: Phase = { kind: 'asking' };

describe('the control that plants a first garden', () => {
  it('offers the count while it waits to be pressed', () => {
    const ending = endingControl(standing('first-garden', ['radish', 'lettuce'], ASKING));

    expect(ending.label).toBe(plantLabel(2));
    expect(ending.working).toBe(false);
    expect(ending.disabled).toBe(false);
    expect(ending.problem).toBeNull();
  });

  it('asks for a tick, and is shut, while nothing is ticked', () => {
    const ending = endingControl(standing('first-garden', [], ASKING));

    expect(ending.label).toBe(PLANT_NOTHING_YET);
    expect(ending.disabled).toBe(true);
  });

  it('says what it is doing while it runs, and is never shut for it', () => {
    const ending = endingControl(standing('first-garden', ['radish'], { kind: 'working' }));

    expect(ending.label).toBe(PLANTING_YOUR_GARDEN);
    expect(ending.working).toBe(true);
    expect(ending.disabled).toBe(false);
  });

  it('carries the reason when the garden could not be planted', () => {
    const failed: Phase = { kind: 'failed', message: COULD_NOT_FINISH };
    const ending = endingControl(standing('first-garden', ['radish'], failed));

    expect(ending.problem).toEqual({
      heading: COULD_NOT_PLANT_YOUR_GARDEN,
      sentence: COULD_NOT_FINISH,
    });
    // Back at rest, so the same control is the retry the card offers.
    expect(ending.working).toBe(false);
    expect(ending.label).toBe(plantLabel(1));
  });
});

describe('the control that adds one more space', () => {
  it('never asks for a tick, because a space with nothing in it is a real answer', () => {
    const ending = endingControl(standing('another-space', [], ASKING));

    expect(ending.label).toBe(ADD_THIS_SPACE);
    expect(ending.disabled).toBe(false);
  });

  it('says what it is doing while it runs', () => {
    const ending = endingControl(standing('another-space', [], { kind: 'working' }));

    expect(ending.label).toBe(ADDING_THIS_SPACE);
    expect(ending.working).toBe(true);
  });

  it('names its own act when it did not happen', () => {
    const failed: Phase = { kind: 'failed', message: COULD_NOT_FINISH };
    const ending = endingControl(standing('another-space', [], failed));

    expect(ending.problem?.heading).toBe(COULD_NOT_ADD_THIS_SPACE);
  });
});

describe('the control that adds one plant to a space that exists', () => {
  it('offers the count while it waits to be pressed, like a first garden', () => {
    const ending = endingControl(standing('a-plant-here', ['radish'], ASKING));
    expect(ending.label).toBe(plantLabel(1));
    expect(ending.disabled).toBe(false);
  });

  it('is shut with nothing ticked, because the one question is what it acts on', () => {
    const ending = endingControl(standing('a-plant-here', [], ASKING));
    expect(ending.label).toBe(PLANT_NOTHING_YET);
    expect(ending.disabled).toBe(true);
  });

  it('says what it is doing while it plants, and is never shut for it', () => {
    const ending = endingControl(standing('a-plant-here', ['radish'], { kind: 'working' }));
    expect(ending.label).toBe(PLANTING_IT);
    expect(ending.working).toBe(true);
    expect(ending.disabled).toBe(false);
  });

  it('names the act that did not happen, in its own words', () => {
    const failed: Phase = { kind: 'failed', message: COULD_NOT_FINISH };
    const ending = endingControl(standing('a-plant-here', ['radish'], failed));
    expect(ending.problem).toEqual({
      heading: COULD_NOT_PLANT_THAT,
      sentence: COULD_NOT_FINISH,
    });
  });
});
