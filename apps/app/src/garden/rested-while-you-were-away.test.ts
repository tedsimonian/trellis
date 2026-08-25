import { isResting, wasRestedWhileAway, withResting, type GardenSpace } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import type { Away } from '../day/away';
import { withRestedWhileAway } from '../day/season';
import { SEEDED_SEASON } from '../generated/seeded-season';

import { comingBackQuestion, comingBackScreen, restingAfterComingBack } from './coming-back';
import { editsOwed, knownAfter, NOTHING_PUBLISHED, type PublishedAnswers } from './edits';
import { gardenSpaceOf } from './garden.test-helper';
import { absenceRestsTheGarden, bedsRestedWhileAway } from './rest-while-away';
import { restingBand } from './resting';

/**
 * The product putting a garden down over a long absence, and asking about it on
 * the morning back.
 *
 * The captain's decision of 25 August 2026, in two halves that are one thing:
 * "the AI or the system itself can pause the garden space until the user comes
 * back, and then you will need follow up questions after an unpause".
 *
 * Every claim here is a pure function of a garden, an absence and an answer.
 * Nothing reads a clock, nothing writes anything, and nothing touches a plant,
 * which is the one limit the whole feature is built around.
 */

/** The morning back, on every case that does not move it. */
const TODAY = '2028-04-20';

/** The day the product rested the beds, which is that same morning. */
const RESTED_ON = TODAY;

/** The day the gardener rested a bed themselves, well before the absence. */
const RESTED_BY_HAND_ON = '2027-06-01';

/** The bed the questions are asked about. */
function backBeds(): GardenSpace {
  return gardenSpaceOf({ id: 'space-back', name: 'Back beds', containers: [{ id: 'c-1' }] });
}

/** A second bed beside it, so a garden can hold one of each kind of rest. */
function porchPots(): GardenSpace {
  return gardenSpaceOf({
    id: 'space-porch',
    name: 'Porch pots',
    containers: [{ id: 'c-2', kind: 'pot' }],
  });
}

/** An absence of the length that rests a garden. */
function aWholeSeason(): Away {
  return { kind: 'season_turned', place: { kind: 'garden' }, since: '2027-08-01' };
}

/** An absence that is long enough to be spoken about and not long enough to rest anything. */
function aFortnight(): Away {
  return { kind: 'nothing_ended', place: { kind: 'garden' }, days: 14 };
}

/** The same, with a plant that died in it, which is still not a whole season. */
function aFortnightAndAPlantGone(): Away {
  return {
    kind: 'something_ended',
    place: { kind: 'garden' },
    days: 14,
    ending: { crop: 'basil', on: '2027-10-06' },
  };
}

describe('the absence that rests a garden', () => {
  it('rests nothing where the gardener has not been away at all', () => {
    expect(absenceRestsTheGarden(null)).toBe(false);
    expect(bedsRestedWhileAway(null, [backBeds()])).toStrictEqual([]);
  });

  it('rests nothing over an absence the day merely counts in days', () => {
    // Four weeks of silence is where the product *asks*, which is
    // `offer-to-rest.ts`. Acting without asking has to sit past that, and a
    // fortnight is not even the asking threshold.
    expect(absenceRestsTheGarden(aFortnight())).toBe(false);
    expect(absenceRestsTheGarden(aFortnightAndAPlantGone())).toBe(false);
  });

  it('rests every bed the gardener was still tending once the season has turned', () => {
    const beds = bedsRestedWhileAway(aWholeSeason(), [backBeds(), porchPots()]);

    expect(beds.map((bed) => bed.id)).toStrictEqual(['space-back', 'space-porch']);
  });

  it('leaves a bed the gardener had already rested alone', () => {
    const rested = withResting(porchPots(), RESTED_BY_HAND_ON);
    const beds = bedsRestedWhileAway(aWholeSeason(), [backBeds(), rested]);

    // Their own answer stands, and the day on it is theirs. Rewriting it would
    // be the product taking credit for a decision somebody else made.
    expect(beds.map((bed) => bed.id)).toStrictEqual(['space-back']);
  });

  it('reaches a garden of one bed, which the offer deliberately does not', () => {
    // `SMALLEST_GARDEN_THE_OFFER_REACHES` is about a gardener who has stopped
    // using the product rather than stopped tending one bed, and it is a reason
    // not to interrupt somebody. This is not an interruption: it is the product
    // refusing to plan a year-old season, and a garden of one bed needs that
    // exactly as much as a garden of six.
    expect(bedsRestedWhileAway(aWholeSeason(), [backBeds()])).toHaveLength(1);
  });
});

describe('the season the product put down', () => {
  const SEEDED_SPACE_ID = SEEDED_SEASON.spaces[0]?.id ?? '';

  it('marks the bed with the day and with whose rest it is', () => {
    const rested = withRestedWhileAway(SEEDED_SEASON, [SEEDED_SPACE_ID], RESTED_ON);
    const [bed] = rested.spaces;

    expect(bed?.resting_since).toBe(RESTED_ON);
    expect(bed?.rested_while_away_on).toBe(RESTED_ON);
  });

  it('hands the same season back where the bed is already resting', () => {
    const rested = withRestedWhileAway(SEEDED_SEASON, [SEEDED_SPACE_ID], RESTED_ON);

    // The identity is the invariant, not the value: the store rebuilds the whole
    // plan whenever the season moves, so a second run on the same morning would
    // rebuild it again. See `use-rest-while-away.ts`.
    expect(withRestedWhileAway(rested, [SEEDED_SPACE_ID], '2028-04-21')).toBe(rested);
  });

  it('hands the same season back where no bed was named at all', () => {
    expect(withRestedWhileAway(SEEDED_SEASON, [], RESTED_ON)).toBe(SEEDED_SEASON);
  });

  it('leaves the plants exactly where they were', () => {
    const rested = withRestedWhileAway(SEEDED_SEASON, [SEEDED_SPACE_ID], RESTED_ON);

    expect(rested.spaces[0]?.plantings).toStrictEqual(SEEDED_SEASON.spaces[0]?.plantings);
  });
});

describe('which rest a bed is at', () => {
  it('says the product rested it where the product did', () => {
    const bed = withRestedWhileAway(
      { ...SEEDED_SEASON, spaces: [backBeds()] },
      ['space-back'],
      RESTED_ON,
    ).spaces[0];
    const band = restingBand(bed!);

    // The captain's own condition: a rest the product chose is not the same as a
    // rest the gardener chose, and the gardener has to be able to tell.
    expect(band?.line).toContain('while you were away');
  });

  it('says nothing about the product where the gardener rested it', () => {
    const band = restingBand(withResting(backBeds(), RESTED_BY_HAND_ON));

    expect(band?.line).toContain('Resting since');
    expect(band?.line).not.toContain('while you were away');
  });

  it('offers the same one control either way', () => {
    const byHand = restingBand(withResting(backBeds(), RESTED_BY_HAND_ON));
    const byTheProduct = restingBand(
      withRestedWhileAway({ ...SEEDED_SEASON, spaces: [backBeds()] }, ['space-back'], RESTED_ON)
        .spaces[0]!,
    );

    // Starting a bed again is the same act whoever put it down.
    expect(byTheProduct?.control).toBe(byHand?.control);
  });
});

describe('what the account is told about a rest', () => {
  /** The bed as the product rested it, which is what the morning back leaves. */
  function restedByTheProduct(): GardenSpace {
    return withRestedWhileAway(
      { ...SEEDED_SEASON, spaces: [backBeds()] },
      ['space-back'],
      RESTED_ON,
    ).spaces[0]!;
  }

  it('sends the product rested it through its own call', () => {
    expect(editsOwed([restedByTheProduct()], NOTHING_PUBLISHED)).toStrictEqual([
      { kind: 'restedWhileAway', spaceId: 'space-back', on: RESTED_ON },
    ]);
  });

  it('sends the gardener rested it through theirs', () => {
    expect(
      editsOwed([withResting(backBeds(), RESTED_BY_HAND_ON)], NOTHING_PUBLISHED),
    ).toStrictEqual([{ kind: 'resting', spaceId: 'space-back', since: RESTED_BY_HAND_ON }]);
  });

  it('sends nothing at all about a bed nobody has rested', () => {
    // An account that has been told nothing holds this bed as being tended,
    // because that is what every flow that writes a bed writes. Reading the
    // absent entry as the account holding nothing instead put one send behind
    // every bed in every garden, on every launch, saying only that a bed nobody
    // had touched was not resting.
    expect(editsOwed([backBeds()], NOTHING_PUBLISHED)).toStrictEqual([]);
  });

  /** The account, once the product's own rest has landed on it. */
  function accountHoldsTheProductsRest(bed: GardenSpace): PublishedAnswers {
    return knownAfter([bed], NOTHING_PUBLISHED, [
      { kind: 'restedWhileAway', spaceId: 'space-back', on: RESTED_ON },
    ]);
  }

  it('owes nothing once the account holds what the bed says', () => {
    const bed = restedByTheProduct();

    expect(editsOwed([bed], accountHoldsTheProductsRest(bed))).toStrictEqual([]);
  });

  it('owes the gardener their own call once they leave it resting', () => {
    const bed = restedByTheProduct();
    const known = accountHoldsTheProductsRest(bed);
    const answered = withResting(bed, RESTED_ON);

    // Nothing about the day moved and the answer still has to travel, because
    // `set_space_resting` is what clears the product's own mark on the account.
    // Comparing the day alone would leave that mark standing for good, and the
    // gardener would be asked the same question on their next handset.
    expect(editsOwed([answered], known)).toStrictEqual([
      { kind: 'resting', spaceId: 'space-back', since: RESTED_ON },
    ]);
  });
});

describe('the question on the morning back', () => {
  /** The bed as the product rested it. */
  function restedByTheProduct(space: GardenSpace): GardenSpace {
    return withRestedWhileAway({ ...SEEDED_SEASON, spaces: [space] }, [space.id], RESTED_ON)
      .spaces[0]!;
  }

  it('asks about nothing where the product rested nothing', () => {
    expect(
      comingBackQuestion([backBeds(), withResting(porchPots(), RESTED_BY_HAND_ON)]),
    ).toBeNull();
  });

  it('asks about the bed the product rested, by the name the gardener calls it', () => {
    const garden = [withResting(porchPots(), RESTED_BY_HAND_ON), restedByTheProduct(backBeds())];

    expect(comingBackQuestion(garden)).toStrictEqual({
      spaceId: 'space-back',
      spaceName: 'Back beds',
      since: RESTED_ON,
    });
  });

  it('asks about one bed at a time, in the order the beds were added', () => {
    const garden = [restedByTheProduct(backBeds()), restedByTheProduct(porchPots())];

    expect(comingBackQuestion(garden)?.spaceId).toBe('space-back');
  });

  it('marks neither answer, because the gardener has not answered anything', () => {
    const question = comingBackQuestion([restedByTheProduct(backBeds())]);
    const screen = comingBackScreen(question!);

    expect(screen.standing).toBeNull();
    expect(screen.choices.map((choice) => choice.answer)).toStrictEqual(['tend', 'rest']);
  });

  it('names the bed in the question it opens with', () => {
    const question = comingBackQuestion([restedByTheProduct(backBeds())]);
    const screen = comingBackScreen(question!);

    expect(screen.question).toContain('Back beds');
    expect(screen.reason).not.toBeNull();
  });
});

describe('answering it', () => {
  /** The question, over one bed the product rested. */
  function asked(): { readonly bed: GardenSpace; readonly since: string } {
    const bed = withRestedWhileAway(
      { ...SEEDED_SEASON, spaces: [backBeds()] },
      ['space-back'],
      RESTED_ON,
    ).spaces[0]!;
    return { bed, since: RESTED_ON };
  }

  it('hands the bed back to the plan where the gardener picks it up', () => {
    const { bed, since } = asked();
    const picked = withResting(
      bed,
      restingAfterComingBack({ spaceId: bed.id, spaceName: bed.name, since }, 'tend'),
    );

    expect(isResting(picked)).toBe(false);
    expect(wasRestedWhileAway(picked)).toBe(false);
  });

  it('keeps the day the product wrote where they leave it resting', () => {
    const { bed, since } = asked();
    const left = withResting(
      bed,
      restingAfterComingBack({ spaceId: bed.id, spaceName: bed.name, since }, 'rest'),
    );

    // The rest becomes the gardener's own: the day stands, because that is when
    // the bed really stopped being planned for, and the mark goes, because the
    // product has now been answered and stops asking.
    expect(left.resting_since).toBe(RESTED_ON);
    expect(wasRestedWhileAway(left)).toBe(false);
  });

  it('ends the question whichever way it is answered', () => {
    const { bed, since } = asked();
    const question = { spaceId: bed.id, spaceName: bed.name, since };

    for (const answer of ['tend', 'rest'] as const) {
      const after = withResting(bed, restingAfterComingBack(question, answer));
      expect(comingBackQuestion([after])).toBeNull();
    }
  });

  it('asks again where nothing was answered', () => {
    const { bed } = asked();

    // Leaving the screen writes nothing at all, so the bed is still resting, the
    // mark is still on it, and the band comes back tomorrow. The product does
    // not decide a second time.
    expect(comingBackQuestion([bed])).not.toBeNull();
  });

  it('moves no plant either way', () => {
    const { bed, since } = asked();
    const question = { spaceId: bed.id, spaceName: bed.name, since };

    // The captain's own limit: nothing may guess a plant forward, and nothing
    // may end one, on the strength of time having passed. The plantings come
    // back as the same array both ways.
    for (const answer of ['tend', 'rest'] as const) {
      const after = withResting(bed, restingAfterComingBack(question, answer));
      expect(after.plantings).toBe(bed.plantings);
    }
  });
});
