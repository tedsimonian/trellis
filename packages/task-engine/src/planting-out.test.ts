import {
  addDays,
  formatIsoDate,
  parseIsoDate,
  type Container,
  type Exposure,
  type GardenSpace,
  type TaskCandidate,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { generateCandidates, type HeldCandidate } from './generate.js';
import { contextAt, forecastFrom, planting } from './fixtures.test-helper.js';

/**
 * Where a plant goes once it has been raised, and what it has to do first.
 *
 * `ruleTransplant` and `ruleHardenOff` both read `exposure === 'outdoor'` until
 * 20 August 2026, so a plant raised under glass was sown, germinated and then
 * stood still: no planting out, no hardening off, and nothing after the sowing
 * for the rest of the season. #203 had just made a bed under glass a place a
 * seed can go into, which is what made the other half visible, and this is that
 * other half.
 *
 * Two questions and they are answered separately, because one is about the
 * place and one is about the roof.
 *
 * **Where the plant goes** is the same line #203 drew for the sowing that starts
 * it, `standsInAFinalPosition`, read off the container the planting already
 * names. Nothing is chosen: the gardener said where the plant was going when
 * they made the planting, and under glass that is the bed or the pot beside the
 * bench. So a greenhouse plants out, a dwelling does not, and a plant whose
 * destination is a windowsill tray does not either, which are #203's own three
 * answers about a final position, unmoved.
 *
 * **Whether it is hardened off first** is the roof, and here the answer is no.
 * Hardening off is acclimatising a soft plant to being outdoors: to full sun, to
 * wind and to the night. A plant moving from a tray on the bench into the bed
 * under the same glass meets none of them, so the run is skipped rather than
 * emitted empty. `transplantHold` reads the same answer, which is the part that
 * would otherwise bite: no day of the run is offered under glass, so
 * `hardening_off_days_done` never leaves zero, and a rule that still demanded
 * the run would hold the plant every morning until the season ended.
 *
 * The frost date does not move. Plan section 6.6 says a greenhouse never
 * suppresses a frost warning and 6.1 forbids guessing an interior offset, so a
 * greenhouse waits for the same day an open bed does, exactly as #203 gave it
 * the cell's own frost-anchored sowing window with no offset.
 */

/** Cherry tomato is raised under cover and set out, so it is the crop the line moves. */
const RAISED_UNDER_COVER = 'cherry-tomato';

/** The greenhouse profile the committed fixture greenhouse carries, which is unheated. */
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

/** The bed the plants are going into, which is a final position wherever it stands. */
const BED: Container = {
  id: 'bed',
  kind: 'raised_bed',
  label: 'the border',
  depth_cm: 40,
  volume_l: 340,
  quantity: 1,
};

/** A seed tray, which is where a plant waits rather than somewhere it is grown on. */
const TRAY: Container = {
  id: 'bed',
  kind: 'windowsill_tray',
  label: 'seed trays',
  depth_cm: 5,
  volume_l: 3,
  quantity: 4,
};

/**
 * Four days a season apart, which is the spread #203 measured over and the
 * spread these claims have to hold over too.
 *
 * The planting-out date for this crop in this cell is 5 May, so the first two
 * are before it and the last two are after it. That is deliberate: a claim about
 * what is offered and a claim about what is refused both need a day they are
 * true on.
 */
const DAYS = ['2027-02-10', '2027-04-15', '2027-06-01', '2026-08-13'];

/** A day after the frosts, which is when a plant may really go in. */
const AFTER_THE_FROSTS = '2027-06-01';

/** A day before them, which is when it may not. */
const BEFORE_THE_FROSTS = '2027-04-15';

/** How many days of forecast a run covers, which is what `forecastFrom` is given. */
const FORECAST_DAYS = 7;

/** The week of forecast a pass on this day reads, so no rule reads a stale row. */
function weekFrom(first: string): readonly string[] {
  const start = parseIsoDate(first);
  return Array.from({ length: FORECAST_DAYS }, (_unused, index) =>
    formatIsoDate(addDays(start, index)),
  );
}

/** Where the plants are: what the space is exposed to, and what they are going into. */
interface Place {
  readonly exposure: Exposure;
  readonly container?: Container;
}

/**
 * One plant of a crop, raised and now standing at the stage before planting out.
 *
 * `seedling` is the stage cherry tomato's own spine puts before `vegetative`,
 * which is entered by completing a `transplant`, so this is a plant that has
 * been raised and is waiting to be moved on. It is the state the committed
 * greenhouse fixture's tomato is really in.
 */
function raisedPlant() {
  return planting({
    id: 'p1',
    crop_slug: RAISED_UNDER_COVER,
    status: 'active',
    source: 'seed',
    current_stage_key: 'seedling',
    stage_entered_on: '2027-04-08',
  });
}

/** One generation pass over one raised plant in one place, on one day. */
async function passOver(place: Place, on: string) {
  const base = await contextAt(on, []);
  const space: GardenSpace = {
    ...base.space,
    exposure: place.exposure,
    greenhouse: place.exposure === 'greenhouse' ? UNHEATED : undefined,
    containers: [place.container ?? BED],
    plantings: [raisedPlant()],
  };
  const context = await contextAt(on, [], { space, forecast: forecastFrom(weekFrom(on)) });
  return generateCandidates(context);
}

/** Which families came back, which is the whole of what most of these claims read. */
function familiesFor(candidates: readonly TaskCandidate[]): readonly string[] {
  return candidates.map((candidate) => candidate.family);
}

/** The planting-out candidate, or undefined where the pass built none. */
function transplantIn(candidates: readonly TaskCandidate[]): TaskCandidate | undefined {
  return candidates.find((candidate) => candidate.family === 'transplant');
}

/** Every reason one family was held on, which is how a skip is told from a refusal. */
function heldReasons(held: readonly HeldCandidate[], family: string): readonly string[] {
  return held.filter((row) => row.family === family).map((row) => row.reason);
}

describe('a plant raised under glass', () => {
  it('is planted out, which is the work it had none of', async () => {
    // The whole change. Before 20 August 2026 this was empty on every day of the
    // year, so a greenhouse gardener who sowed a cherry tomato was never told to
    // do anything else with it.
    const { candidates } = await passOver({ exposure: 'greenhouse' }, AFTER_THE_FROSTS);

    expect(familiesFor(candidates)).toContain('transplant');
  });

  it('goes into the place the planting already names, and nothing chooses it', async () => {
    // Where it goes is not a decision the engine makes. The planting names its
    // container, `standsInAFinalPosition` asks whether that container is one a
    // crop is grown on to harvest in, and the answer under glass is the same one
    // it is under the open sky.
    const { candidates } = await passOver({ exposure: 'greenhouse' }, AFTER_THE_FROSTS);

    expect(transplantIn(candidates)?.slot_values['container_label']).toBe(BED.label);
  });

  it('is never asked to harden off, on any day of the season', async () => {
    // Skipped honestly rather than emitted empty. A run of fourteen daily cards
    // asking a greenhouse gardener to put their plants outside for an hour would
    // be asking for something the job does not need, so the family produces
    // nothing at all here: no candidate, and no hold either, because a hold is a
    // reason a job was not offered today and this job is not this space's.
    for (const on of DAYS) {
      const { candidates, held } = await passOver({ exposure: 'greenhouse' }, on);

      expect(familiesFor(candidates), `under glass on ${on}`).not.toContain('harden_off');
      expect(heldReasons(held, 'harden_off'), `under glass on ${on}`).toStrictEqual([]);
    }
  });

  it('is not held on a run it is never offered', async () => {
    // The failure this would have had if only the first gate had moved. No day
    // of the run is ever released under glass, so `hardening_off_days_done`
    // never leaves zero, and a planting-out rule that still demanded the run
    // would hold the plant with "14 of the 14 days are still to do" every
    // morning until the season ended. That reads as the gardener's own fault,
    // which is worse than the silence it replaced.
    const { candidates, held } = await passOver({ exposure: 'greenhouse' }, AFTER_THE_FROSTS);

    expect(raisedPlant().hardening_off_days_done).toBe(0);
    expect(familiesFor(candidates)).toContain('transplant');
    expect(heldReasons(held, 'transplant')).toStrictEqual([]);
  });

  it('still waits for the same frost the open bed waits for', async () => {
    // The date does not move and it is not guessed. Plan section 6.1 forbids an
    // interior offset and 6.6 says a greenhouse never suppresses a frost
    // warning, so before the frosts this is refused, and refused in those words
    // rather than in the run's.
    const { candidates, held } = await passOver({ exposure: 'greenhouse' }, BEFORE_THE_FROSTS);

    expect(familiesFor(candidates)).not.toContain('transplant');
    expect(heldReasons(held, 'transplant')).toStrictEqual([
      'the plants go out on 2027-05-05, once the frosts have finished',
    ]);
  });

  it('is told in words that fit a gardener standing indoors', async () => {
    // The outdoor template's fallback clause says "these can go outside now",
    // which is wrong twice over here, so this takes its own template exactly as
    // the frost family already does. It also drops the hardening-off citation,
    // because a rule cites the fields it used and this one never read that field.
    const { candidates } = await passOver({ exposure: 'greenhouse' }, AFTER_THE_FROSTS);
    const job = transplantIn(candidates);

    expect(job?.template_id).toBe('transplant.plant_out_greenhouse');
    expect(job?.justification.crop_fields).toStrictEqual([
      'sowing.transplant_weeks_relative_to_last_frost',
      'sowing.spacing_in_row_cm',
    ]);
    expect(job?.justification.precondition).toBe('the last frost has passed on 2027-05-05');
  });
});

describe('a plant whose destination is a tray', () => {
  it('is not planted out into it, under glass or under the open sky', async () => {
    // #203's second half, asked of the other family. A windowsill tray is where
    // a plant waits rather than somewhere it is grown on, so moving a plant into
    // one is not planting out and the rule says nothing about it.
    for (const exposure of ['greenhouse', 'outdoor'] as const) {
      const { candidates } = await passOver({ exposure, container: TRAY }, AFTER_THE_FROSTS);

      expect(familiesFor(candidates), `a tray in a ${exposure} space`).not.toContain('transplant');
    }
  });
});

describe('a plant inside a dwelling', () => {
  it('is neither planted out nor hardened off, whatever it stands in', async () => {
    // Unchanged, and unchanged on purpose. #203 settled that a dwelling can hold
    // no final position at all, so there is nowhere in one to plant out into,
    // and nothing indoors ever goes outside to be hardened off. Both families
    // read that same line rather than each restating it.
    for (const container of [BED, TRAY]) {
      const { candidates, held } = await passOver(
        { exposure: 'indoor', container },
        AFTER_THE_FROSTS,
      );

      expect(familiesFor(candidates), `a ${container.kind} indoors`).not.toContain('transplant');
      expect(familiesFor(candidates), `a ${container.kind} indoors`).not.toContain('harden_off');
      expect(heldReasons(held, 'transplant'), `a ${container.kind} indoors`).toStrictEqual([]);
    }
  });
});

describe('a plant in an open bed', () => {
  it('is hardened off before it is planted out, exactly as it was', async () => {
    // The other half of the change, and the half that must not move. Outdoors
    // the run is real, so it is offered and planting out waits for it, in the
    // same words and on the same day as before.
    const { candidates, held } = await passOver({ exposure: 'outdoor' }, AFTER_THE_FROSTS);

    expect(familiesFor(candidates)).toContain('harden_off');
    expect(familiesFor(candidates)).not.toContain('transplant');
    expect(heldReasons(held, 'transplant')).toStrictEqual([
      '14 of the 14 days of hardening off are still to do, and a plant set out before it has had them scorches',
    ]);
  });

  it('takes the outdoor template and cites the run it really waited for', async () => {
    // A plant that has done its run is planted out in the words it always was,
    // citing the three fields it always cited.
    const base = await contextAt(AFTER_THE_FROSTS, []);
    const context = await contextAt(AFTER_THE_FROSTS, [], {
      space: {
        ...base.space,
        containers: [BED],
        plantings: [{ ...raisedPlant(), hardening_off_days_done: 14 }],
      },
      forecast: forecastFrom(weekFrom(AFTER_THE_FROSTS)),
    });
    const job = transplantIn(generateCandidates(context).candidates);

    expect(job?.template_id).toBe('transplant.plant_out');
    expect(job?.justification.crop_fields).toStrictEqual([
      'sowing.transplant_weeks_relative_to_last_frost',
      'sowing.hardening_off_days',
      'sowing.spacing_in_row_cm',
    ]);
    expect(job?.justification.precondition).toBe(
      'the hardening-off run is finished and the last frost has passed on 2027-05-05',
    );
  });
});
