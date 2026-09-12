import {
  addDays,
  formatIsoDate,
  parseIsoDate,
  type Container,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { generateCandidates, type GenerationResult } from './generate.js';
import { validateCandidates } from './validate.js';
import { contextAt, forecastFrom, planting } from './fixtures.test-helper.js';

/**
 * One planting reaches one sowing rule, and never both.
 *
 * The garden tab review of 4 September 2026 found that a day could carry two
 * sowing notes for one planting saying different things about where it was
 * sown. `ruleSowDirect` and `ruleSowIndoor` were gated on the status, the
 * source, the crop's published propagation methods and the place, and neither
 * read `plantings.raised_under_cover`. Sixteen of the thirty-five curated
 * records publish both ways of starting, so one planting of any of them reached
 * both rules, and `RULES` runs the direct sowing first: which of the two a
 * gardener read was rule order, and rule order is not a source of truth.
 *
 * Measured on this fixture bed before the fix, over every day of 2027: a basil
 * held both rules on the same morning from 1 January to 21 March, and both
 * released a card for a sunflower on 19 April. The second of those survived to
 * the validator, which folds a duplicate on the work group and gives the two
 * sowings different ones, so nothing downstream would have separated them
 * either.
 *
 * **The answer is the gardener's and it is stored on the planting.** This file
 * holds the three states of that column against one crop that publishes both
 * ways, which is the whole of the claim: said one way, said the other, and not
 * said at all.
 */

/** A crop whose record publishes both ways of starting, which is where the two rules met. */
const EITHER_WAY = 'basil';

/** A crop whose record publishes nothing but a direct sowing. */
const WHERE_IT_GROWS_ONLY = 'radish';

/** A crop whose record publishes nothing but a sowing under cover. */
const UNDER_COVER_ONLY = 'kale';

/**
 * A day both rules held the basil on before the fix, so the notes are the claim.
 *
 * Its window under cover opens on 22 March here and its outdoor window on
 * 3 May, so on this morning each rule is waiting on a different day and each
 * writes the day it is waiting on.
 */
const BOTH_ARE_WAITING = '2027-01-15';

/** A day the sowing under cover is open on, so the card is the claim rather than the note. */
const THE_TRAY_IS_OPEN = '2027-03-25';

/** How many days of forecast a pass reads, which is what `forecastFrom` is given. */
const FORECAST_DAYS = 7;

/** The week of forecast a pass on this day reads, so no rule reads a stale row. */
function weekFrom(first: string): readonly string[] {
  const start = parseIsoDate(first);
  return Array.from({ length: FORECAST_DAYS }, (_unused, index) =>
    formatIsoDate(addDays(start, index)),
  );
}

/** A bed deep enough for anything, so nothing here turns on the container. */
const BED: Container = {
  id: 'bed',
  kind: 'raised_bed',
  label: 'test bed',
  depth_cm: 60,
  volume_l: 680,
  quantity: 1,
};

/** One chosen seed, with the answer the gardener gave about where it is started. */
function chosen(slug: string, raisedUnderCover: boolean | undefined): Planting {
  return planting({
    id: 'p1',
    crop_slug: slug,
    status: 'planned',
    source: 'seed',
    ...(raisedUnderCover === undefined ? {} : { raised_under_cover: raisedUnderCover }),
  });
}

/**
 * A whole pass over one chosen seed in one outdoor bed.
 *
 * @param slug - The crop.
 * @param raisedUnderCover - The gardener's answer, or undefined where they gave none.
 * @param on - The day the pass runs.
 * @returns What the generator built and what it held back.
 */
async function passOver(
  slug: string,
  raisedUnderCover: boolean | undefined,
  on: string,
): Promise<GenerationResult> {
  const outdoor = await contextAt(on, []);
  const space: GardenSpace = {
    ...outdoor.space,
    containers: [BED],
    plantings: [chosen(slug, raisedUnderCover)],
  };
  return generateCandidates(
    await contextAt(on, [], { space, forecast: forecastFrom(weekFrom(on)) }),
  );
}

/**
 * The two families this file is about.
 *
 * Named rather than matched on the `sow.` prefix, because `sow.succession` is a
 * third sowing family and is a chain anchored on the day the gardener last sowed
 * rather than a way of starting a planting; it is not what the two rules here
 * are deciding between.
 */
const THE_TWO_SOWINGS: readonly string[] = ['sow.direct', 'sow.indoor'];

/** Which of the two the pass held a note about, in the order the wire holds them. */
function sowingNotes(result: GenerationResult): readonly string[] {
  return result.held
    .filter((note) => THE_TWO_SOWINGS.includes(note.family))
    .map((note) => `${note.family}:${note.note?.kind ?? 'no note'}`);
}

/** Which of the two the pass built a card for. */
function sowingCards(result: GenerationResult): readonly string[] {
  return result.candidates
    .map((candidate) => candidate.family)
    .filter((family) => THE_TWO_SOWINGS.includes(family));
}

describe('a crop that states both ways of starting', () => {
  it('is held once, for the sowing the gardener said they were taking', async () => {
    // The gardener said the bed, so the outdoor window is the one they are
    // waiting on and the tray has nothing to say about their plant.
    const notes = sowingNotes(await passOver(EITHER_WAY, false, BOTH_ARE_WAITING));

    expect(notes).toStrictEqual(['sow.direct:sowing_opens']);
  });

  it('is held once the other way for the gardener who said the tray', async () => {
    const notes = sowingNotes(await passOver(EITHER_WAY, true, BOTH_ARE_WAITING));

    expect(notes).toStrictEqual(['sow.indoor:sowing_opens']);
  });

  it('is held about neither where nobody has answered', async () => {
    // The state the whole change is about. Both rules could speak here and only
    // the gardener knows which is theirs, so the pass says nothing rather than
    // saying two things. Before the fix this was two notes carrying two
    // different days for one plant.
    const notes = sowingNotes(await passOver(EITHER_WAY, undefined, BOTH_ARE_WAITING));

    expect(notes).toStrictEqual([]);
  });

  it('gets one card and never two on a day a sowing is really open', async () => {
    // The same three answers against a released card rather than a held note,
    // because a note a gardener never sees and a card on their screen are two
    // different costs of the same fault.
    expect(sowingCards(await passOver(EITHER_WAY, true, THE_TRAY_IS_OPEN))).toStrictEqual([
      'sow.indoor',
    ]);
    expect(sowingCards(await passOver(EITHER_WAY, false, THE_TRAY_IS_OPEN))).toStrictEqual([]);
    expect(sowingCards(await passOver(EITHER_WAY, undefined, THE_TRAY_IS_OPEN))).toStrictEqual([]);
  });

  it('reaches the gardener as one job, because the validator would not have split them', async () => {
    // The duplicate check folds on the work group and the two sowings carry
    // different ones, so a day that built both would have released both. The
    // claim is made against the validated set for that reason rather than
    // against the generator alone.
    const context = await contextAt(THE_TRAY_IS_OPEN, [], {
      space: {
        ...(await contextAt(THE_TRAY_IS_OPEN, [])).space,
        containers: [BED],
        plantings: [chosen(EITHER_WAY, true)],
      },
      forecast: forecastFrom(weekFrom(THE_TRAY_IS_OPEN)),
    });
    const { candidates } = generateCandidates(context);
    const { validated } = validateCandidates(context, candidates);

    expect(
      validated.map((card) => card.family).filter((family) => family.startsWith('sow.')),
    ).toStrictEqual(['sow.indoor']);
  });
});

describe('a crop whose record leaves one way of starting', () => {
  it('is sown without an answer, because nobody was ever asked for one', async () => {
    // `plannableRouteCount` is what decides whether the product puts the
    // question at all, and it never puts it where one route can be planned. So
    // a radish carrying no answer is a question that was settled before anybody
    // could have been asked, and refusing to plan it would leave a chosen crop
    // with no sowing at all.
    const inTheBed = sowingCards(await passOver(WHERE_IT_GROWS_ONLY, undefined, '2027-04-15'));
    const inTheTray = sowingCards(await passOver(UNDER_COVER_ONLY, undefined, '2027-02-10'));

    expect(inTheBed).toStrictEqual(['sow.direct']);
    expect(inTheTray).toStrictEqual(['sow.indoor']);
  });

  it('says nothing where the gardener named the way the record does not state', async () => {
    // Unreachable through the product, which only ever offers a route it could
    // plan, and answered with silence rather than with the other route: a
    // gardener who said they would raise it under cover is not asking to be told
    // to sow it in the bed.
    const notes = sowingNotes(await passOver(WHERE_IT_GROWS_ONLY, true, '2027-04-15'));

    expect([
      ...notes,
      ...sowingCards(await passOver(WHERE_IT_GROWS_ONLY, true, '2027-04-15')),
    ]).toStrictEqual([]);
  });
});
