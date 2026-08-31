import { describe, expect, it } from 'vitest';

import { SEEDED_CLIMATE, curatedCrop, gardenSpaceOf } from './garden.test-helper';
import { sowingClosedOn } from './sowing-closed';

/**
 * A plant the calendar has shut the door on, measured on real curated records.
 *
 * The two plants named here are the two the silence was measured on, in the
 * committed fixtures they were measured in. `data/fixtures/minneapolis-melon-bed.yaml`
 * holds the cantaloupe, whose sowing window is three days wide and whose year
 * ends on 5 May; `data/fixtures/minneapolis-nine-crop-bed.yaml` holds the kale,
 * which can never be sown outdoors in Minneapolis at all and whose one window
 * under cover shuts on 17 February.
 *
 * Nothing here is hand-built except the bed. The crop records are the curated
 * ones and the cell is the seeded season's own derived Minneapolis cell, so a
 * change to either one moves these dates and this test says so.
 */

/** The bed both plants stand in: deep enough for a melon, which is 61 cm. */
const DEEP_BED = { depthCm: 61, id: 'deep-bed' } as const;

/** The last day the product would have sown the cantaloupe in that cell. */
const MELON_SHUT_ON = '2027-05-05';

/** The last day it would have sown the kale, which is under cover. */
const KALE_SHUT_ON = '2027-02-17';

/** A day inside the melon's own window, which is the day before it shuts. */
const INSIDE_THE_MELON_WINDOW = '2027-05-04';

/** A day well past it, and the day the Garden tab was measured saying otherwise. */
const HALLOWEEN = '2027-10-31';

/**
 * The day these plants were chosen, which is before every window named here.
 *
 * A gardener who chooses a crop **after** its last window has shut is insisting,
 * and from 25 August 2026 the engine honours that by offering the sowing from
 * the day they chose it. So this judgement has to stay silent about that plant,
 * and every plant here that is meant to lose a window has to have been chosen
 * while one was still open. The kale's is the earliest, in February.
 */
const CHOSEN_IN_JANUARY = '2027-01-05';

/** One planned planting of a crop, in a bed of the given exposure. */
function plantingOf(
  slug: string,
  overrides: {
    readonly status?: 'planned' | 'active';
    readonly source?: 'seed' | 'seedling';
    readonly exposure?: 'outdoor' | 'indoor';
    readonly chosenOn?: string;
  } = {},
) {
  const space = gardenSpaceOf({
    containers: [DEEP_BED],
    exposure: overrides.exposure ?? 'outdoor',
    id: 'bed',
    plantings: [
      {
        container: DEEP_BED.id,
        crop: slug,
        id: `planting-${slug}`,
        chosenOn: overrides.chosenOn ?? CHOSEN_IN_JANUARY,
        source: overrides.source ?? 'seed',
        status: overrides.status ?? 'planned',
      },
    ],
  });
  const planting = space.plantings[0];
  if (planting === undefined) throw new Error('The fixture built no planting.');
  return { planting, space };
}

/** What the judgement answers for one crop on one day. */
function closedOn(
  slug: string,
  today: string,
  overrides: Parameters<typeof plantingOf>[1] = {},
): string | null {
  const { planting, space } = plantingOf(slug, overrides);
  return sowingClosedOn(planting, curatedCrop(slug), SEEDED_CLIMATE, space.exposure, today);
}

describe('a chosen plant whose every way of starting has run out', () => {
  it('is not shut while its own window is still open', () => {
    expect(closedOn('cantaloupe', INSIDE_THE_MELON_WINDOW)).toBeNull();
  });

  it('names the day the melon’s last window shut, and keeps naming it', () => {
    // The window is open on the day it closes, so the answer turns over on the
    // morning after rather than on the date itself.
    expect(closedOn('cantaloupe', MELON_SHUT_ON)).toBeNull();
    expect(closedOn('cantaloupe', '2027-05-06')).toBe(MELON_SHUT_ON);
    expect(closedOn('cantaloupe', HALLOWEEN)).toBe(MELON_SHUT_ON);
  });

  it('names the day the kale’s window under cover shut, which is in February', () => {
    // Kale is never sown outdoors in this cell, so the whole of its year is the
    // tray, and a bed in March is already too late for it.
    expect(closedOn('kale', '2027-03-01')).toBe(KALE_SHUT_ON);
    expect(closedOn('kale', HALLOWEEN)).toBe(KALE_SHUT_ON);
  });

  it('says nothing about a crop the year has not run past', () => {
    // Radish sows again counted back from the frost, so on midsummer it still
    // has a window ahead of it in the same bed the melon has none in.
    expect(closedOn('radish', '2027-06-20')).toBeNull();
  });

  it('says nothing about a plant that is already in the ground', () => {
    expect(closedOn('cantaloupe', HALLOWEEN, { status: 'active' })).toBeNull();
  });

  it('says nothing about a gardener who bought the plants', () => {
    // Both sowing rules take a planting only where its source is seed, so a
    // sowing window is not a fact about a bought courgette at all.
    expect(closedOn('cantaloupe', HALLOWEEN, { source: 'seedling' })).toBeNull();
  });

  it('says nothing about a plant the gardener chose after the door had shut', () => {
    // `Grow it anyway` is a real control, so that plant is offered its sowing
    // from the day it was chosen. A chip reading `Past its sowing window` would
    // stand on the Garden tab arguing with the card on the Tasks screen.
    expect(closedOn('cantaloupe', HALLOWEEN, { chosenOn: '2027-10-30' })).toBeNull();
  });

  it('says nothing about a crop the catalogue has no record for', () => {
    const { planting, space } = plantingOf('cantaloupe');
    expect(
      sowingClosedOn(planting, undefined, SEEDED_CLIMATE, space.exposure, HALLOWEEN),
    ).toBeNull();
  });
});
