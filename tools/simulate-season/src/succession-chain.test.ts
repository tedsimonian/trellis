import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { indexCropsBySlug } from '@trellis/crop-schema';
import {
  defaultUnitPreferences,
  forecastSchema,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import { loadGuardedCell, loadSpaceFile, loadValidatedCrops } from '@trellis/garden-loader';
import { SEASON_FIXTURE_DIR } from '@trellis/weather';
import { beforeAll, describe, expect, it } from 'vitest';

import { simulateSeason, type Resolution, type SeasonResult, type SeasonRun } from './simulate.js';

/**
 * A succession chain, sown all the way down a season.
 *
 * `sow.succession` offers the next sowing of a chain that is already running,
 * the gardener answers it Done, and until 20 August 2026 nothing was written:
 * the chain reads `started_on` off the plantings, so with no batch in the garden
 * the anchor never moved. Walked here from 15 April with every card answered,
 * that produced a hundred and thirty-eight cards, one planting, and a card on
 * 22 August telling a gardener who had sown eleven batches that the last one
 * went in a hundred and twenty-nine days ago.
 *
 * Every claim below is made over the committed 245 day recording with the real
 * scheduler and a scripted gardener in it, because a rule tested on its own
 * proves only that it agrees with the test author.
 *
 * **One crop in one bed**, which is the committed succession fixture: a gardener
 * who sowed radish once and has chosen nothing to follow it. It is the garden
 * the family exists for, and it is the only shape where the card that was
 * answered and the batch that appeared are provably the same event.
 */

/** The season recording and the committed garden the chain runs in. */
const RECORDING = '44.98_-93.26_2027-03-01.json';
const BED = 'fixtures/minneapolis-succession-bed.yaml';

/**
 * The day the walk starts, which is the day the fixture's own chain falls due.
 *
 * The radish went in on 5 April and the record puts at most ten days between
 * sowings, so 15 April is the first morning the next one is offered.
 */
const FIRST_DAY = '2027-04-15';

/** A day in the middle of the run, for asking what the bed is carrying by then. */
const MIDSUMMER = '2027-06-01';

/** A few days after the first card, while the batch it sowed is still growing. */
const JUST_AFTER_THE_FIRST_CARD = '2027-04-20';

let base: Omit<SeasonRun, 'behaviour' | 'seed' | 'spaces'>;
let bed: GardenSpace;

beforeAll(async () => {
  bed = await loadSpaceFile(BED);
  const records = await loadValidatedCrops();
  const { cell } = await loadGuardedCell(bed, FIRST_DAY);
  const recording = forecastSchema.parse(
    JSON.parse(await readFile(path.join(SEASON_FIXTURE_DIR, RECORDING), 'utf8')),
  );

  base = {
    crops: indexCropsBySlug(records),
    climate: cell,
    recording,
    units: defaultUnitPreferences(bed.location.country),
    timeBudget: null,
  };
});

/** The whole season in the committed bed, with the gardener answering everything. */
function walk(to?: string): SeasonResult {
  return simulateSeason({
    ...base,
    spaces: [bed],
    behaviour: 'diligent',
    seed: 'trellis',
    from: FIRST_DAY,
    ...(to === undefined ? {} : { to }),
  });
}

/** Every succession card the run released, in the order it released them. */
function successionCards(result: SeasonResult): readonly Resolution[] {
  return result.resolutions.filter((entry) => entry.family === 'sow.succession');
}

/** Every plant the run left in the bed, oldest sowing first. */
function batches(result: SeasonResult): readonly Planting[] {
  return [...result.spaces.flatMap((space) => space.plantings)].sort((left, right) =>
    (left.started_on ?? '').localeCompare(right.started_on ?? ''),
  );
}

/**
 * The figure one card states, read back off the card the gardener was handed.
 *
 * Read out of the rendered sentence rather than out of the slot, because what is
 * under test is what the gardener reads. The template writes "The last one went
 * in {n} days ago".
 */
function daysSinceStated(entry: Resolution): number {
  return Number(/went in (\d+) days? ago/.exec(entry.task.card_body)?.[1] ?? '-1');
}

/** How many whole days apart two calendar dates are. */
function daysBetween(from: string, to: string): number {
  const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
  return Math.round((Date.parse(to) - Date.parse(from)) / MILLISECONDS_PER_DAY);
}

/** The batch that was in the ground before this card was drawn. */
function batchBefore(result: SeasonResult, released: string): Planting | undefined {
  return batches(result)
    .filter((one) => (one.started_on ?? '') < released)
    .at(-1);
}

describe('the first batch of a chain', () => {
  it('goes into the bed the day the gardener answers the card', () => {
    const result = walk();
    const first = successionCards(result)[0];
    const grown = batches(result);

    expect(first?.releasedOn).toBe(FIRST_DAY);
    expect(first?.outcome).toBe('completed');
    expect(grown[1]?.started_on).toBe(first?.on);
  });

  it('carries the row it follows, in the container the card named', () => {
    // Read a few days after it went in, while it is still growing: walked to the
    // end of the season this batch has been picked like every other.
    const grown = batches(walk(JUST_AFTER_THE_FIRST_CARD));
    const first = grown[0];
    const second = grown[1];

    expect(second?.crop_slug).toBe(first?.crop_slug);
    expect(second?.quantity).toBe(first?.quantity);
    expect(second?.container_id).toBe(first?.container_id);
    expect(second?.status).toBe('active');
  });
});

describe('a later batch in the chain', () => {
  it('is one planting per card answered, and no card settles nothing', () => {
    // The fault itself, measured. Before the batch was written this walk
    // released a hundred and thirty-eight cards and left one planting.
    const result = walk();
    const cards = successionCards(result);

    expect(cards.length).toBeGreaterThan(1);
    expect(batches(result)).toHaveLength(cards.length + 1);
  });

  it('moves the anchor, so every card counts from the batch before it', () => {
    // The sentence on the card. It used to climb all summer, because the anchor
    // never moved off the first sowing.
    const result = walk();

    for (const card of successionCards(result)) {
      const before = batchBefore(result, card.releasedOn);
      expect([card.releasedOn, daysSinceStated(card)]).toStrictEqual([
        card.releasedOn,
        daysBetween(before?.started_on ?? '', card.releasedOn),
      ]);
    }
  });

  it('never states a figure a whole season wide', () => {
    // A hundred and twenty-nine days was the reading on 22 August. The chain's
    // own interval is what an honest figure is bounded by, plus whatever the
    // volume cap held the card back by.
    const result = walk();
    const stated = successionCards(result).map(daysSinceStated);

    expect(stated.every((days) => days > 0)).toBe(true);
    expect(Math.max(...stated)).toBeLessThan(daysBetween(FIRST_DAY, '2027-08-25'));
  });

  it('leaves the bed carrying batches at different sizes by midsummer', () => {
    // What the template's own success criterion promises: "the bed is carrying
    // two batches at different sizes rather than one that all arrives at once".
    const standing = batches(walk(MIDSUMMER));
    const stages = new Set(standing.map((one) => one.current_stage_key));

    expect(standing.length).toBeGreaterThan(1);
    expect(stages.size).toBeGreaterThan(1);
  });
});

describe('a chain whose window has closed', () => {
  it('stops, and the last batch is the last card', () => {
    const result = walk();
    const cards = successionCards(result);
    const last = cards.at(-1);
    const grown = batches(result);

    expect(last).toBeDefined();
    expect(grown.at(-1)?.started_on).toBe(last?.on);
    expect((result.days.at(-1) ?? '') > (last?.releasedOn ?? '')).toBe(true);
  });

  it('sows nothing that could not reach picking before the frost', () => {
    // The chain is bounded by the earlier of the crop's own sowing window and
    // the last sowing that still matures, so a batch is never put in for
    // nothing. Every batch this run sowed reaches `harvest`.
    const grown = batches(walk());

    expect(grown.map((one) => one.current_stage_key)).toStrictEqual(
      grown.map(() => 'harvest' as const),
    );
  });
});
