import { isResting } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { gardenSpaceOf } from './garden.test-helper';
import {
  restingBand,
  restingRowValue,
  restingScreen,
  restOfferScreen,
  spaceAfterRestAnswer,
} from './resting';

/**
 * A bed at rest, and the screen that asks about one.
 *
 * The point of the assertions below is the difference between the two screens.
 * They ask about the same thing, and only one of them was opened by the product,
 * so only one of them has to account for itself and only one of them leaves both
 * answers unmarked.
 */
describe('a bed at rest', () => {
  /** The bed under test, resting from a day or not. */
  function bed(since?: string) {
    const space = gardenSpaceOf({ id: 'space-1', name: 'Back beds', containers: [{ id: 'c' }] });
    return since === undefined ? space : { ...space, resting_since: since };
  }

  it('answers the row named Resting rather than naming the state on it', () => {
    // The row is named `Resting` and the answer beside it is yes or no, which is
    // the shape every other row on that screen takes since 6 September 2026. It
    // read `Being tended` and `Resting` as labels until then, so the row's own
    // name moved with the bed.
    expect(restingRowValue(bed())).toBe('No');
    expect(restingRowValue(bed('2027-05-02'))).toBe('Yes');
  });

  it('draws no band on a bed that is being tended', () => {
    expect(restingBand(bed())).toBeNull();
  });

  it('names the day on the band, and the one control that ends it', () => {
    expect(restingBand(bed('2027-05-02'))).toEqual({
      line: 'Resting since 2 May. Nothing here is on your list.',
      control: 'Start planning for this bed again',
    });
  });

  it('asks about the agent own behaviour, and marks the answer that stands', () => {
    const screen = restingScreen(bed());
    expect(screen.question).toBe('Am I planning for this bed?');
    expect(screen.standing).toBe('tend');
    expect(restingScreen(bed('2027-05-02')).standing).toBe('rest');
  });

  it('takes no confirmation, so the two answers are the whole of the screen', () => {
    const screen = restingScreen(bed());
    expect(screen.choices.map((choice) => choice.label)).toEqual([
      'Yes, keep it on my list',
      'No, let it rest',
    ]);
    expect(screen.promise).toBe(
      'You can start again whenever you like, and I will pick up from wherever the plants have got to.',
    );
  });

  it('says nothing about itself where the gardener asked the question', () => {
    const screen = restingScreen(bed());
    expect(screen.reason).toBeNull();
  });

  it('accounts for itself where the product opened the screen', () => {
    const screen = restOfferScreen({
      spaceId: 'space-1',
      spaceName: 'Back beds',
      jobs: 4,
      since: '2027-05-04',
    });
    expect(screen.question).toBe('Shall I rest the Back beds?');
    expect(screen.body).toBe(
      'I have handed you four jobs for it since 4 May and none of them has been answered.',
    );
  });

  it('refuses to say which of the two readings it is, on the offer', () => {
    const screen = restOfferScreen({
      spaceId: 'space-1',
      spaceName: 'Back beds',
      jobs: 1,
      since: '2027-05-04',
    });
    expect(screen.reason).toBe(
      'That is what a bed being rested on purpose looks like, and it is what a bed that slipped your mind looks like. Only you know which.',
    );
    expect(screen.body).toBe(
      'I have handed you one job for it since 4 May and none of it has been answered.',
    );
  });

  it('marks neither answer on the offer, because nobody has answered yet', () => {
    const screen = restOfferScreen({
      spaceId: 'space-1',
      spaceName: 'Back beds',
      jobs: 4,
      since: '2027-05-04',
    });
    expect(screen.standing).toBeNull();
    expect(screen.choices.map((choice) => choice.label)).toEqual([
      'Yes, let it rest',
      'No, I am still tending it',
    ]);
  });

  it('folds an answer onto the bed, both ways', () => {
    const rested = spaceAfterRestAnswer(bed(), 'rest', '2027-05-02');
    expect(isResting(rested)).toBe(true);
    expect(isResting(spaceAfterRestAnswer(rested, 'tend', '2027-06-01'))).toBe(false);
  });

  it('states the settled day rather than the press, so a second send costs nothing', () => {
    const once = spaceAfterRestAnswer(bed(), 'rest', '2027-05-02');
    expect(spaceAfterRestAnswer(once, 'rest', '2027-05-02')).toBe(once);
  });
});
