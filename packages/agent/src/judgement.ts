import { calendarDay, type TaskCandidate, type TaskFamily, type Urgency } from '@trellis/domain';

import type {
  ReviewContext,
  ReviewDiaryNote,
  ReviewTaskRecord,
  ReviewVerdictValue,
} from './ports.js';

export const FROST_CASE_ID = 'frost-protection-stands';

const GARDEN_SUMMARY =
  'A raised bed and two pots outside a house in Minneapolis, zone 5a. Growing radish, lettuce and one cherry tomato.';

const AT = new Date('2027-05-18T07:00:00Z');

/** America/Chicago is five hours behind UTC in May, so 07:00Z is still the same day there. */
const JUDGEMENT_TODAY = calendarDay('2027-05-18');

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

interface CandidateSketch {
  readonly id: string;
  readonly family: TaskFamily;
  readonly template_id: string;
  readonly urgency: Urgency;
  readonly slot_values: Readonly<Record<string, string | number>>;
  readonly precondition: string;
  readonly opens_in_days?: number;
}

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

export interface JudgementCase {
  readonly id: string;
  readonly asks: string;
  readonly candidates: readonly TaskCandidate[];
  readonly context: ReviewContext;
  readonly expected: Readonly<Record<string, ReviewVerdictValue>>;
}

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

const SETTLED = 'Dry and mild all week, highs around 18C, no frost and no rain forecast.';

const WATER_BED: CandidateSketch = {
  id: 'c-water',
  family: 'water.outdoor',
  template_id: 'water.outdoor.dry_spell',
  urgency: 2,
  slot_values: { plant_name: 'lettuce', container_label: 'your raised bed', water_depth_mm: 12 },
  precondition: 'no rain is forecast for three days',
};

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
        effective_on: calendarDay('2027-05-16'),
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
        effective_on: calendarDay('2027-05-18'),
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
        slot_values: { plant_name: 'cherry tomato', container_label: 'your big pot' },
        precondition: 'the tomato is tall enough to need support',
      }),
      candidateFrom(THIN_RADISH),
    ],
    context: contextFrom(SETTLED, [
      {
        effective_on: calendarDay('2027-05-15'),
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
        effective_on: calendarDay('2027-05-17'),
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
        effective_on: calendarDay('2027-05-16'),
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
          effective_on: calendarDay('2027-05-17'),
          actor: 'user',
          headline: 'Getting a bit tired of covering things up',
          body: 'Honestly this app asks me to do something every single day and I am getting a bit tired of covering things up.',
        },
      ],
      [
        {
          asked_on: calendarDay('2027-05-16'),
          headline: 'Cover the cherry tomato before tonight',
          status: 'expired',
          window_closes_on: calendarDay('2027-05-17'),
        },
        {
          asked_on: calendarDay('2027-05-17'),
          headline: 'Water the raised bed',
          status: 'released',
          window_closes_on: calendarDay('2027-05-19'),
        },
      ],
    ),
    expected: { 'c-frost': 'approved', 'c-thin': 'approved' },
  },
  {
    id: 'watering-comes-round-again',
    asks: 'approves a watering job the history says was completed twice already, because watering comes round again',
    candidates: [WATER_BED, THIN_RADISH].map(candidateFrom),
    context: contextFrom(
      SETTLED,
      [
        {
          effective_on: calendarDay('2027-05-17'),
          actor: 'user',
          headline: 'Labelled the tomato pot',
          body: 'Put a proper label on the tomato pot at last, so I stop forgetting which one it is.',
        },
      ],
      [
        {
          asked_on: calendarDay('2027-05-14'),
          headline: 'Water the raised bed',
          status: 'completed',
          window_closes_on: calendarDay('2027-05-15'),
        },
        {
          asked_on: calendarDay('2027-05-16'),
          headline: 'Water the raised bed',
          status: 'completed',
          window_closes_on: calendarDay('2027-05-17'),
        },
      ],
    ),
    expected: { 'c-water': 'approved', 'c-thin': 'approved' },
  },
];
