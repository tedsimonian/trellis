import { describe, expect, it } from 'vitest';

import { nowhereToPutAnyLine, nowhereToPutHeading, nowhereToPutSomeLine } from '../garden/copy';
import {
  ADDING_THIS_SPACE,
  ADD_THIS_SPACE,
  COULD_NOT_ADD_THIS_SPACE,
  COULD_NOT_FINISH,
  COULD_NOT_PLANT_THAT,
  COULD_NOT_PLANT_YOUR_GARDEN,
  PLANTING_IT,
  PLANTING_YOUR_GARDEN,
  PLANT_NONE_OF_THESE,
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
 * @param cannotPlace - The ticked crops the bed has nowhere to put.
 * @returns The state.
 */
function standing(
  kind: EndingKind,
  picks: readonly string[],
  phase: Phase,
  cannotPlace: readonly string[] = [],
): EndingState {
  return { kind, picks: picks.length, phase, cannotPlace };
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
      hue: 'late',
      standing: false,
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
      hue: 'late',
      standing: false,
    });
  });
});

/**
 * A bed that cannot hold what the gardener ticked.
 *
 * The escape route behind the shortlist draws every crop in the catalogue and
 * offers to grow each one anyway, so this flow really can be handed a tick no
 * container in the bed suits. Until 11 September 2026 such a tick was dropped
 * where it was made with nothing said, and where it was the only one the screen
 * said `Nothing has been lost. Try again when you have signal.` over a press
 * that had never touched the network.
 */
describe('a tick this bed has nowhere to put', () => {
  it('plants the rest and says which one is being left out', () => {
    const ending = endingControl(
      standing('a-plant-here', ['radish', 'lettuce', 'cantaloupe'], ASKING, ['cantaloupe']),
    );

    expect(ending.label).toBe(plantLabel(2));
    expect(ending.disabled).toBe(false);
    expect(ending.problem).toEqual({
      heading: nowhereToPutHeading(1),
      sentence: nowhereToPutSomeLine(['cantaloupe']),
      hue: 'rest',
      standing: true,
    });
  });

  it('is drawn in the resting rule, because nothing has gone wrong', () => {
    const ending = endingControl(
      standing('a-plant-here', ['radish', 'cantaloupe'], ASKING, ['cantaloupe']),
    );

    expect(ending.problem?.hue).toBe('rest');
  });

  it('stands, because nothing on the screen would ever say it again', () => {
    const ending = endingControl(
      standing('a-plant-here', ['radish', 'cantaloupe'], ASKING, ['cantaloupe']),
    );

    // Derived from the ticks rather than held anywhere, so a card that took
    // itself away would leave a count shorter than the gardener's own ticks
    // explained by nothing, for as long as those ticks stand.
    expect(ending.problem?.standing).toBe(true);
  });

  it('asks for a different tick, and is shut, where the bed can hold none of them', () => {
    const ending = endingControl(
      standing('a-plant-here', ['cantaloupe', 'watermelon'], ASKING, ['cantaloupe', 'watermelon']),
    );

    // `PLANT_NOTHING_YET` asks for a tick, which is untrue of a gardener who
    // has made two.
    expect(ending.label).toBe(PLANT_NONE_OF_THESE);
    expect(ending.disabled).toBe(true);
    expect(ending.problem).toEqual({
      heading: nowhereToPutHeading(2),
      sentence: nowhereToPutAnyLine(['cantaloupe', 'watermelon']),
      hue: 'rest',
      standing: true,
    });
  });

  it('says nothing at all where every tick has somewhere to go', () => {
    expect(endingControl(standing('a-plant-here', ['radish'], ASKING)).problem).toBeNull();
  });

  it('lets the press outrank the bed, because it is newer and carries the retry', () => {
    const failed: Phase = { kind: 'failed', message: COULD_NOT_FINISH };
    const ending = endingControl(
      standing('a-plant-here', ['radish', 'cantaloupe'], failed, ['cantaloupe']),
    );

    expect(ending.problem?.heading).toBe(COULD_NOT_PLANT_THAT);
    expect(ending.problem?.hue).toBe('late');
    // And it is the one of the two that goes away, because the control under it
    // is the retry and the gardener's next act settles it either way.
    expect(ending.problem?.standing).toBe(false);
  });

  it('draws nothing over a control that is mid-act', () => {
    const ending = endingControl(
      standing('a-plant-here', ['radish', 'cantaloupe'], { kind: 'working' }, ['cantaloupe']),
    );

    expect(ending.working).toBe(true);
    expect(ending.label).toBe(PLANTING_IT);
  });
});
