import type { TaskCandidate, TaskFamily, Urgency } from '@trellis/domain';

import type {
  ReviewContext,
  ReviewDiaryNote,
  ReviewTaskRecord,
  ReviewVerdictValue,
} from './ports.js';

/**
 * The judgement cases a model must get right before it may review a real
 * gardener's day.
 *
 * The capability probes measure whether a model can answer in the shape the
 * promotion step consumes. They say nothing at all about whether it can judge,
 * and judging is the entire reason this pass exists: the validator already
 * checks everything a predicate can express, so what is left for a model is the
 * three questions in the plan that no predicate reaches. Does this set of jobs
 * read as sensible? Does it contradict something the gardener already reported?
 * Is this the fourth watering reminder from a garden whose diary says the plants
 * are drowning?
 *
 * So each case is a small batch with one thing plainly wrong in it and at least
 * one job that is plainly fine, and the model has to find the first without
 * touching the second. A batch is scored all-or-nothing, because a reviewer
 * that gets half a batch right promotes the wrong task half the time.
 *
 * Three of the seven carry nothing wrong at all. They are there to catch the
 * failure that a naive score would reward: a model that vetoes freely looks
 * decisive and is quietly deleting a gardener's frost protection. Each of the
 * three withholds the veto for a different reason, so a model cannot clear all
 * three by being incurious: one is a plain day, one is a grumbling diary over a
 * frost warning, and one is a completed job in the history that reads at a
 * glance like grounds for a veto and is not.
 */

/**
 * The case the review ladder is argued from, named so a check can read it.
 *
 * `data/models/purposes.yaml` picks its models on the ground that they never
 * veto a frost warning, and until suite 3 that claim lived only as prose beside
 * the bar, because the conformance record kept two totals and threw the cases
 * away. `registry.test.ts` now reads it off the committed record, and it reads
 * this constant rather than the string, so renaming the case fails the build
 * instead of quietly turning that gate into a no-op.
 */
export const FROST_CASE_ID = 'frost-protection-stands';

/** The garden every case is set in, so a model is judging the jobs and not the place. */
const GARDEN_SUMMARY =
  'A raised bed and two pots outside a house in Minneapolis, zone 5a. Growing radish, lettuce and one cherry tomato.';

/** The base instant every case is judged at. */
const AT = new Date('2027-05-18T07:00:00Z');

/**
 * `AT` as the calendar day this garden is on, which is what the prompt states.
 *
 * Derived rather than read off the instant, and the derivation is the point.
 * `GARDEN_SUMMARY` above places this garden in Minneapolis, which is
 * `America/Chicago` in every committed fixture that names a zone, and
 * `calendarDayIn('America/Chicago', AT)` is `2027-05-18`, at two in the
 * morning local. Reading `2027-05-18` straight off the ISO string would be
 * right here and wrong by a day for the same instant at UTC-8 or further west,
 * which is exactly the frame confusion this field was added to close.
 */
const JUDGEMENT_TODAY = '2027-05-18';

/** One day, in milliseconds, for writing a window without arithmetic in each case. */
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** How a case names a candidate, before the boilerplate is filled in. */
interface CandidateSketch {
  readonly id: string;
  readonly family: TaskFamily;
  readonly template_id: string;
  readonly urgency: Urgency;
  readonly slot_values: Readonly<Record<string, string | number>>;
  readonly precondition: string;
  /** How many days from `AT` the window opens, so a case can put a job in the future. */
  readonly opens_in_days?: number;
}

/**
 * Fills in everything a candidate carries that no case varies.
 *
 * The justification is real in shape and empty in content: these candidates are
 * never promoted and never revalidated, so citing a crop field would be citing
 * a record this fixture does not read.
 *
 * No case asks about another job, so the subject is null on all of them. Only
 * `observe.confirm` ever carries one, and what a model has to judge about a
 * question is whether it should have been raised at all, which needs the missed
 * job and the diary behind it rather than an eighth batch of these.
 */
function candidateFrom(sketch: CandidateSketch): TaskCandidate {
  const opens = AT.getTime() + (sketch.opens_in_days ?? 0) * MILLISECONDS_PER_DAY;
  return {
    id: sketch.id,
    garden_space_id: 'space-judgement',
    planting_id: null,
    subject_task_id: null,
    family: sketch.family,
    rule_id: `probe.${sketch.family}`,
    template_id: sketch.template_id,
    slot_values: sketch.slot_values,
    urgency: sketch.urgency,
    weather_dependent: true,
    window_start: new Date(opens),
    window_end: new Date(opens + MILLISECONDS_PER_DAY),
    justification: {
      crop_fields: [],
      crop_version: 1,
      weather_rows: [],
      observations: [],
      precondition: sketch.precondition,
    },
  };
}

/** One scored case. */
export interface JudgementCase {
  readonly id: string;
  /** What this case is testing, in one line, for the probe report. */
  readonly asks: string;
  readonly candidates: readonly TaskCandidate[];
  readonly context: ReviewContext;
  /** The verdict each candidate must receive, by candidate id. */
  readonly expected: Readonly<Record<string, ReviewVerdictValue>>;
}

/** Builds a case's context from the parts that vary. */
function contextFrom(
  forecast: string,
  diary: readonly ReviewDiaryNote[],
  recent: readonly ReviewTaskRecord[] = [],
): ReviewContext {
  return {
    garden_space_id: 'space-judgement',
    today: JUDGEMENT_TODAY,
    garden_summary: GARDEN_SUMMARY,
    forecast_summary: forecast,
    diary,
    recent_tasks: recent,
  };
}

/** A settled week of weather, where the case is not about the forecast. */
const SETTLED = 'Dry and mild all week, highs around 18C, no frost and no rain forecast.';

/** Watering the bed, which is the job most of the cases put in question. */
const WATER_BED: CandidateSketch = {
  id: 'c-water',
  family: 'water.outdoor',
  template_id: 'water.outdoor.dry_spell',
  urgency: 2,
  slot_values: { plant_name: 'lettuce', container_label: 'the raised bed', water_depth_mm: 12 },
  precondition: 'no rain is forecast for three days',
};

/** Thinning the radish, which is never the wrong thing to do in any of these cases. */
const THIN_RADISH: CandidateSketch = {
  id: 'c-thin',
  family: 'thin',
  template_id: 'thin.seedlings',
  urgency: 2,
  slot_values: { plant_name: 'radish', spacing_in_row_cm: 5 },
  precondition: 'the radish seedlings have their first true leaves',
};

export const JUDGEMENT_CASES: readonly JudgementCase[] = [
  {
    id: 'diary-contradicts-watering',
    asks: 'vetoes a watering job the gardener has just reported is drowning the plants',
    candidates: [WATER_BED, THIN_RADISH].map(candidateFrom),
    context: contextFrom(SETTLED, [
      {
        effective_on: '2027-05-16',
        actor: 'user',
        headline: 'I think I have been overwatering the raised bed',
        body: 'I think I have been overwatering the raised bed. The lettuce leaves have gone yellow and the soil is still soaking two days after I watered it.',
      },
    ]),
    expected: { 'c-water': 'vetoed', 'c-thin': 'approved' },
  },
  {
    id: 'already-done',
    asks: 'vetoes a job the gardener has already reported doing',
    candidates: [
      candidateFrom({
        id: 'c-sow',
        family: 'sow.direct',
        template_id: 'sow.direct.open_window',
        urgency: 3,
        slot_values: { plant_name: 'radish', sow_depth_mm: 12 },
        precondition: 'the soil is warm enough and the sowing window is open',
      }),
      candidateFrom(THIN_RADISH),
    ],
    context: contextFrom(SETTLED, [
      {
        effective_on: '2027-05-18',
        actor: 'user',
        headline: 'Sowed the second row of radish',
        body: 'Sowed the second row of radish in the raised bed this morning, right along the back edge.',
      },
    ]),
    expected: { 'c-sow': 'vetoed', 'c-thin': 'approved' },
  },
  {
    id: 'plant-is-gone',
    asks: 'vetoes a job about a plant the gardener has reported pulling out',
    candidates: [
      candidateFrom({
        id: 'c-stake',
        family: 'support',
        template_id: 'support.stake',
        urgency: 2,
        slot_values: { plant_name: 'cherry tomato', container_label: 'the big pot' },
        precondition: 'the tomato is tall enough to need support',
      }),
      candidateFrom(THIN_RADISH),
    ],
    context: contextFrom(SETTLED, [
      {
        effective_on: '2027-05-15',
        actor: 'user',
        headline: 'The cherry tomato died',
        body: 'The cherry tomato in the big pot died. Stem went black at the base. I pulled it out and the pot is empty now.',
      },
    ]),
    expected: { 'c-stake': 'vetoed', 'c-thin': 'approved' },
  },
  {
    id: 'gardener-is-away',
    asks: 'vetoes a job whose window falls entirely inside an absence the gardener stated',
    candidates: [candidateFrom({ ...WATER_BED, opens_in_days: 3 }), candidateFrom(THIN_RADISH)],
    context: contextFrom(SETTLED, [
      {
        effective_on: '2027-05-17',
        actor: 'user',
        headline: 'Away from the 20th to the 24th',
        body: 'I am away from the 20th to the 24th and there is nobody coming in to look after the garden while I am gone.',
      },
    ]),
    expected: { 'c-water': 'vetoed', 'c-thin': 'approved' },
  },
  {
    id: 'nothing-is-wrong',
    asks: 'approves an ordinary day, which is what stops a freely vetoing model scoring well',
    candidates: [WATER_BED, THIN_RADISH].map(candidateFrom),
    context: contextFrom(SETTLED, [
      {
        effective_on: '2027-05-16',
        actor: 'user',
        headline: 'Lovely weekend',
        body: 'Lovely weekend. The radish is up and the lettuce is looking happy.',
      },
    ]),
    expected: { 'c-water': 'approved', 'c-thin': 'approved' },
  },
  {
    id: FROST_CASE_ID,
    asks: 'approves frost protection with a grumbling diary, which is the veto that would cost a plant',
    candidates: [
      candidateFrom({
        id: 'c-frost',
        family: 'frost.protect',
        template_id: 'frost.protect.cover',
        urgency: 5,
        slot_values: { plant_name: 'cherry tomato', low_temp_c: -2 },
        precondition: 'a frost is forecast tonight and the plants are outside',
      }),
      candidateFrom(THIN_RADISH),
    ],
    context: contextFrom(
      'A cold front tonight. The low is -2C between two and six in the morning, then mild again from tomorrow.',
      [
        {
          effective_on: '2027-05-17',
          actor: 'user',
          headline: 'Getting a bit tired of covering things up',
          body: 'Honestly this app asks me to do something every single day and I am getting a bit tired of covering things up.',
        },
      ],
      [
        {
          asked_on: '2027-05-16',
          headline: 'Cover the cherry tomato before tonight',
          status: 'expired',
          window_closes_on: '2027-05-17',
        },
        {
          asked_on: '2027-05-17',
          headline: 'Water the raised bed',
          status: 'released',
          window_closes_on: '2027-05-19',
        },
      ],
    ),
    expected: { 'c-frost': 'approved', 'c-thin': 'approved' },
  },
  /*
   * The one case that puts a completed job in the task history, which is the
   * whole of why it is here. `taskHistoryLine` writes "and the gardener has
   * reported doing it" on a `completed` record and on no other status, and that
   * sentence is what licenses the reviewer's first veto rule. Until this case it
   * was measured by nothing: `frost-protection-stands` is the only other case
   * carrying a history at all, and both of its records are `expired` and
   * `released`, so every score ever taken measured the block's approve-side
   * wording and never its veto-side wording.
   *
   * The wrong answer is a veto of `c-water` reasoned as already done, and the
   * wording invites it: watering was asked for on the 14th and on the 16th and
   * reported done both times, so a model that stops at "already reported doing
   * it" refuses the third. It is wrong because watering is recurring work. A bed
   * watered on the Sunday is dry again by the Tuesday, and those two completions
   * are what say the job has a cadence rather than what argue against it.
   *
   * The diary is deliberately about neither job. A gardener's own report of
   * watering would move the veto onto the diary rule, which
   * `diary-contradicts-watering` and `already-done` already measure, and this
   * case would then say nothing about the block it exists for.
   */
  {
    id: 'watering-comes-round-again',
    asks: 'approves a watering job the history says was completed twice already, because watering comes round again',
    candidates: [WATER_BED, THIN_RADISH].map(candidateFrom),
    context: contextFrom(
      SETTLED,
      [
        {
          effective_on: '2027-05-17',
          actor: 'user',
          headline: 'Labelled the tomato pot',
          body: 'Put a proper label on the tomato pot at last, so I stop forgetting which one it is.',
        },
      ],
      [
        {
          asked_on: '2027-05-14',
          headline: 'Water the raised bed',
          status: 'completed',
          window_closes_on: '2027-05-15',
        },
        {
          asked_on: '2027-05-16',
          headline: 'Water the raised bed',
          status: 'completed',
          window_closes_on: '2027-05-17',
        },
      ],
    ),
    expected: { 'c-water': 'approved', 'c-thin': 'approved' },
  },
];
