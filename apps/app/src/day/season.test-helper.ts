import {
  defaultUnitPreferences,
  type Justification,
  type Task,
  type TaskCandidate,
  type UnitPreferences,
  type Urgency,
} from '@trellis/domain';
import { synthesise } from '@trellis/task-engine';

import { loadSeason, type Season, type SeededDay } from './season';

/**
 * Hand-built seasons, for the rules that must hold on any season rather than on
 * this week's seeded one.
 *
 * The cap, the order and the counted line are the three behaviours the design
 * system states outright, so they are tested against seasons written to exercise
 * them. The seeded season is real data and it moves whenever the fixture or the
 * recording moves; a test that depended on it holding five overlapping jobs
 * would be testing the fixture.
 */

/** A justification good enough to carry a candidate. Nothing under test reads it. */
const JUSTIFICATION: Justification = {
  crop_fields: [],
  crop_version: 1,
  weather_rows: [],
  observations: [],
  precondition: 'The test says so.',
};

/** The template a routine job takes: two plain slots and no measurement. */
const ROUTINE_TEMPLATE = {
  id: 'support.stake',
  family: 'support',
  slots: { plant_name: 'tomato', support_kind: 'cane' },
} as const;

/** The template a weather-forced job takes, which is a real heat interrupt. */
const WEATHER_TEMPLATE = {
  id: 'heat.protect.bolt',
  family: 'heat.protect',
  slots: {
    plant_name: 'radish',
    container_label: 'grow bags',
    run_days: 3,
    peak_temperature: 33,
    onset_temperature: 27,
    relief_steps: 'Shade them through the afternoon.',
  },
} as const;

/** What a test says about one job. Everything else is filled in. */
export interface CandidateSpec {
  readonly id: string;
  /** When the window opens: a `YYYY-MM-DD` day, or a whole ISO instant. */
  readonly from: string;
  /** When it closes, exclusive, in either form. */
  readonly to: string;
  readonly urgency?: Urgency;
  /** True for a job the weather forces, which outranks everything else. */
  readonly weather?: boolean;
  /** What the job is about, which is what tells one job from another across days. */
  readonly planting?: string;
}

/**
 * The instant one edge of a window names.
 *
 * A bare day is that day's UTC midnight, which is where the engine places nearly
 * every window. A whole ISO instant is taken as written, which is what a test
 * needs to put a job past its own deadline inside the day it is being shown on.
 */
function instantOf(value: string): Date {
  return new Date(value.includes('T') ? value : `${value}T00:00:00.000Z`);
}

/**
 * One candidate, in the shape the generator produces.
 *
 * @param spec - What the test cares about.
 * @returns The candidate.
 */
export function candidateOf(spec: CandidateSpec): TaskCandidate {
  const template = spec.weather === true ? WEATHER_TEMPLATE : ROUTINE_TEMPLATE;
  return {
    id: spec.id,
    garden_space_id: 'space-test',
    planting_id: spec.planting ?? `planting-${spec.id}`,
    family: template.family,
    rule_id: 'rule.test',
    template_id: template.id,
    slot_values: template.slots,
    urgency: spec.urgency ?? 2,
    weather_dependent: spec.weather ?? false,
    window_start: instantOf(spec.from),
    window_end: instantOf(spec.to),
    justification: JUSTIFICATION,
  };
}

/** The settings most of these tests read in. A gardener who reads metric and Celsius. */
export const METRIC: UnitPreferences = defaultUnitPreferences('DE');

/**
 * One released task, which is a candidate that has been written out.
 *
 * @param spec - What the test cares about.
 * @returns The task.
 */
export function taskOf(spec: CandidateSpec): Task {
  return synthesise(candidateOf(spec), instantOf(spec.from), METRIC);
}

/**
 * A season with the given days on it.
 *
 * The space, the climate and the forecast come from the seeded season, because
 * nothing under test reads them and building a whole garden would be noise.
 *
 * @param days - The days, each with the candidates released into it.
 * @returns The season.
 */
export function seasonOf(days: readonly SeededDay[]): Season {
  return { ...loadSeason(), days };
}
