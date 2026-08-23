import {
  defaultUnitPreferences,
  differenceInDays,
  formatIsoDate,
  parseIsoDate,
  type Forecast,
  type HeldNote,
  type Justification,
  type Task,
  type TaskCandidate,
  type StageKey,
  type UnitPreferences,
  type Urgency,
} from '@trellis/domain';
import { frostNightPhrase, OBSERVATION_TEMPLATE_BY_STAGE, synthesise } from '@trellis/task-engine';

import { loadSeason, type Season } from './season';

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

/**
 * A container label carries no article of its own.
 *
 * Every template that names one writes "the {container_label}", and every
 * curated label in `data/fixtures` is that shape: "back raised bed", "grow bags
 * by the fence", "pots on the bench". One here read "the two pots" until 16
 * August 2026, which drew "in the the two pots" in the visual harness's own
 * pictures of the frost card and the confirmation card.
 */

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

/** How likely the frost is on a hand-built frost job. Nothing under test reads it. */
const FROST_PROBABILITY_PERCENT = 70;

/**
 * How cold a hand-built frost job's forecast low is, in the Celsius every source
 * states one in. Below freezing, which is the whole of what makes it a frost.
 */
export const FROST_LOW_C = -2;

/** The last instant a window covers, which is the millisecond before it closes. */
const ONE_MILLISECOND = 1;

/**
 * The phrase a hand-built frost job names its own night with.
 *
 * Derived from the window rather than stated, because since 22 August 2026 the
 * engine closes a frost window at the end of the day the frost falls on, so the
 * window's own last day is that night. A fixture that stated the phrase could
 * say "tonight" over a bar reading two days left, which is the defect the
 * phrase was added to fix and which the visual harness drew.
 *
 * @param spec - The job, whose window supplies both ends.
 * @returns The phrase, in the shape `frostNightPhrase` writes it.
 */
function frostNightOf(spec: CandidateSpec): string {
  const opened = parseIsoDate(formatIsoDate(instantOf(spec.from)));
  const night = parseIsoDate(
    formatIsoDate(new Date(instantOf(spec.to).getTime() - ONE_MILLISECOND)),
  );
  return frostNightPhrase(differenceInDays(opened, night), night);
}

/**
 * The template a frost interrupt takes, which is the one job in the catalogue
 * that can state a figure below freezing.
 *
 * Its forecast low is the one slot a test sets, because that figure is what the
 * marking is decided on. The night comes from the window, for the reason above.
 *
 * @param spec - The job, which supplies the night.
 * @param lowC - Its forecast low, in Celsius.
 * @returns The template and the slot values that go with it.
 */
function frostTemplate(spec: CandidateSpec, lowC: number) {
  return {
    id: 'frost.protect.cover',
    family: 'frost.protect',
    slots: {
      plant_name: 'tomato',
      container_label: 'two pots on the bench',
      frost_night: frostNightOf(spec),
      frost_probability_percent: FROST_PROBABILITY_PERCENT,
      temperature_min: lowC,
    },
  } as const;
}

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
  /**
   * A frost interrupt with this forecast low, in the Celsius every source states
   * one in. Absent for every other kind of job.
   */
  readonly frostLowC?: number;
  /** What the job is about, which is what tells one job from another across days. */
  readonly planting?: string;
  /** Which space it belongs to, for the cases that hold more than one. */
  readonly space?: string;
  /**
   * The job this one asks about, which makes it a question rather than work.
   *
   * Its presence is what picks the `observe.confirm` template, because the family
   * and the reference are the same fact stated twice and a spec that could set
   * one without the other would let a test build a task the engine never could.
   */
  readonly asksAbout?: string;
  /**
   * The stage this job asks the gardener to look for, which makes it the
   * engine's other question.
   *
   * The stage is what picks the template, through the engine's own table, for
   * the reason `asksAbout` picks the one above: the two are the same fact and a
   * spec that could set one without the other would let a test build a task the
   * engine never could.
   */
  readonly asksAboutThePlant?: StageKey;
}

/**
 * The space a candidate belongs to unless a test says otherwise.
 *
 * The seeded season's own, because `seasonOf` below stands these candidates on
 * that season and three surfaces now resolve a job's space by identifier: the
 * detail view reads the crop record behind the planting, the diary says where
 * the work happened, and the garden draws it. A candidate naming a space the
 * season does not hold is a job in somebody else's garden, and each of the three
 * correctly says nothing about it.
 */
const SEEDED_SPACE_ID = loadSeason().spaces[0].id;

/** The question the engine asks about a job it heard nothing about. */
const QUESTION_TEMPLATE = {
  id: 'observe.confirm.missed_job',
  family: 'observe.confirm',
  slots: {
    job: 'water it',
    plant_name: 'tomato',
    container_label: 'two pots on the bench',
    closed_on: '2026-08-08',
  },
} as const;

/**
 * The question the engine asks about a plant, for the stage it is looking for.
 *
 * The prompt is the crop record's own, which is the contract the whole family
 * rests on: the rule carries the curated question with it and nothing writes a
 * second one. This is a fixture, so it states one rather than reading a record.
 */
function lookTemplate(stageKey: StageKey) {
  const id = OBSERVATION_TEMPLATE_BY_STAGE[stageKey];
  if (id === undefined) throw new Error(`Nothing asks about ${stageKey}.`);
  return {
    id,
    family: 'observe.confirm',
    slots: {
      plant_name: 'radish',
      container_label: 'grow bags',
      observation: 'Is the shoulder of a root showing at the soil surface?',
    },
  } as const;
}

/** Which template a spec asks for, and the slot values that go with it. */
function templateOf(spec: CandidateSpec) {
  if (spec.asksAboutThePlant !== undefined) return lookTemplate(spec.asksAboutThePlant);
  if (spec.asksAbout !== undefined) return QUESTION_TEMPLATE;
  if (spec.frostLowC !== undefined) return frostTemplate(spec, spec.frostLowC);
  return spec.weather === true ? WEATHER_TEMPLATE : ROUTINE_TEMPLATE;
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
  const template = templateOf(spec);
  return {
    id: spec.id,
    garden_space_id: spec.space ?? SEEDED_SPACE_ID,
    planting_id: spec.planting ?? `planting-${spec.id}`,
    subject_task_id: spec.asksAbout ?? null,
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

/** How many characters of an ISO instant are the calendar date. */
const ISO_DATE_LENGTH = 10;

/** The hour a test stands at when it wants a morning with the day still ahead of it. */
const MORNING_HOUR = 9;

/** The minute with it, so the instant is a time rather than an o'clock. */
const MORNING_MINUTE = 30;

/**
 * A morning on a given day, as the phone would read one.
 *
 * Built from local parts rather than from an ISO instant, and that is the whole
 * point of it. The app reads the wall clock as the gardener's own time of day,
 * so a fixture written as `2026-08-22T09:30:00.000Z` is not half past nine in
 * the garden, it is half past nine in Greenwich and half past six in the
 * evening in Seoul. A suite built that way answers a different question on
 * every machine it runs on, which is what happened here until 21 August 2026.
 *
 * @param date - The day, in `YYYY-MM-DD` form.
 * @returns Half past nine that morning, wherever the machine is standing.
 */
export function localMorningOf(date: string): Date {
  const [year = '', month = '', day = ''] = date.slice(0, ISO_DATE_LENGTH).split('-');
  return new Date(Number(year), Number(month) - 1, Number(day), MORNING_HOUR, MORNING_MINUTE, 0, 0);
}

/** The settings most of these tests read in. A gardener who reads metric and Celsius. */
export const METRIC: UnitPreferences = defaultUnitPreferences('DE');

/** The other gardener: feet and Fahrenheit, which is what the launch market defaults to. */
export const IMPERIAL: UnitPreferences = defaultUnitPreferences('US');

/**
 * One released task, which is a candidate that has been written out.
 *
 * @param spec - What the test cares about.
 * @param units - The settings the copy is written in. Metric and Celsius by default.
 * @returns The task.
 */
export function taskOf(spec: CandidateSpec, units: UnitPreferences = METRIC): Task {
  return synthesise(candidateOf(spec), instantOf(spec.from), units);
}

/**
 * One day of a hand-built season, in the shape a test states it in.
 *
 * The same idea as `CandidateSpec` above: a test says what it is about and the
 * helper builds the shape the app reads. A day that held nothing back is by far
 * the common case, so the held reasons default to none rather than being retyped
 * on every fixture, and a test that is about one states its own.
 *
 * The default is a real value and not a stand-in: a hand-built day releases
 * exactly the jobs the test names, so there is no rule behind it that declined.
 */
export interface DaySpec {
  /** The day, in `YYYY-MM-DD` form. */
  readonly date: string;
  /** The jobs released into it. */
  readonly released: readonly TaskCandidate[];
  /** What a rule declined to ask for, from the closed vocabulary. None by default. */
  readonly held?: readonly HeldNote[];
}

/**
 * A season with the given days on it, and a forecast that covers them.
 *
 * The spaces and the climate come from the seeded season, and `SEEDED_SPACE_ID`
 * above is what keeps a candidate inside one of them. The forecast is the
 * seeded one relabelled onto these days rather than carried across whole,
 * because the committed recording covers one week of one August and a hand-built
 * season names whatever days its own test needs. Carrying it across meant every
 * one of these seasons claimed weather for a week it had no plan for, and the
 * day's freshness band read that as the app knowing about today.
 *
 * The readings are one row copied, so nothing here is a claim about the weather
 * on those dates. A test that is about a reading builds its own forecast.
 *
 * @param days - The days, each with the candidates released into it.
 * @returns The season.
 */
export function seasonOf(days: readonly DaySpec[]): Season {
  const season = loadSeason();
  return {
    ...season,
    days: days.map((day) => ({ ...day, held: day.held ?? [] })),
    forecast: forecastOver(
      season,
      days.map((day) => day.date),
    ),
  };
}

/**
 * The seeded forecast relabelled onto the days named, in order.
 *
 * @param season - The season whose forecast rows are copied.
 * @param dates - The days to cover, in `YYYY-MM-DD` form.
 * @returns The forecast.
 * @throws {Error} When the seeded forecast carries no row to copy.
 */
export function forecastOver(season: Season, dates: readonly string[]): Forecast {
  const [row] = season.forecast.days;
  if (row === undefined) throw new Error('The seeded forecast carries no day to copy.');
  return { ...season.forecast, days: dates.map((date) => ({ ...row, date })) };
}
