import {
  forecastDays,
  lastUsableDate,
  type ForecastReading,
  type FrostAnsweredDay,
  type GardenSpace,
  type Planting,
  type StageKey,
  type Task,
  type TaskCandidate,
} from '@trellis/domain';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  APRIL_DATES,
  MINNEAPOLIS,
  contextAt,
  dayNobodyAnsweredFor,
  forecastFrom,
  outdoorSpaceNamed,
  planting,
  realCrops,
  rowsOf,
} from './fixtures.test-helper.js';
import { validateCandidates } from './validate.js';
import { supersededWeatherTasks, supersessionsHonoured } from './weather-supersession.js';
import { replaySeason } from './replay.js';

/**
 * When a fresh frost candidate retires the card the gardener is already
 * holding, which is the one place a still-proposed job is replaced rather than
 * repeated.
 */

/**
 * The week every judgement below is made against.
 *
 * Every day of it is answered, which is the state a supersession is a sensible
 * judgement in at all: the rule asks `theCardsDayWasAnswered` before it retires
 * anything, so a forecast silent about a card's own day would leave every card
 * here standing whatever the fresh candidate said. The trace where that matters
 * is its own describe at the foot of this file.
 */
const THE_WEEK: ForecastReading = forecastFrom(APRIL_DATES);

/** The night both fixtures name until a test moves one of them. */
const FRIDAY_NIGHT_ENDS = new Date('2027-04-17T00:00:00.000Z');

/** One night nearer, which is what a sharper forecast hands over. */
const THURSDAY_NIGHT_ENDS = new Date('2027-04-16T00:00:00.000Z');

/** One night further out, which is the night after the one the open card names. */
const SATURDAY_NIGHT_ENDS = new Date('2027-04-18T00:00:00.000Z');

/** The night the open card is about, which is the day before its window shuts. */
const THE_NIGHT_THE_CARD_NAMES = '2027-04-16';

/** The garden's own day every judgement below is made on, which opens the week. */
const THE_PASS_DAY = '2027-04-15';

/** The night after it, which the fresher candidate is about. */
const THE_NIGHT_AFTER = '2027-04-17';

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
    // The four slots the template names, at the figures the open card's own body
    // states. They are here so the candidate survives the validator rather than
    // because the pairing reads any of them: a fixture that cannot be validated
    // cannot be asked what the gardener ends up holding.
    slot_values: {
      plant_name: 'basil',
      container_label: 'test bed',
      frost_probability_percent: 45,
      temperature_min: -1,
    },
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

/**
 * What the gardener is really handed, run the way `runSpacePass` runs it.
 *
 * The whole point of this helper is that the supersession is not the end of the
 * road. A card the pass keeps is still in the open set the validator reads, and
 * `rejectForDuplicate` is what decides whether the fresher candidate reaches the
 * gardener at all. So the two steps are taken in the order the pass takes them,
 * with the retired cards out of the open set and named to the validator, and the
 * claim is read off what comes out of the second rather than the first.
 *
 * @param garden - The space both the cards and the candidates belong to.
 * @param open - What the gardener is holding this morning.
 * @param candidates - What the generator proposes today.
 * @param forecast - The forecast this pass was planned against.
 * @returns The candidates the gardener is handed.
 */
async function releasedOver(
  garden: GardenSpace,
  open: readonly Task[],
  candidates: readonly TaskCandidate[],
  forecast: ForecastReading,
): Promise<readonly TaskCandidate[]> {
  const retired = supersededWeatherTasks(garden, open, candidates, forecast);
  const context = await contextAt(THE_PASS_DAY, [], {
    space: garden,
    forecast,
    openTasks: open.filter((task) => !retired.includes(task)),
  });
  return validateCandidates(context, candidates, retired).validated;
}

describe('supersededWeatherTasks', () => {
  it('leaves a card that still names the same night at the same band', () => {
    expect(supersededWeatherTasks(twoBeds(), [openFrost()], [freshFrost()], THE_WEEK)).toEqual([]);
  });

  it('retires a card whose night moved nearer', () => {
    // A frost entering the forecast under an open card for a later one was
    // swallowed, so the card named Friday on the night the plants were killed.
    const nearer = freshFrost({ window_end: THURSDAY_NIGHT_ENDS });
    expect(supersededWeatherTasks(twoBeds(), [openFrost()], [nearer], THE_WEEK)).toHaveLength(1);
  });

  it('retires a card whose band hardened under it', () => {
    // The band is the one thing that decides whether the interrupt breaks
    // through, and urgency is its faithful image.
    const harder = freshFrost({ urgency: 5 });
    expect(supersededWeatherTasks(twoBeds(), [openFrost()], [harder], THE_WEEK)).toHaveLength(1);
  });

  it('leaves a card today proposes nothing at all for', () => {
    // That one has lost its weather, which is revalidation's own judgement and
    // files a different reason.
    expect(supersededWeatherTasks(twoBeds(), [openFrost()], [], THE_WEEK)).toEqual([]);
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
    expect(supersededWeatherTasks(twoBeds(), [watering], [proposal], THE_WEEK)).toEqual([]);
  });

  it('retires a card whose plant moved to its neighbour in the same bed', () => {
    // One sheet of fleece over one bed is one job, and the plant the card names
    // is the least frost-tolerant one in it read at the stage it is standing on,
    // so it moves as stages advance. Pairing on the plant read that as a
    // different job: the stale card stayed and `rejectForDuplicate` refused the
    // correction against it.
    const neighbour = freshFrost({ planting_id: 'planting-2', window_end: THURSDAY_NIGHT_ENDS });
    expect(supersededWeatherTasks(twoBeds(), [openFrost()], [neighbour], THE_WEEK)).toHaveLength(1);
  });

  it('leaves a card when the proposal is for a plant in another bed', () => {
    // The other half of the same pairing, and the half that was already right.
    // A second bed is a second sheet of fleece and a second card.
    const elsewhere = freshFrost({ planting_id: 'planting-3', window_end: THURSDAY_NIGHT_ENDS });
    expect(supersededWeatherTasks(twoBeds(), [openFrost()], [elsewhere], THE_WEEK)).toEqual([]);
  });

  it('leaves a card standing and still lets the fresher night through', async () => {
    // Silence arriving through the supersession door rather than the withdrawal
    // one, which is the third time one rule read the absence of an answer as an
    // answer. The models go quiet about the night the open card is about and
    // still answer for the night after it, so the frost walk raises a candidate
    // for that later night; a frost card's subject is the container, so the two
    // pair as one job and the warning the gardener is holding reads as stale.
    //
    // Keeping the card is half the rule and the other half is this: the kept
    // card is still in the open set, a frost window spans every night of the
    // warning, so it overlapped the fresher candidate and `rejectForDuplicate`
    // refused that candidate as a repeat of it. The gardener kept the warning
    // about the night nobody answered for and was told nothing at all about the
    // night that was forecast to freeze. Two cards about two different nights is
    // what the invariant permits, because what it forbids is two about one.
    const silent: ForecastReading = {
      ...THE_WEEK,
      days: forecastDays(
        rowsOf(THE_WEEK).map((day) =>
          day.date === THE_NIGHT_THE_CARD_NAMES ? dayNobodyAnsweredFor(day.date) : day,
        ),
      ),
    };
    const theNightAfter = freshFrost({ window_end: SATURDAY_NIGHT_ENDS });
    expect(lastUsableDate(openFrost())).toBe(THE_NIGHT_THE_CARD_NAMES);
    expect(lastUsableDate(theNightAfter)).toBe(THE_NIGHT_AFTER);

    expect(supersededWeatherTasks(twoBeds(), [openFrost()], [theNightAfter], silent)).toEqual([]);
    expect(await releasedOver(twoBeds(), [openFrost()], [theNightAfter], silent)).toStrictEqual([
      theNightAfter,
    ]);
  });

  it('replaces that card where the night it names was answered', async () => {
    // The control, so the claim above is the guard holding rather than the
    // pairing having gone blind: the same card and the same fresher candidate
    // over a week that answers really is a supersession, and the replacement
    // goes out against a card that is no longer in the open set.
    const theNightAfter = freshFrost({ window_end: SATURDAY_NIGHT_ENDS });

    expect(
      supersededWeatherTasks(twoBeds(), [openFrost()], [theNightAfter], THE_WEEK),
    ).toHaveLength(1);
    expect(await releasedOver(twoBeds(), [openFrost()], [theNightAfter], THE_WEEK)).toStrictEqual([
      theNightAfter,
    ]);
  });
});

describe('supersessionsHonoured', () => {
  it('keeps a retirement whose replacement really came out', () => {
    const nearer = freshFrost({ window_end: THURSDAY_NIGHT_ENDS });
    const proposed = supersededWeatherTasks(twoBeds(), [openFrost()], [nearer], THE_WEEK);

    expect(supersessionsHonoured(twoBeds(), proposed, [nearer])).toEqual(proposed);
  });

  it('drops a retirement whose replacement never landed', () => {
    // The gardener must never hold two cards about one night, and never fewer
    // than one. A replacement the validator refused or a promotion lost leaves
    // the stale card standing, because a card naming the wrong night is worth
    // more than no card at all on the night the plants die.
    const nearer = freshFrost({ window_end: THURSDAY_NIGHT_ENDS });
    const proposed = supersededWeatherTasks(twoBeds(), [openFrost()], [nearer], THE_WEEK);

    expect(proposed).toHaveLength(1);
    expect(supersessionsHonoured(twoBeds(), proposed, [])).toEqual([]);
  });

  it('takes the neighbour in the same bed as the replacement it was promised', () => {
    // Paired the same way the retirement was decided, or a correction that moved
    // to the plant beside it would look like a replacement that never landed.
    const neighbour = freshFrost({ planting_id: 'planting-2', window_end: THURSDAY_NIGHT_ENDS });
    const proposed = supersededWeatherTasks(twoBeds(), [openFrost()], [neighbour], THE_WEEK);

    expect(proposed).toHaveLength(1);
    expect(supersessionsHonoured(twoBeds(), proposed, [neighbour])).toEqual(proposed);
  });

  it("does not take another bed's card as the replacement", () => {
    const nearer = freshFrost({ window_end: THURSDAY_NIGHT_ENDS });
    const proposed = supersededWeatherTasks(twoBeds(), [openFrost()], [nearer], THE_WEEK);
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
  ): ForecastReading {
    const overrides: Partial<FrostAnsweredDay>[] = dates.map((date) =>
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
      from: RAISED_ON,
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
      from: REBUILT_FROM,
      carried: raisedOn === undefined ? [] : [raisedOn],
    });

    // Never fewer than one, and never two: the stale card is named for the
    // caller to drop, and the day carries the correction on its own.
    expect(rebuilt.withdrawn).toEqual([stale[0]?.id]);
    const fresh = frostCardsOn(rebuilt, REBUILT_FROM);
    expect(fresh).toHaveLength(1);
    expect(fresh[0]?.planting_id).toBe('cabbage-one');
    expect(fresh[0]?.urgency).toBe(5);
  });
});

/**
 * The same judgement, over the other weather interrupt.
 *
 * `heat.protect` was outside the supersession until 29 August 2026, so the two
 * things that move under an open heat card both went unsaid. The spell can
 * lengthen or shorten, which moves the day the cloth is asked to stand until;
 * and the run can close on the gardener, which is what moves the card from the
 * digest onto the one channel that breaks through. Neither reached them: the
 * stale card stood, `rejectForDuplicate` refused the correction against it, and
 * the gardener read the first shape the spell ever had for the whole of it.
 *
 * The pairing is the crop in its container rather than the plant, which is what
 * `JOB_SUBJECT_BY_FAMILY` already says of this family: one sheet of cloth over
 * one bed of one crop is one job.
 */
describe('a heat card whose spell moved under it', () => {
  /** The bed the cloth goes over. */
  const BED = 'bed';

  /** The last hot day of the spell the open card stands for. */
  const SPELL_ENDS = new Date('2027-04-20T00:00:00.000Z');

  /** One day further, which is what a longer spell hands over. */
  const LONGER_SPELL_ENDS = new Date('2027-04-21T00:00:00.000Z');

  /** One bed of two crops, so a proposal about the neighbour is a different job. */
  function oneBed(): GardenSpace {
    return outdoorSpaceNamed('space-1', [
      planting({ id: 'radish-one', crop_slug: 'radish', container_id: BED }),
      planting({ id: 'radish-two', crop_slug: 'radish', container_id: BED }),
      planting({ id: 'lettuce-one', crop_slug: 'lettuce', container_id: BED }),
    ]);
  }

  /** The open heat card, at the approaching band's own urgency. */
  function openHeat(overrides: Partial<Task> = {}): Task {
    return {
      ...openFrost(),
      id: 'task-heat',
      planting_id: 'radish-one',
      template_id: 'heat.protect.bolt',
      headline: 'Shade the radish',
      urgency: 4,
      window_end: SPELL_ENDS,
      ...overrides,
    };
  }

  /** Today's proposal for the same crop in the same bed. */
  function freshHeat(overrides: Partial<TaskCandidate> = {}): TaskCandidate {
    return {
      ...freshFrost(),
      id: 'candidate-heat',
      planting_id: 'radish-one',
      family: 'heat.protect',
      rule_id: 'heat.protect.run',
      template_id: 'heat.protect.bolt',
      urgency: 4,
      window_end: SPELL_ENDS,
      ...overrides,
    };
  }

  it('leaves a card that still stands for the same spell at the same band', () => {
    expect(supersededWeatherTasks(oneBed(), [openHeat()], [freshHeat()], THE_WEEK)).toEqual([]);
  });

  it('retires a card whose spell now runs a day longer', () => {
    // The cloth is asked to stand until the heat breaks, so the day the spell
    // ends on is what the card is about.
    const longer = freshHeat({ window_end: LONGER_SPELL_ENDS });
    expect(supersededWeatherTasks(oneBed(), [openHeat()], [longer], THE_WEEK)).toHaveLength(1);
  });

  it('retires a card whose run closed on the gardener', () => {
    // Urgency is the faithful image of how far out the run starts, and it is
    // what decides whether the message breaks through.
    const imminent = freshHeat({ urgency: 5 });
    expect(supersededWeatherTasks(oneBed(), [openHeat()], [imminent], THE_WEEK)).toHaveLength(1);
  });

  it('pairs on the crop in the container rather than on the plant', () => {
    // Two sowings of one crop in one bed are one sheet of cloth, so a proposal
    // naming the second of them is the same job.
    const neighbour = freshHeat({ planting_id: 'radish-two', urgency: 5 });
    expect(supersededWeatherTasks(oneBed(), [openHeat()], [neighbour], THE_WEEK)).toHaveLength(1);
  });

  it('does not take another crop in the same bed as the same job', () => {
    // The card states the crop's own onset temperature and the depth of relief
    // its record asks for, so one card cannot speak for two crops.
    const otherCrop = freshHeat({ planting_id: 'lettuce-one', urgency: 5 });
    expect(supersededWeatherTasks(oneBed(), [openHeat()], [otherCrop], THE_WEEK)).toEqual([]);
  });
});

/**
 * The same move, walked by the engine rather than handed to it.
 *
 * The forecast said the hot weather would hold for six days and it breaks after
 * three. Shade cloth stands until the heat breaks, so the card the gardener is
 * holding is a claim about a spell rather than about a morning, and it has to
 * follow the spell: the day the cloth is asked to stand until moves, and the run
 * length the card states in its own sentence moves with it. Until 29 August 2026
 * neither could reach them, and the gardener read the first shape the spell ever
 * had for the whole of it.
 */
describe('a heat spell that broke earlier than the forecast said', () => {
  /** The day the first plan raised its card, and the day the rebuild starts from. */
  const RAISED_ON = '2027-04-15';
  const REBUILT_FROM = '2027-04-16';

  let crops: Awaited<ReturnType<typeof realCrops>>;

  beforeAll(async () => {
    crops = await realCrops();
  });

  /** One outdoor bed with one radish standing at a stage its record puts at risk. */
  function bed(): readonly GardenSpace[] {
    return [
      outdoorSpaceNamed('space-one', [
        planting({
          id: 'radish-one',
          crop_slug: 'radish',
          status: 'active',
          current_stage_key: 'vegetative',
          stage_entered_on: '2027-04-10',
          started_on: '2027-04-05',
          raised_under_cover: false,
        }),
      ]),
    ];
  }

  /** Comfortably above the radish record's own onset, which is 26.7 C. */
  const HOT_C = 30;

  /** The same days, with a hot spell in them between two stated days. */
  function withHeat(dates: readonly string[], from: string, to: string): ForecastReading {
    const overrides: Partial<FrostAnsweredDay>[] = dates.map((date) =>
      date >= from && date <= to ? { temperature_max_c: HOT_C } : {},
    );
    return forecastFrom(dates, overrides);
  }

  /** Every heat card one day of a plan released. */
  function heatCardsOn(season: ReturnType<typeof replaySeason>, date: string) {
    return (
      season.days
        .find((day) => day.date === date)
        ?.released.filter((candidate) => candidate.family === 'heat.protect') ?? []
    );
  }

  it('replaces the card, and the fresh one stands for the spell that is really coming', () => {
    const stored = replaySeason({
      spaces: bed(),
      crops,
      climate: MINNEAPOLIS,
      forecast: withHeat(APRIL_DATES, '2027-04-16', '2027-04-21'),
      from: RAISED_ON,
    });
    const raisedOn = stored.days.find((day) => day.date === RAISED_ON);
    const stale = heatCardsOn(stored, RAISED_ON);
    expect(stale).toHaveLength(1);
    expect(stale[0]?.slot_values['run_days']).toBe(6);
    expect(stale[0]?.window_end.toISOString()).toBe('2027-04-22T00:00:00.000Z');

    const rebuilt = replaySeason({
      spaces: bed(),
      crops,
      climate: MINNEAPOLIS,
      forecast: withHeat(APRIL_DATES.slice(1), '2027-04-16', '2027-04-18'),
      from: REBUILT_FROM,
      carried: raisedOn === undefined ? [] : [raisedOn],
    });

    // Never fewer than one, and never two.
    expect(rebuilt.withdrawn).toEqual([stale[0]?.id]);
    const fresh = heatCardsOn(rebuilt, REBUILT_FROM);
    expect(fresh).toHaveLength(1);
    // The day the cloth is asked to stand until has moved back three days, and
    // the sentence the gardener reads has moved with it.
    expect(fresh[0]?.window_end.toISOString()).toBe('2027-04-19T00:00:00.000Z');
    expect(fresh[0]?.slot_values['run_days']).toBe(3);
    // The band is unchanged, so nothing here rests on the urgency moving.
    expect(fresh[0]?.urgency).toBe(stale[0]?.urgency);
  });
});
