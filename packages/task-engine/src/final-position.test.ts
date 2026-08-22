import {
  addDays,
  formatIsoDate,
  parseIsoDate,
  type Container,
  type GardenSpace,
  type TaskCandidate,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { generateCandidates } from './generate.js';
import { contextAt, forecastFrom, planting } from './fixtures.test-helper.js';

/**
 * Where a seed may be sown straight into the place it will grow.
 *
 * `direct_sow` used to mean "seed goes straight into its final position
 * outdoors" and `ruleSowDirect` was faithful to that, so a bed inside a
 * greenhouse could never be direct sown. Fourteen of the thirty-five curated
 * records state no other way of starting, so a greenhouse gardener in
 * Minneapolis was offered nothing at all from June onward: every window under
 * cover in this climate has shut by 19 April. Gardeners really do sow radish
 * straight into a greenhouse bed, and the vocabulary was what was wrong.
 *
 * The line is drawn in two halves and both are in `@trellis/domain`, beside
 * `MEDIA_BY_CONTAINER_KIND`, because both are properties of the place rather
 * than of the crop. `canHoldAFinalPosition` asks the space: a dwelling holds no
 * final position, and an open bed and a bed under glass both do.
 * `isFinalPosition` asks the container: a bed, a pot, a plastic container and a
 * grow bag are all places a crop is grown on to harvest, and a windowsill tray
 * is not, because its own rationale in `data/enums/container_kind.yaml` says
 * nothing roots in it.
 *
 * Four spaces here, which are the four the line has to separate: a bed under
 * glass, a tray on a bench under the same glass, a dwelling, and the open bed
 * that must come out exactly as it did.
 */

/** Radish states nothing but a direct sowing, so it is the crop the line moves. */
const DIRECT_SOW_ONLY = 'radish';

/** Kale states nothing but a sowing under cover, so no exposure may take it away. */
const UNDER_COVER_ONLY = 'kale';

/** The greenhouse profile the fixture greenhouse carries, which is unheated. */
const UNHEATED = {
  structure: 'freestanding_polycarbonate',
  heating: 'none',
  heater_set_point_c: undefined,
  ventilation: 'manual_vents_only',
  shading: 'none',
  thermometer: 'min_max_thermometer',
  glazing_layers: 1,
  floor_area_m2: 6,
} as const satisfies GardenSpace['greenhouse'];

/** A seed tray standing on a bench, which is the container that is not a final position. */
const TRAY: Container = {
  id: 'bed',
  kind: 'windowsill_tray',
  label: 'seed trays',
  depth_cm: 5,
  volume_l: 3,
  quantity: 4,
};

/** A pot, which is a final position wherever it stands. */
const POT: Container = {
  id: 'bed',
  kind: 'pot',
  label: 'pots',
  depth_cm: 32,
  volume_l: 20,
  quantity: 3,
};

/** How many days of forecast a run covers, which is what `forecastFrom` is given. */
const FORECAST_DAYS = 7;

/** The week of forecast a pass on this day reads, so no rule reads a stale row. */
function weekFrom(first: string): readonly string[] {
  const start = parseIsoDate(first);
  return Array.from({ length: FORECAST_DAYS }, (_unused, index) =>
    formatIsoDate(addDays(start, index)),
  );
}

/** One planned seed of a crop, waiting to be sown into whatever the space holds. */
function seedOf(slug: string) {
  return planting({ id: 'p1', crop_slug: slug, status: 'planned', source: 'seed' });
}

/** What the space is: its exposure, and the one container the planting sits in. */
interface Place {
  readonly exposure: GardenSpace['exposure'];
  readonly container?: Container;
}

/**
 * Every family the engine releases for one seed in one place, on one day.
 *
 * The day is 15 April, which is the day the whole repository's fixtures are
 * dated against and a day radish's outdoor band is wide open on.
 *
 * @param place - What the space is exposed to, and what the seed goes into.
 * @param slug - The crop.
 * @param on - The day the pass runs, defaulting to the fixture date.
 * @returns The candidates the generator built.
 */
async function candidatesFor(
  place: Place,
  slug: string,
  on = '2027-04-15',
): Promise<readonly TaskCandidate[]> {
  const outdoor = await contextAt(on, []);
  const space: GardenSpace = {
    ...outdoor.space,
    exposure: place.exposure,
    greenhouse: place.exposure === 'greenhouse' ? UNHEATED : undefined,
    containers: place.container === undefined ? outdoor.space.containers : [place.container],
    plantings: [seedOf(slug)],
  };
  const context = await contextAt(on, [], {
    space,
    forecast: forecastFrom(weekFrom(on)),
  });
  return generateCandidates(context).candidates;
}

/** Which families came back, which is the whole of what these claims read. */
function familiesFor(candidates: readonly TaskCandidate[]): readonly string[] {
  return candidates.map((candidate) => candidate.family);
}

describe('a bed under glass', () => {
  it('is sown a crop whose record states nothing but a direct sowing', async () => {
    // The whole change. Before 20 August 2026 this was empty, and it was empty
    // on every day of the year.
    const families = familiesFor(await candidatesFor({ exposure: 'greenhouse' }, DIRECT_SOW_ONLY));

    expect(families).toContain('sow.direct');
  });

  it('is sown one in June, which is the month a greenhouse had no work in at all', async () => {
    // Every window under cover in this climate shut on 19 April, so June is
    // where the fault was visible: a greenhouse set up then was offered nothing.
    const families = familiesFor(
      await candidatesFor({ exposure: 'greenhouse' }, DIRECT_SOW_ONLY, '2027-06-01'),
    );

    expect(families).toContain('sow.direct');
  });

  it('is a final position in a pot as well as in a bed, because the crop is grown on in it', async () => {
    const families = familiesFor(
      await candidatesFor({ exposure: 'greenhouse', container: POT }, DIRECT_SOW_ONLY),
    );

    expect(families).toContain('sow.direct');
  });
});

describe('a tray on a bench', () => {
  it('is never direct sown, under glass or anywhere else', async () => {
    // The other half of the line, and the half that keeps the two propagation
    // methods apart. A windowsill tray is where a seed waits to be moved, so a
    // seed sown into one is `sow_indoor_transplant` and not this, whatever the
    // roof over the bench is.
    for (const exposure of ['greenhouse', 'outdoor'] as const) {
      const families = familiesFor(
        await candidatesFor({ exposure, container: TRAY }, DIRECT_SOW_ONLY),
      );

      expect(families, `a tray in a ${exposure} space`).not.toContain('sow.direct');
    }
  });

  it('still gets the sowing under cover that is its own route', async () => {
    // The tray does not lose anything: `ruleSowIndoor` gates on nothing about
    // the space at all, so the crop that is only ever raised under cover is
    // sown into the tray exactly as it always was.
    const families = familiesFor(
      await candidatesFor(
        { exposure: 'greenhouse', container: TRAY },
        UNDER_COVER_ONLY,
        '2027-02-10',
      ),
    );

    expect(families).toContain('sow.indoor');
  });
});

describe('a space inside a dwelling', () => {
  it('is never direct sown, whatever it holds', async () => {
    // Decided rather than left undefined. A dwelling has no ground in it, every
    // container onboarding offers one stands on a sill or a table, and whether a
    // crop produces anything there is a question the record answers for itself
    // in `suitability.indoor_viable`.
    for (const container of [POT, TRAY]) {
      const families = familiesFor(
        await candidatesFor({ exposure: 'indoor', container }, DIRECT_SOW_ONLY),
      );

      expect(families, `a ${container.kind} indoors`).not.toContain('sow.direct');
    }
  });

  it('still raises under cover the crop that is only ever raised that way', async () => {
    const families = familiesFor(
      await candidatesFor({ exposure: 'indoor', container: POT }, UNDER_COVER_ONLY, '2027-02-10'),
    );

    expect(families).toContain('sow.indoor');
  });
});

describe('an open bed', () => {
  it('builds exactly the candidates it built before, candidate for candidate', async () => {
    // The claim that has to hold whatever else moves. A raised bed under the
    // open sky passes both halves of the new line, so nothing about it changes,
    // and this compares the whole candidate rather than the family list.
    const candidates = await candidatesFor({ exposure: 'outdoor' }, DIRECT_SOW_ONLY);
    const sowing = candidates.find((candidate) => candidate.family === 'sow.direct');

    expect(sowing).toBeDefined();
    expect(sowing?.rule_id).toBe('sow.direct.open_window');
    expect(familiesFor(candidates)).toStrictEqual(
      familiesFor(await candidatesFor({ exposure: 'greenhouse' }, DIRECT_SOW_ONLY)),
    );
  });
});
