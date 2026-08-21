import { readFileSync } from 'node:fs';
import path from 'node:path';

import {
  REPEAT_BY_FAMILY,
  forecastSchema,
  type Forecast,
  type GardenSpace,
  type PlantingStatus,
  type StageKey,
  type TaskFamily,
} from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { seasonFromWire, type Season } from '../day/season';
import {
  SEEDED_SEASON,
  type WireCandidate,
  type WireSeededSeason,
} from '../generated/seeded-season';
import type { AnswerLog } from '../record/answers';
import { withGrowth } from './grown';
import { observationsFrom, withObservations } from './observed';
import { oneTimeJobsFrom, withOneTimeJobs } from './once';
import {
  resettledSeason,
  resownSeason,
  restagedSeason,
  restockedSeason,
  reworkedSeason,
} from './replan';
import { stockingsFrom, withStockings } from './stocked';
import { forecastStillReaches, sowingsFrom, withSowings } from './sown';
import { withWorkDone, workDoneFrom } from './worked';

/**
 * A job the gardener finishes once, walked through a real season on the path the
 * app itself takes.
 *
 * `packages/task-engine/src/once.test.ts` proves the validator refuses a settled
 * job, and `tools/simulate-season/src/a-job-done-once.test.ts` proves the loop
 * closes in the season simulator. Neither says anything about the phone: the app
 * builds one plan and rebuilds it when an answer moves the garden, and until this
 * landed no answer on the phone ever wrote `jobs_done`. So the same claim is made
 * again here, through `season/once.ts`, `season/replan.ts` and the guard the
 * store makes, which is exactly what `record/use-new-answers.ts` fires.
 *
 * The garden is one cherry tomato alone outdoors, over the committed 245 day
 * recording, which is the garden finding 2 of MVP walkthrough 7 was counted on.
 * Alone, because nothing else then competes for the volume cap and the count is a
 * property of the rule rather than of the day it landed on.
 *
 * `season/use-once.test.tsx` is the same seam through two real providers and a
 * write to the device.
 */

/**
 * The season recording, which is the same file `day/copy.test.ts` counts on.
 *
 * Four levels up from this file is the repository root. Committed rather than
 * fetched, so the count below is reproducible and a re-recording that moved it
 * would fail loudly.
 */
const SEASON_RECORDING = path.join(
  import.meta.dirname,
  '..',
  '..',
  '..',
  '..',
  'data',
  'fixtures',
  'weather',
  'seasons',
  '44.98_-93.26_2027-03-01.json',
);

/** How long that recording is, which is the season every count below is over. */
const SEASON_DAYS = 245;

/**
 * The band the walk is made under, which is the widest one.
 *
 * A one-plant garden wants far less than any band holds, so the cap never bites
 * and the count is the rule's own. See `WEEKLY_RELEASE_CAP_BY_TIME_BUDGET`.
 */
const WALK_BUDGET = 'hour_plus';

/** How many plants stand in the bed, which the committed fixture also states. */
const PLANTS_IN_THE_BED = 3;

/** The whole recording, through the schema rather than as loose JSON. */
const RECORDING: Forecast = forecastSchema.parse(
  JSON.parse(readFileSync(SEASON_RECORDING, 'utf8')),
);

/** The first day of it, which is the day the plant is chosen and the plan starts. */
const FIRST_DAY = RECORDING.days[0]?.date ?? '';

/** The seeded space, which is where the location, the climate cell and the crops come from. */
const SEEDED_SPACE = SEEDED_SEASON.spaces[0];

/**
 * One cherry tomato in one bed, planned over the whole recording.
 *
 * The committed `data/fixtures/minneapolis-cherry-tomato-alone.yaml` says the
 * same thing to the season simulator; this is that garden in the shape the phone
 * stores, so the two counts are about one garden rather than two.
 *
 * Chosen and `planned` on the recording's own first day, the whole spine runs
 * inside the season: sown indoors, hardened off, planted out, staked, pinched
 * and picked. Standing `active` at a stage instead is how a plan is made to
 * offer one family's card on its very first morning, which is what the claims
 * about the rule itself are made against.
 *
 * @param cropSlug - Which of the seeded garden's crops stands in the bed.
 * @param stage - The stage it stands at, which is where its own spine carries on.
 * @param status - Whether it is only chosen, or already in the ground.
 * @returns The plan, as the app would hold it.
 */
function aloneInABed(cropSlug: string, stage: StageKey, status: PlantingStatus): WireSeededSeason {
  if (SEEDED_SPACE === undefined) throw new Error('The seeded season holds no space.');
  const space: GardenSpace = {
    ...SEEDED_SPACE,
    id: `space-minneapolis-${cropSlug}-alone`,
    name: 'The one bed',
    containers: [
      {
        id: 'the-bed',
        kind: 'raised_bed',
        label: 'the bed',
        depth_cm: 40,
        volume_l: 900,
        growing_medium: 'raised_bed_mix',
        quantity: 1,
      },
    ],
    plantings: [
      {
        id: `planting-${cropSlug}`,
        container_id: 'the-bed',
        crop_slug: cropSlug,
        quantity: PLANTS_IN_THE_BED,
        source: 'seed',
        status,
        current_stage_key: stage,
        stage_entered_on: FIRST_DAY,
        planting_year_index: 1,
        hardening_off_days_done: 0,
        supply_marks: [],
        jobs_done: [],
      },
    ],
  };
  const chosen: WireSeededSeason = {
    ...SEEDED_SEASON,
    spaces: [space],
    forecast: RECORDING,
    timeBudget: WALK_BUDGET,
    replan: null,
    // No days at all, because a rebuild keeps every day behind the one it is
    // planning from and the seeded artefact's own days are a year earlier. Left
    // in, they would be carried whole into this plan and every card counted
    // below would be one the seeded Minneapolis garden released.
    days: [],
  };
  return replanned(chosen, FIRST_DAY);
}

/** The plan rebuilt from a day, which is the one step the store takes after a fold. */
function replanned(wire: WireSeededSeason, today: string): WireSeededSeason {
  return resettledSeason({
    wire,
    spaces: wire.spaces,
    crops: new Map(Object.entries(wire.crops)),
    forecast: wire.forecast,
    today,
  });
}

/** The season as the app draws it, which is what the rule reads. */
function drawn(wire: WireSeededSeason): Season {
  return seasonFromWire(wire);
}

/** One answer, in the shape the day writes and the task detail view writes. */
function answeredOn(taskId: string, date: string): AnswerLog[number] {
  return {
    answer: 'done',
    taskId,
    effectiveOn: date,
    answeredOn: date,
    occurredAt: `${date}T09:00:00.000Z`,
    source: 'just-now',
  };
}

/** One bridge of the app, folded and rebuilt exactly as its own store method is. */
type Bridge = (wire: WireSeededSeason, log: AnswerLog, today: string) => WireSeededSeason;

/**
 * One of the app's bridges, as the store runs it.
 *
 * The two steps every `with*` in `use-season.tsx` takes and the guard between
 * them: what the gardener said is written first because it is a fact about a day
 * that has already happened, and the plan is rebuilt second because a rebuild
 * needs weather reaching forward from today. A fold that moved nothing hands the
 * same season back and no rebuild happens at all, which is the ordinary morning.
 *
 * @param read - The rule that reads the answer log against the drawn season.
 * @param write - The fold that puts what it found onto the stored season.
 * @param rebuild - The replay that rebuilds the plan around it.
 * @returns The bridge, ready to be run on a morning.
 */
function bridging<T>(
  read: (season: Season, log: AnswerLog) => T,
  write: (wire: WireSeededSeason, found: T) => WireSeededSeason,
  rebuild: (input: Parameters<typeof resettledSeason>[0]) => WireSeededSeason,
): Bridge {
  return (wire, log, today) => {
    const written = write(wire, read(seasonFromWire(wire), log));
    if (written === wire || !forecastStillReaches(written, today)) return written;
    return rebuild({
      wire: written,
      spaces: written.spaces,
      crops: new Map(Object.entries(written.crops)),
      forecast: written.forecast,
      today,
    });
  };
}

/** The bridge this change adds, which is the only difference between the two walks. */
const SETTLING: Bridge = bridging(oneTimeJobsFrom, withOneTimeJobs, resettledSeason);

/**
 * Every bridge the app already had, in the order `app.tsx` mounts them.
 *
 * The order is the app's own and is kept rather than reasoned about again here:
 * `record/use-new-answers.ts` runs each of these once per new answer log, and a
 * walk that ran them in another order would be measuring an app nobody ships.
 */
const BRIDGES: readonly Bridge[] = [
  bridging(sowingsFrom, withSowings, resownSeason),
  bridging(stockingsFrom, withStockings, restockedSeason),
  bridging(observationsFrom, withObservations, restagedSeason),
  bridging(workDoneFrom, withWorkDone, reworkedSeason),
];

/** How the walk answers what it is handed: with the new bridge, or without it. */
type Wiring = 'through the bridge' | 'with nothing wired up';

/**
 * One morning on the phone, after the gardener has answered what the day held.
 *
 * Every bridge, then the day's own growth, which is the sequence
 * `record/use-new-answers.ts` and `season/use-growth.ts` produce between them.
 *
 * @param wire - The season as it is stored.
 * @param log - Everything the gardener has answered.
 * @param today - The day being answered on.
 * @param wiring - Whether the bridge this change adds is among them.
 * @returns The season to store.
 */
function morningAfter(
  wire: WireSeededSeason,
  log: AnswerLog,
  today: string,
  wiring: Wiring,
): WireSeededSeason {
  const bridges = wiring === 'through the bridge' ? [...BRIDGES, SETTLING] : BRIDGES;
  const answered = bridges.reduce((carried, run) => run(carried, log, today), wire);
  return withGrowth(answered, today);
}

/** What a whole season on the phone came to. */
interface Walk {
  /** How many cards of each family the gardener was handed, in all. */
  readonly handed: ReadonlyMap<string, number>;
  /**
   * The same, split by the plant each card was about.
   *
   * Keyed on the family and the plant together, because a one-time job is one
   * per plant rather than one per garden: a bed that sows a fresh batch every
   * fortnight is thinned once for each batch, and a count over the whole garden
   * could not tell that from a batch being thinned every fortnight.
   */
  readonly perPlant: ReadonlyMap<string, number>;
  /**
   * The first card of each family, and the plan the gardener held that morning.
   *
   * Kept as the walk goes rather than read off the season it ended on, because a
   * rebuild rewrites the day it plans from as well as the days after it: an
   * acquisition answered on a morning is gone from that morning by the evening,
   * which is the whole point of answering it.
   */
  readonly firstSeen: ReadonlyMap<string, Morning>;
  /** The garden the season ended on, which is what the records were written to. */
  readonly wire: WireSeededSeason;
}

/** One card, the day it was handed over, and the plan it was handed out of. */
interface Morning {
  readonly card: WireCandidate;
  readonly date: string;
  readonly plan: WireSeededSeason;
}

/**
 * A diligent gardener walking every morning of the season and answering all of it.
 *
 * The same gardener `tools/simulate-season --behaviour diligent` walks with, on
 * the phone instead of in the engine: every card the day holds is answered Done
 * on the day it was released, and the plan the next morning is drawn off the
 * season those answers produced. Counting the days of the plan built once at the
 * start would count a plan nobody ever held.
 *
 * @param start - The plan the gardener opens the app on.
 * @param wiring - Whether an answer to a one-time job reaches the garden.
 * @returns Every count, and the garden the season ended on.
 */
function walked(start: WireSeededSeason, wiring: Wiring): Walk {
  const handed = new Map<string, number>();
  const perPlant = new Map<string, number>();
  const firstSeen = new Map<string, Morning>();
  let wire = start;
  let log: AnswerLog = [];
  // Indexed rather than iterated, because the plan is rebuilt inside the loop
  // and the array walked is the one the last morning produced.
  let at = 0;
  while (at < wire.days.length) {
    const day = wire.days[at];
    at += 1;
    if (day === undefined) break;
    if (day.released.length === 0) continue;
    for (const card of day.released) {
      handed.set(card.family, (handed.get(card.family) ?? 0) + 1);
      const plant = `${card.family}|${card.planting_id ?? 'the whole space'}`;
      perPlant.set(plant, (perPlant.get(plant) ?? 0) + 1);
      if (!firstSeen.has(card.family))
        firstSeen.set(card.family, { card, date: day.date, plan: wire });
    }
    log = [...log, ...day.released.map((card) => answeredOn(card.id, day.date))];
    wire = morningAfter(wire, log, day.date, wiring);
  }
  return { handed, perPlant, firstSeen, wire };
}

/** The most cards of one family any single plant of a walked garden was handed. */
function mostToOnePlant(walk: Walk, family: string): number {
  const counts = [...walk.perPlant.entries()]
    .filter(([key]) => key.startsWith(`${family}|`))
    .map(([, count]) => count);
  return counts.length === 0 ? 0 : Math.max(...counts);
}

/** How many cards of one family a walk handed over, which is nought where it handed none. */
function cardsOf(walk: Walk, family: string): number {
  return walk.handed.get(family) ?? 0;
}

/** Every one-time job a walk left recorded on the garden, as template identifiers. */
function recordedBy(walk: Walk): readonly string[] {
  return walk.wire.spaces
    .flatMap((space) => space.plantings)
    .flatMap((planting) => planting.jobs_done)
    .map((row) => row.template_id);
}

/** The garden every count below is made on, chosen and not yet in the ground. */
const TOMATO_ALONE = aloneInABed('cherry-tomato', 'sown', 'planned');

/**
 * The same bed with the plant already standing where a stake is wanted.
 *
 * The claims about the rule itself are made against a plan that offers a staking
 * card on its very first morning, because a chosen plant has to be sown, raised,
 * hardened off and planted out before one is offered at all.
 */
const TOMATO_STANDING = aloneInABed('cherry-tomato', 'vegetative', 'active');

/** The whole season walked both ways, which is what the counts are read off. */
const WITHOUT = walked(TOMATO_ALONE, 'with nothing wired up');
const WITH = walked(TOMATO_ALONE, 'through the bridge');

describe('a cherry tomato alone outdoors, over the whole committed recording', () => {
  it('plans the whole season the recording covers', () => {
    // The denominator under every count below. A short plan would make all of
    // them agree with each other at nearly nothing.
    expect(RECORDING.days).toHaveLength(SEASON_DAYS);
    expect(TOMATO_ALONE.days).toHaveLength(SEASON_DAYS);
  });

  it('handed the gardener a staking card on many mornings before this existed', () => {
    // The defect, stated as the baseline. Finding 2 of MVP walkthrough 7 counted
    // twenty-six of these in the engine; this is the same garden counted on the
    // path a gardener actually takes, and the whole point of the claim below.
    expect(cardsOf(WITHOUT, 'support')).toBeGreaterThan(20);
  });

  it('asks for the stake once, now that the answer reaches the garden', () => {
    expect(cardsOf(WITH, 'support')).toBe(1);
  });

  it('records that one job on the plant and nothing else at all', () => {
    // A record written for a repeating family would silence it too, so this is
    // the other half of every claim below about a job that comes back.
    expect(recordedBy(WITH)).toStrictEqual(['support.stake']);
    expect(recordedBy(WITHOUT)).toStrictEqual([]);
  });

  it('leaves every watering alone, because a watering is a new job every time', () => {
    expect(cardsOf(WITHOUT, 'water.outdoor')).toBeGreaterThan(1);
    // At least as many, and in practice more: a staking card that stops coming
    // back gives its place in the gardener's week back to the work behind it.
    // See `rejectForVolume`.
    expect(cardsOf(WITH, 'water.outdoor')).toBeGreaterThanOrEqual(
      cardsOf(WITHOUT, 'water.outdoor'),
    );
  });

  it('leaves the pinching alone, because side shoots keep coming back', () => {
    expect(cardsOf(WITHOUT, 'prune.pinch')).toBeGreaterThan(1);
    expect(cardsOf(WITH, 'prune.pinch')).toBeGreaterThanOrEqual(cardsOf(WITHOUT, 'prune.pinch'));
  });

  it('asked that one plant for the stake twenty-two times, and now asks once', () => {
    // Per plant rather than per garden, because a one-time job is one per plant.
    // This bed holds one, so the two counts agree here and part company on the
    // succession chain below.
    expect(mostToOnePlant(WITHOUT, 'support')).toBe(22);
    expect(mostToOnePlant(WITH, 'support')).toBe(1);
  });

  it('ends the season with the plant where the season without the bridge left it', () => {
    // The claim that stops the count above being bought with a garden that
    // stopped growing. Retiring a card must take the card away and nothing else.
    expect(stageOf(WITH)).toBe(stageOf(WITHOUT));
  });
});

/** Where the one plant of a walked garden stood when the season ended. */
function stageOf(walk: Walk): string | undefined {
  return walk.wire.spaces[0]?.plantings[0]?.current_stage_key;
}

/** The same bed sown with the crop the thinning family was measured on. */
const RADISH_ALONE = aloneInABed('radish', 'sown', 'planned');

/** That season walked both ways, which is where the thinning counts come from. */
const RADISH_WITHOUT = walked(RADISH_ALONE, 'with nothing wired up');
const RADISH_WITH = walked(RADISH_ALONE, 'through the bridge');

describe('a radish bed sowing a succession, over the same recording', () => {
  it('thins each batch once rather than the bed again and again', () => {
    // Counted per plant and never per garden. The chain sows a fresh batch every
    // time the gardener confirms the last one, and each batch is a plant of its
    // own that wants thinning once, so the count over the whole garden climbs
    // with the chain and says nothing about the rule. Two cards to one batch is
    // what the defect looks like here.
    expect(mostToOnePlant(RADISH_WITHOUT, 'thin')).toBe(2);
    expect(mostToOnePlant(RADISH_WITH, 'thin')).toBe(1);
  });

  it('records the thinning against each batch it was actually done to', () => {
    expect(new Set(recordedBy(RADISH_WITH))).toStrictEqual(new Set(['thin.seedlings']));
    expect(recordedBy(RADISH_WITHOUT)).toStrictEqual([]);
  });

  it('leaves the watering of every batch alone', () => {
    // The plainest statement that a repeating family is untouched: one batch was
    // handed nineteen waterings and is still handed nineteen.
    expect(mostToOnePlant(RADISH_WITH, 'water.outdoor')).toBeGreaterThan(1);
    expect(mostToOnePlant(RADISH_WITH, 'water.outdoor')).toBeGreaterThanOrEqual(
      mostToOnePlant(RADISH_WITHOUT, 'water.outdoor'),
    );
  });

  it('keeps sowing the chain, which is a job that comes back by design', () => {
    expect(cardsOf(RADISH_WITH, 'sow.succession')).toBe(cardsOf(RADISH_WITHOUT, 'sow.succession'));
    expect(cardsOf(RADISH_WITH, 'sow.succession')).toBeGreaterThan(1);
  });
});

describe('which families an answer is recorded for', () => {
  /** Every family either walked garden ever offered a card of. */
  const OFFERED = [...new Set([...WITHOUT.handed.keys(), ...RADISH_WITHOUT.handed.keys()])].sort();

  it('covers a spread of all three kinds a family can be', () => {
    // Without this the claim below could pass on a plan that only ever offered
    // one-time jobs, or only ever offered repeating ones.
    const kinds = new Set(OFFERED.map((family) => REPEAT_BY_FAMILY[family as TaskFamily]));
    expect(kinds).toStrictEqual(
      new Set(['once_per_planting', 'once_and_already_settled', 'as_often_as_it_applies']),
    );
  });

  it.each(OFFERED)('records an answer to a %s job only where the table says so', (family) => {
    // The one claim that reaches a family neither garden offered. `greenhouse.vent`
    // and the two indoor waterings want a greenhouse, and this is what covers
    // them: the answer is read off `REPEAT_BY_FAMILY` rather than off a list kept
    // beside it, so a family this walk never saw behaves as the table says.
    //
    // The plan is the one the gardener was actually holding that morning. The
    // season a walk ends on cannot stand in for it: a rebuild rewrites the day it
    // plans from, so an acquisition answered on a morning is gone from that
    // morning by the evening.
    const walk = cardsOf(WITHOUT, family) > 0 ? WITHOUT : RADISH_WITHOUT;
    const morning = walk.firstSeen.get(family);
    if (morning === undefined) throw new Error(`No morning offered a ${family} job.`);
    const found = oneTimeJobsFrom(drawn(morning.plan), [answeredOn(morning.card.id, morning.date)]);
    expect(found).toHaveLength(
      REPEAT_BY_FAMILY[family as TaskFamily] === 'once_per_planting' ? 1 : 0,
    );
  });
});

describe('oneTimeJobsFrom', () => {
  it('says nothing at all while nothing has been answered', () => {
    expect(oneTimeJobsFrom(drawn(TOMATO_STANDING), [])).toStrictEqual([]);
  });

  it('reads the template and the day off the job the gardener answered', () => {
    const card = firstCardOf(TOMATO_STANDING, 'support');
    const [job] = oneTimeJobsFrom(drawn(TOMATO_STANDING), [answeredOn(card.id, card.date)]);
    expect(job).toStrictEqual({
      spaceId: card.garden_space_id,
      plantingId: card.planting_id,
      templateId: 'support.stake',
      on: card.date,
    });
  });

  it('says nothing about a job that comes back every time its rule fires', () => {
    const card = firstCardOf(TOMATO_STANDING, 'water.outdoor');
    expect(oneTimeJobsFrom(drawn(TOMATO_STANDING), [answeredOn(card.id, card.date)])).toStrictEqual(
      [],
    );
  });

  it('says nothing about a job the gardener answered and then took back', () => {
    const card = firstCardOf(TOMATO_STANDING, 'support');
    const log: AnswerLog = [
      answeredOn(card.id, card.date),
      { answer: 'declined', taskId: card.id, answeredOn: card.date, occurredAt: card.date },
    ];
    expect(oneTimeJobsFrom(drawn(TOMATO_STANDING), log)).toStrictEqual([]);
  });

  it('says nothing about a job the plan no longer holds', () => {
    expect(
      oneTimeJobsFrom(drawn(TOMATO_STANDING), [answeredOn('a-job-nobody-planned', FIRST_DAY)]),
    ).toStrictEqual([]);
  });
});

describe('withOneTimeJobs', () => {
  it('hands the same season back where nothing was settled', () => {
    expect(withOneTimeJobs(TOMATO_STANDING, [])).toBe(TOMATO_STANDING);
  });

  it('writes the day the gardener says the work happened on the plant', () => {
    const card = firstCardOf(TOMATO_STANDING, 'support');
    const written = withOneTimeJobs(
      TOMATO_ALONE,
      oneTimeJobsFrom(drawn(TOMATO_STANDING), [answeredOn(card.id, card.date)]),
    );
    expect(recordOn(written, card.planting_id ?? '')).toStrictEqual([
      { template_id: 'support.stake', on: card.date },
    ]);
  });

  it('keeps the first day when the same answer is folded a second time', () => {
    // The first answer is the true one, which is why `set_job_done` in
    // `0030_a_job_done_once_stays_done.sql` is `ON CONFLICT DO NOTHING`. A whole
    // log replayed on a later day must not move a fact about a day that has
    // already happened.
    const card = firstCardOf(TOMATO_STANDING, 'support');
    const jobs = oneTimeJobsFrom(drawn(TOMATO_STANDING), [answeredOn(card.id, card.date)]);
    const once = withOneTimeJobs(TOMATO_STANDING, jobs);
    const later = jobs.map((job) => ({ ...job, on: '2027-12-25' }));

    expect(withOneTimeJobs(once, later)).toBe(once);
    expect(recordOn(once, card.planting_id ?? '')[0]?.on).toBe(card.date);
  });

  it('settles the one plant the work was done to and never the bed', () => {
    // The difference from `season/stocked.ts`, which settles every plant sharing
    // a crop or a container: a crop's seed is bought once, and a stake is driven
    // in next to one plant.
    const twoPlants = aTwinIn(TOMATO_STANDING);
    const card = firstCardOf(twoPlants, 'support');
    const written = withOneTimeJobs(
      twoPlants,
      oneTimeJobsFrom(drawn(twoPlants), [answeredOn(card.id, card.date)]),
    );
    expect(recordOn(written, card.planting_id ?? '')).toHaveLength(1);
    expect(recordOn(written, TWIN)).toStrictEqual([]);
  });
});

/** The identity the second plant is given, which every count above is made on. */
const TWIN = 'planting-the-twin';

/** The same bed with a second plant of the same crop standing beside the first. */
function aTwinIn(wire: WireSeededSeason): WireSeededSeason {
  const spaces = wire.spaces.map((space) => {
    const first = space.plantings[0];
    if (first === undefined) return space;
    return { ...space, plantings: [...space.plantings, { ...first, id: TWIN }] };
  });
  return { ...wire, spaces };
}

/** What one plant of a stored season records having finished. */
function recordOn(wire: WireSeededSeason, plantingId: string): readonly { on: string }[] {
  const planting = wire.spaces
    .flatMap((space) => space.plantings)
    .find((held) => held.id === plantingId);
  if (planting === undefined) throw new Error(`This garden holds no ${plantingId}.`);
  return planting.jobs_done;
}

/** The first card of one family a plan offers, and the morning it was offered on. */
function firstCardOf(
  wire: WireSeededSeason,
  family: string,
): WireSeededSeason['days'][number]['released'][number] & { date: string } {
  for (const day of wire.days) {
    const card = day.released.find((one) => one.family === family);
    if (card !== undefined) return { ...card, date: day.date };
  }
  throw new Error(`This plan offers no ${family} job, which would make every claim vacuous.`);
}
