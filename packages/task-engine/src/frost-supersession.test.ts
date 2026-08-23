import type {
  Forecast,
  ForecastDay,
  GardenSpace,
  Planting,
  StageKey,
  Task,
  TaskCandidate,
} from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  APRIL_DATES,
  MINNEAPOLIS,
  forecastFrom,
  outdoorSpaceNamed,
  planting,
  realCrops,
} from './fixtures.test-helper.js';
import { supersededFrostTasks, supersessionsHonoured } from './frost-supersession.js';
import { replaySeason } from './replay.js';

/**
 * When a fresh frost candidate retires the card the gardener is already
 * holding, which is the one place a still-proposed job is replaced rather than
 * repeated.
 */

/** The night both fixtures name until a test moves one of them. */
const FRIDAY_NIGHT_ENDS = new Date('2027-04-17T00:00:00.000Z');

/** One night nearer, which is what a sharper forecast hands over. */
const THURSDAY_NIGHT_ENDS = new Date('2027-04-16T00:00:00.000Z');

/** The bed the open card is about. */
const COVERED_BED = 'bed';

/** A second bed in the same space, which one sheet of fleece does not reach. */
const OTHER_BED = 'other-bed';

/**
 * One space, two beds, and two plants standing in the first of them.
 *
 * The pairing is what these fixtures exist for, so the space is real: a frost
 * card groups on `the_container`, and only a space can say which container a
 * planting stands in.
 */
function twoBeds(): GardenSpace {
  const space = outdoorSpaceNamed('space-1', [
    planting({ id: 'planting-1', crop_slug: 'basil', container_id: COVERED_BED }),
    planting({ id: 'planting-2', crop_slug: 'radish', container_id: COVERED_BED }),
    planting({ id: 'planting-3', crop_slug: 'lettuce', container_id: OTHER_BED }),
  ]);
  return {
    ...space,
    containers: [
      ...space.containers,
      {
        id: OTHER_BED,
        kind: 'raised_bed',
        label: 'other bed',
        depth_cm: 30,
        volume_l: 340,
        quantity: 1,
      },
    ],
  };
}

/** The open frost card, at the elevated band's own urgency. */
function openFrost(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-frost',
    garden_space_id: 'space-1',
    planting_id: 'planting-1',
    subject_task_id: null,
    candidate_id: 'candidate-1',
    template_id: 'frost.protect.cover',
    slot_values: {},
    crop_version: 1,
    headline: 'Cover the basil on Friday night',
    card_body: 'Frost is likely, at about 45 percent, with a low around -1°C.',
    instructions: 'Cover the plants before dark and take it off in the morning.',
    diary_headline: 'Covered the basil',
    diary_note: 'Frost was forecast, so the plants were covered before dark.',
    success_criterion: 'The cover is over the plants and weighted at the edges.',
    urgency: 4,
    weather_dependent: true,
    window_start: new Date('2027-04-14T11:00:00.000Z'),
    window_end: FRIDAY_NIGHT_ENDS,
    status: 'released',
    created_at: new Date('2027-04-14T11:00:00.000Z'),
    ...overrides,
  };
}

/** Today's proposal for the same plant and the same template. */
function freshFrost(overrides: Partial<TaskCandidate> = {}): TaskCandidate {
  return {
    id: 'candidate-2',
    garden_space_id: 'space-1',
    planting_id: 'planting-1',
    subject_task_id: null,
    family: 'frost.protect',
    rule_id: 'frost.protect.cover',
    template_id: 'frost.protect.cover',
    slot_values: {},
    urgency: 4,
    weather_dependent: true,
    window_start: new Date('2027-04-15T11:00:00.000Z'),
    window_end: FRIDAY_NIGHT_ENDS,
    justification: {
      crop_fields: [],
      crop_version: 1,
      weather_rows: [],
      observations: [],
      precondition: 'frost probability on 2027-04-16 stays at or above the elevated band',
    },
    ...overrides,
  };
}

describe('supersededFrostTasks', () => {
  it('leaves a card that still names the same night at the same band', () => {
    expect(supersededFrostTasks(twoBeds(), [openFrost()], [freshFrost()])).toEqual([]);
  });

  it('retires a card whose night moved nearer', () => {
    // A frost entering the forecast under an open card for a later one was
    // swallowed, so the card named Friday on the night the plants were killed.
    const nearer = freshFrost({ window_end: THURSDAY_NIGHT_ENDS });
    expect(supersededFrostTasks(twoBeds(), [openFrost()], [nearer])).toHaveLength(1);
  });

  it('retires a card whose band hardened under it', () => {
    // The band is the one thing that decides whether the interrupt breaks
    // through, and urgency is its faithful image.
    const harder = freshFrost({ urgency: 5 });
    expect(supersededFrostTasks(twoBeds(), [openFrost()], [harder])).toHaveLength(1);
  });

  it('leaves a card today proposes nothing at all for', () => {
    // That one has lost its weather, which is revalidation's own judgement and
    // files a different reason.
    expect(supersededFrostTasks(twoBeds(), [openFrost()], [])).toEqual([]);
  });

  it('never supersedes a job of any other family', () => {
    const watering = openFrost({
      template_id: 'water.outdoor.dry_spell',
      urgency: 3,
    });
    const proposal = freshFrost({
      family: 'water.outdoor',
      template_id: 'water.outdoor.dry_spell',
      urgency: 3,
      window_end: THURSDAY_NIGHT_ENDS,
    });
    expect(supersededFrostTasks(twoBeds(), [watering], [proposal])).toEqual([]);
  });

  it('retires a card whose plant moved to its neighbour in the same bed', () => {
    // One sheet of fleece over one bed is one job, and the plant the card names
    // is the least frost-tolerant one in it read at the stage it is standing on,
    // so it moves as stages advance. Pairing on the plant read that as a
    // different job: the stale card stayed and `rejectForDuplicate` refused the
    // correction against it.
    const neighbour = freshFrost({ planting_id: 'planting-2', window_end: THURSDAY_NIGHT_ENDS });
    expect(supersededFrostTasks(twoBeds(), [openFrost()], [neighbour])).toHaveLength(1);
  });

  it('leaves a card when the proposal is for a plant in another bed', () => {
    // The other half of the same pairing, and the half that was already right.
    // A second bed is a second sheet of fleece and a second card.
    const elsewhere = freshFrost({ planting_id: 'planting-3', window_end: THURSDAY_NIGHT_ENDS });
    expect(supersededFrostTasks(twoBeds(), [openFrost()], [elsewhere])).toEqual([]);
  });
});

describe('supersessionsHonoured', () => {
  it('keeps a retirement whose replacement really came out', () => {
    const nearer = freshFrost({ window_end: THURSDAY_NIGHT_ENDS });
    const proposed = supersededFrostTasks(twoBeds(), [openFrost()], [nearer]);

    expect(supersessionsHonoured(twoBeds(), proposed, [nearer])).toEqual(proposed);
  });

  it('drops a retirement whose replacement never landed', () => {
    // The gardener must never hold two cards about one night, and never fewer
    // than one. A replacement the validator refused or a promotion lost leaves
    // the stale card standing, because a card naming the wrong night is worth
    // more than no card at all on the night the plants die.
    const nearer = freshFrost({ window_end: THURSDAY_NIGHT_ENDS });
    const proposed = supersededFrostTasks(twoBeds(), [openFrost()], [nearer]);

    expect(proposed).toHaveLength(1);
    expect(supersessionsHonoured(twoBeds(), proposed, [])).toEqual([]);
  });

  it('takes the neighbour in the same bed as the replacement it was promised', () => {
    // Paired the same way the retirement was decided, or a correction that moved
    // to the plant beside it would look like a replacement that never landed.
    const neighbour = freshFrost({ planting_id: 'planting-2', window_end: THURSDAY_NIGHT_ENDS });
    const proposed = supersededFrostTasks(twoBeds(), [openFrost()], [neighbour]);

    expect(proposed).toHaveLength(1);
    expect(supersessionsHonoured(twoBeds(), proposed, [neighbour])).toEqual(proposed);
  });

  it("does not take another bed's card as the replacement", () => {
    const nearer = freshFrost({ window_end: THURSDAY_NIGHT_ENDS });
    const proposed = supersededFrostTasks(twoBeds(), [openFrost()], [nearer]);
    const elsewhere = freshFrost({ planting_id: 'planting-3', window_end: THURSDAY_NIGHT_ENDS });

    expect(supersessionsHonoured(twoBeds(), proposed, [elsewhere])).toEqual([]);
  });
});

/**
 * The whole of the reviewer's trace, walked by the engine rather than asserted
 * against a hand-built pair.
 *
 * One bed of two brassicas. Both are `half_hardy` while they are seedlings, so
 * the space's own planting order settles which of them speaks, and both turn
 * `hardy` at `vegetative`, which is a stage the frost rule shrugs off. So moving
 * the first one on hands the card to the plant beside it in the same bed, which
 * is exactly the move the old pairing read as a different job: the stale card
 * stayed open, the correction was refused against it as a duplicate, and the
 * gardener kept a card naming the wrong night at the wrong band.
 */
describe('a frost card whose plant moved inside one bed', () => {
  /** The night both forecasts warn about, from either side of it. */
  const FROST_NIGHT = '2027-04-17';

  /** The day the first plan raised its card, and the day the rebuild starts from. */
  const RAISED_ON = '2027-04-15';
  const REBUILT_FROM = '2027-04-16';

  let crops: Awaited<ReturnType<typeof realCrops>>;

  beforeAll(async () => {
    crops = await realCrops();
  });

  /** One plant of a brassica, standing outdoors in the one bed. */
  function brassica(id: string, slug: string, stage: StageKey): Planting {
    return planting({
      id,
      crop_slug: slug,
      status: 'active',
      current_stage_key: stage,
      stage_entered_on: '2027-04-10',
      started_on: '2027-04-05',
      raised_under_cover: false,
    });
  }

  /** The bed, with the broccoli standing wherever the caller says. */
  function bedWithBroccoliAt(stage: StageKey): readonly GardenSpace[] {
    return [
      outdoorSpaceNamed('space-one', [
        brassica('broccoli-one', 'broccoli', stage),
        brassica('cabbage-one', 'cabbage', 'seedling'),
      ]),
    ];
  }

  /** The same days, with one frosty night in them at a stated band. */
  function withFrost(
    dates: readonly string[],
    band: 'elevated' | 'high',
    probability: number,
  ): Forecast {
    const overrides: Partial<ForecastDay>[] = dates.map((date) =>
      date === FROST_NIGHT
        ? { frost_probability: probability, frost_band: band, temperature_min_c: -1 }
        : {},
    );
    return forecastFrom(dates, overrides);
  }

  /** Every frost card one day of a plan released. */
  function frostCardsOn(season: ReturnType<typeof replaySeason>, date: string) {
    return (
      season.days
        .find((day) => day.date === date)
        ?.released.filter((candidate) => candidate.family === 'frost.protect') ?? []
    );
  }

  it('replaces it with the neighbour and leaves exactly one card on the night', () => {
    const stored = replaySeason({
      spaces: bedWithBroccoliAt('seedling'),
      crops,
      climate: MINNEAPOLIS,
      forecast: withFrost(APRIL_DATES, 'elevated', 0.45),
    });
    const raisedOn = stored.days.find((day) => day.date === RAISED_ON);
    const stale = frostCardsOn(stored, RAISED_ON);
    expect(stale).toHaveLength(1);
    expect(stale[0]?.planting_id).toBe('broccoli-one');
    expect(stale[0]?.urgency).toBe(4);

    const rebuilt = replaySeason({
      spaces: bedWithBroccoliAt('vegetative'),
      crops,
      climate: MINNEAPOLIS,
      forecast: withFrost(APRIL_DATES.slice(1), 'high', 0.75),
      carried: raisedOn === undefined ? [] : [raisedOn],
    });

    // Never fewer than one, and never two: the stale card is named for the
    // caller to drop, and the day carries the correction on its own.
    expect(rebuilt.retracted).toEqual([stale[0]?.id]);
    const fresh = frostCardsOn(rebuilt, REBUILT_FROM);
    expect(fresh).toHaveLength(1);
    expect(fresh[0]?.planting_id).toBe('cabbage-one');
    expect(fresh[0]?.urgency).toBe(5);
  });
});
