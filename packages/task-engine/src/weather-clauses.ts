import { facesTheOutdoorNight, standsInTheOutdoorForecast } from '@trellis/domain';
import type { Exposure, ForecastDay, TaskFamily } from '@trellis/domain';

/**
 * The weather statements this engine can prove, and the sentences they are
 * written as.
 *
 * The connective clause at the top of a job is the one string a model is ever
 * allowed to put in front of a gardener, and until this catalogue existed the
 * model wrote it as free prose. Every gate on it was a gate on form: no slot it
 * was not given, no figure it typed itself, no folk measure, no hardcoded unit,
 * nothing over the card body's cap. None of them read the forecast back and
 * asked whether the sentence was true of it, so "the ground has stayed dry for
 * a week" passed all five on a week that recorded rain.
 *
 * So the model no longer writes the sentence. This file writes it, the engine
 * proves it against the forecast days the job's own window covers, and the
 * model's whole freedom is choosing which of the proven sentences best explains
 * the job. A sentence a gardener reads is therefore this product's own, and its
 * truth is arithmetic over the forecast rather than a judgement anybody has to
 * make about prose.
 *
 * **Every condition here is a statement the forecast settles on its own terms,
 * with no threshold this repository invented.** A frost band is derived in one
 * place from the probability and is read as it stands; rain is rain where the
 * source published any depth at all; and the drying statement is the source's
 * own reference evapotranspiration read against the source's own precipitation,
 * which `forecastDaySchema` says in as many words is why both are carried in
 * the same unit. A statement that needed a number chosen here would be a
 * synthesised fact wearing a proof, which is the defect this catalogue exists
 * to close rather than a shape it may take.
 *
 * **Being true of the garden is not enough, and four more gates say so.** A
 * sentence is offered only where the forecast reached the whole of the window
 * it names, only where the window really has the run of days the sentence's own
 * wording names, only where the weather it reads is the weather the job's own
 * act is carried out in, and only where it argues for that job rather than
 * against it. Each of the four is a property recorded on the statement and read
 * by `establishedWeatherClauses`, so the guarantee is arithmetic here rather
 * than a line in a prompt asking a model to be careful.
 *
 * **The wording gate is what a short window costs, and it costs most of this
 * catalogue.** A watering window is exactly twenty-four hours and so is a day
 * of the hardening-off run, and three of the four sentences below are written
 * as a stretch between now and the last day to do the job. So neither family
 * may be offered anything at all, which leaves `no_rain_in_the_window` and
 * `the_window_dries_the_ground` with no job left to argue for: the two
 * waterings are the only templates either of them names. Withholding is the
 * answer here rather than narrower wording because the sentences a gardener
 * reads are the design system's to write, and
 * `docs/design-requests/2026-09-12-the-four-sentences-a-model-chooses-between.md`
 * is where a wording that a one-day window could keep is asked for.
 *
 * **What a sentence is proved over is the days its own wording names, and that
 * is not always the whole window.** Two of the four say "before the last day to
 * do this", and this repository settled on 22 August 2026 that `before` reads
 * exclusively and that what cannot stand is `before` over a day that is itself
 * usable. So those two are read over the window minus its last day, and on a
 * one-day window that is no days at all, which is a second reason neither of
 * them can be offered there.
 *
 * The catalogue is deliberately short. What makes a clause worth offering is
 * that it is true and that it argues for the job, and the ten templates
 * carrying a writable clause are two direct sowings, four hardening-off days,
 * two plantings out and two waterings; no safety-critical template declares a
 * writable slot at all, which is why nothing here states that frost is coming.
 * `sow.indoor.open_window` used to make eleven and no longer declares one: the
 * act is a tray under a cover, so no statement in this catalogue could ever be
 * true of it, and the declaration bought a billed model call whose answer was
 * the template's own sentence either way.
 */

/**
 * Whether a prefix of the window can settle a statement, or every day bears on it.
 *
 * The live forecast reaches `FORECAST_HORIZON_DAYS` and a `sow.direct` window
 * reaches three weeks, so the days a job hands over are routinely a prefix of
 * the window its sentence names. A universal claim and a sum are both false of
 * the whole window when read off a prefix of it, which is the same establishing
 * by absence the empty-day gate refuses, applied to a partial window instead of
 * an empty one. An existential claim is not: rain in the first three days of a
 * three-week window really is rain before that window closes, so it survives a
 * forecast that stops short.
 */
export type StatementReach = 'one_day_settles_it' | 'every_day_bears_on_it';

/**
 * Which of the forecast's two weathers a statement reads.
 *
 * The same split the generator draws between `standsInTheForecast` and
 * `facesTheNight`, and for the same physics: by day a closed house runs hotter
 * than the air outside by an amount nothing here knows and no rain lands inside
 * it, so a statement about rain or evaporation is not true of a job carried out
 * under a roof. By dawn that house has lost its heat to a clear sky, so a
 * statement about frost is true of it.
 */
export type StatementWeather = 'the_days_own_weather' | 'the_nights_minimum';

/**
 * What the sentence's own wording tells a gardener it covers.
 *
 * Deliberately not `reach`, although the two agree across the catalogue as it
 * stands. `reach` is about what proves a statement and this is about what
 * reading it promises, and they are different questions: a claim one day
 * settles could still be written as a run of days, and on the day somebody
 * writes one the proof would wave it through while the sentence went on naming
 * days the window does not have. Recording the wording separately is what makes
 * a fifth statement declare the answer rather than inherit one.
 *
 * "No rain at all is forecast between now and the last day to do this." names a
 * stretch outright. A watering window is exactly twenty-four hours, so on a day
 * the forecast holds six millimetres for tomorrow that sentence is read as
 * covering tomorrow and is false. It is worse than a bare falsehood, because it
 * replaces the template's own curated sentence, which carries the real rainfall
 * figure: the gardener loses the six millimetres and gains an untruth in one
 * move. Silence is the right answer wherever the truthful sentence cannot be
 * made.
 */
export type StatementWording = 'spans_a_run_of_days' | 'stands_on_one_day';

/**
 * Which days of the window the sentence's own wording is a claim about.
 *
 * Two of the four sentences below say "before the last day to do this", and
 * this repository has already settled what `before` means: the design request
 * `docs/design-requests/2026-08-22-a-weather-deadline-that-reads-inclusively.md`
 * was raised and answered on 22 August 2026 with "`before` reads exclusively"
 * and "what cannot stand is `before` over a day that is itself usable", and the
 * app acted on it, which is why `deadlineKicker` writes "up to" rather than
 * "before" over a deadline day a gardener can still work on.
 *
 * So a sentence carrying that construction is proved over the window minus its
 * last day, and never over the last day it excludes in words. Read the whole
 * window instead and "Rain is forecast before the last day to do this." is
 * established on a seven-day sowing window whose only rain falls on the seventh
 * day, which is the one day the sentence says the rain does not fall on.
 *
 * Declared rather than derived from the clause text, because a sentence is
 * prose and a proof set is arithmetic, and a fifth statement has to say which
 * of the two it takes rather than have it guessed from its wording.
 */
export type StatementProofDays = 'the_whole_window' | 'the_days_before_the_last';

/** One statement, and the sentence the product states it as. */
export interface WeatherStatement {
  /** What the statement is, for the catalogue's own tests and nothing else. */
  readonly id: string;
  /**
   * Whether the forecast days this statement is proved over bear it out.
   *
   * The days handed in are the ones `proves_over` names rather than everything
   * the forecast reached, so an entry never has to know which day of the window
   * its own wording excludes.
   *
   * Never asked of an empty run of days. A statement over no days at all would
   * be established by absence, which is exactly the synthesis this catalogue
   * refuses; `establishedWeatherClauses` holds that gate so no entry has to.
   */
  readonly holds: (days: readonly ForecastDay[]) => boolean;
  /**
   * The sentence, as a line of the catalogue rather than as finished prose.
   *
   * No entry names a slot, because a statement true of every job that gets
   * offered it cannot depend on one job's own figures. That also keeps every
   * entry safe to offer beside any template's own fallback clause, whose slots
   * are the one template's and not this catalogue's.
   */
  readonly clause: string;
  /** Whether a forecast that stops short of the window can still settle it. */
  readonly reach: StatementReach;
  /** What the wording promises, which a window of one day may not be able to keep. */
  readonly wording: StatementWording;
  /** Which days of the window the wording claims about, and so which prove it. */
  readonly proves_over: StatementProofDays;
  /** Which weather it reads, which says whose act it can be true of. */
  readonly reads: StatementWeather;
  /**
   * The templates this statement argues for, and no others.
   *
   * **Templates rather than families, because the family is the wrong grain and
   * the hardening-off run proves it.** Three of the four `harden_off` templates
   * end their act by bringing the plants back indoors, and only
   * `harden_off.overnight` leaves them out; a frost-free night is the reason
   * for that one job and for none of the other three, so a family-grained list
   * offered "No frost is in the forecast between now and the last day to do
   * this." as the stated reason for a one-hour shaded session in the afternoon.
   * A template is the grain a job is actually written at, so it is the grain
   * this question can be answered at.
   *
   * A list rather than a table over every template, because absence here
   * withholds: a template nobody has listed is offered nothing and reads its
   * own curated sentence, which is the safe direction and the sentence that
   * ships today. The gate it replaces was the prompt line "never choose a
   * sentence that argues against the job", and an instruction is not a
   * guarantee: a watering job raised because the forecast rain falls short of
   * the crop's need was still handed "Rain is forecast before the last day to
   * do this." to explain itself with.
   *
   * `argues-for.test.ts` is what holds a name here to a real template that
   * really does declare a writable clause.
   */
  readonly argues_for: readonly string[];
}

/** The whole of what the engine can say about the weather in a job's window. */
export const WEATHER_STATEMENTS: readonly WeatherStatement[] = [
  {
    id: 'no_frost_in_the_window',
    holds: (days) => days.every((day) => day.frost_band === 'none'),
    clause: 'No frost is in the forecast between now and the last day to do this.',
    proves_over: 'the_whole_window',
    reach: 'every_day_bears_on_it',
    wording: 'spans_a_run_of_days',
    reads: 'the_nights_minimum',
    // The jobs that commit a tender plant or seed to the night. A planting out
    // under glass is one of them, because an unheated house sits close to
    // outside by dawn. The one hardening-off step that qualifies is the
    // overnight one, whose own curated sentence already says exactly this; the
    // other three end with the plants coming back in, so the night they would
    // name is a night those plants do not spend outside.
    argues_for: [
      'sow.direct.open_window',
      'sow.direct.open_window_unread',
      'harden_off.overnight',
      'transplant.plant_out',
      'transplant.plant_out_greenhouse',
    ],
  },
  {
    id: 'rain_before_the_window_closes',
    holds: (days) => days.some((day) => day.precipitation_mm > 0),
    clause: 'Rain is forecast before the last day to do this.',
    proves_over: 'the_days_before_the_last',
    reach: 'one_day_settles_it',
    wording: 'stands_on_one_day',
    reads: 'the_days_own_weather',
    // Rain waters a seed in and settles a plant into its hole. It argues
    // against a watering, which is the whole reason this field exists, and it
    // says nothing about a bed under glass that no rain reaches.
    argues_for: ['sow.direct.open_window', 'sow.direct.open_window_unread', 'transplant.plant_out'],
  },
  {
    id: 'no_rain_in_the_window',
    holds: (days) => days.every((day) => day.precipitation_mm === 0),
    clause: 'No rain at all is forecast between now and the last day to do this.',
    proves_over: 'the_whole_window',
    reach: 'every_day_bears_on_it',
    wording: 'spans_a_run_of_days',
    reads: 'the_days_own_weather',
    // Nothing is going to do this job for the gardener, which is a reason to
    // water and a reason to put a sowing off rather than to bring it forward.
    argues_for: ['water.outdoor.dry_spell', 'water.outdoor.keep_it_even'],
  },
  {
    id: 'the_window_dries_the_ground',
    holds: driesTheGround,
    clause:
      'The forecast takes more water back out of the ground than it puts in before the last day to do this.',
    proves_over: 'the_days_before_the_last',
    reach: 'every_day_bears_on_it',
    wording: 'spans_a_run_of_days',
    reads: 'the_days_own_weather',
    argues_for: ['water.outdoor.dry_spell', 'water.outdoor.keep_it_even'],
  },
];

/**
 * Whether the days take more water out of the ground than they put back.
 *
 * Read off the source's own two figures rather than off a rule of thumb: the
 * forecast publishes reference evapotranspiration, which is the depth a short
 * grass reference surface loses in a day, in millimetres, which is the unit the
 * precipitation is carried in for exactly this comparison. A strict inequality,
 * because the claim is a direction and not a size.
 *
 * A day that publishes no evapotranspiration at all withdraws the statement
 * rather than counting as nought. Null is nobody having said, and a sum that
 * treated it as no loss would state a drier window than the forecast did.
 */
function driesTheGround(days: readonly ForecastDay[]): boolean {
  let lost = 0;
  let gained = 0;
  for (const day of days) {
    const evapotranspiration = day.reference_evapotranspiration_mm;
    if (evapotranspiration === null) return false;
    lost += evapotranspiration;
    gained += day.precipitation_mm;
  }
  return lost > gained;
}

/**
 * Which weather a job's own act is carried out in.
 *
 * Two answers rather than one, because the garden answers them differently: a
 * plant under glass is not in the day's rain and is very nearly in the night's
 * minimum.
 */
export interface JobWeather {
  /** Whether the day's rain and evaporation are what the act happens in. */
  readonly standsInTheForecast: boolean;
  /** Whether the outdoor night minimum is the night the act is carried out in. */
  readonly facesTheNight: boolean;
}

/**
 * Whether a family's act is carried out somewhere the outdoor forecast never
 * describes, whatever the space around it is.
 *
 * Two ways to be out of the weather and the table holds both, which is why it
 * is named for the weather rather than for a roof. A tray on a windowsill is
 * under a cover of its own inside an outdoor space. A trip to a shop and an
 * answer typed into a phone are not in the garden at all, and an act nobody
 * carries out in the garden cannot have the garden's weather as its reason.
 *
 * Total over the family vocabulary the way `COMPLETION_VERB_BY_FAMILY` is, and
 * for the same reason: absence here would read as "in the weather", which is
 * the unsafe direction, so a family added tomorrow has to say where its own act
 * happens before it can be offered a sentence about the weather.
 *
 * **This is not `standsInTheForecast` in `generate.ts` and could not be it.**
 * That function asks where a *planting* stands today, which is the right
 * question for raising a heat or a watering job and the wrong one here: it is
 * false for a planting still in its tray, which is every hardening-off day and
 * every planting out, and those are jobs whose whole act is carried out in the
 * open. The sentence at the top of a card explains the act, so the act is what
 * it has to be true of. What the two share is the fact about the roof, and that
 * is `standsInTheOutdoorForecast` in `@trellis/domain`, which both of them read.
 */
const ACT_IS_OUT_OF_THE_WEATHER_BY_FAMILY: Readonly<Record<TaskFamily, boolean>> = {
  // A tray on a bench or a windowsill, wherever the space is.
  'sow.indoor': true,
  'water.indoor': true,
  'water.greenhouse': true,
  'greenhouse.condition': true,
  'greenhouse.vent': true,
  'greenhouse.read': true,
  'light.adjust': true,
  // Potting on is done at the bench and the plant goes back under cover.
  pot_on: true,
  // Not in the garden at all. Getting a thing is a shop or an order, and
  // answering a question is a person telling this product what happened; a
  // frost-free week is no more a reason to do either of them sooner than a
  // rainy one is.
  acquire: true,
  'observe.confirm': true,
  // Everything else is done where the plant is standing, so the space's own
  // roof is what decides it.
  'sow.direct': false,
  'sow.succession': false,
  harden_off: false,
  transplant: false,
  graft: false,
  'water.outdoor': false,
  'frost.protect': false,
  'heat.protect': false,
  thin: false,
  support: false,
  'prune.pinch': false,
  pollinate: false,
  harvest: false,
  end_of_life: false,
};

/**
 * The weather one job's act is carried out in.
 *
 * @param family - The job's family, which says whether the act happens
 *        somewhere the outdoor forecast never describes.
 * @param exposure - What the space is exposed to.
 * @returns Which of the forecast's two weathers may be stated about the act.
 */
export function jobWeather(family: TaskFamily, exposure: Exposure): JobWeather {
  if (ACT_IS_OUT_OF_THE_WEATHER_BY_FAMILY[family]) {
    return { standsInTheForecast: false, facesTheNight: false };
  }
  return {
    standsInTheForecast: standsInTheOutdoorForecast(exposure),
    facesTheNight: facesTheOutdoorNight(exposure),
  };
}

/** One job's window, as much of it as the forecast reached, and where it happens. */
export interface JobWindow {
  /**
   * The template the job is written from, which decides which statements argue
   * for it at all.
   *
   * The template and not the family, for the reason `argues_for` gives: two
   * jobs of one family can be two different acts, and three of the four
   * hardening-off steps end indoors while the fourth is the whole point of the
   * night.
   */
  readonly templateId: string;
  /** Which weather the job's own act is carried out in. */
  readonly weather: JobWeather;
  /** The forecast days the window covers, which the caller filters. */
  readonly days: readonly ForecastDay[];
  /**
   * Every date the window covers, in order, whatever the forecast reached.
   *
   * Told rather than derived from `days`, which is the whole point: a prefix is
   * indistinguishable from a whole window once it has been handed over, and a
   * window-wide sentence read off a prefix asserts something about days the
   * source of truth never published.
   *
   * The dates rather than a count of them, because three questions are asked of
   * this field and only two of them are answerable from a number. How many days
   * the window has says whether the forecast reached the whole of it and
   * whether it is long enough for a sentence written as a stretch to be about.
   * Which date is last says which day a sentence reading "before the last day"
   * excludes, and a count cannot answer that at all: a forecast with a hole in
   * the middle of it reaches fewer days than the window has while still
   * reaching the last one.
   */
  readonly windowDates: readonly string[];
}

/** Whether the forecast reached every day of the window. */
function coversTheWholeWindow(window: JobWindow): boolean {
  return window.days.length >= window.windowDates.length;
}

/**
 * The shortest window any family is given, which is a job that has to be done
 * today and has no second day in it for a sentence to name.
 *
 * `WINDOW_BOUNDS_BY_FAMILY` puts `harden_off` at exactly twenty-four hours, and
 * `water.outdoor` runs from twenty-four, which is the length `pushWater` always
 * asks for.
 */
const SHORTEST_WINDOW_DAYS = 1;

/**
 * Whether the window really has the run of days this sentence's wording names.
 *
 * A separate question from `coversTheWholeWindow`, which asks whether the
 * forecast reached the window. This one asks whether the window is long enough
 * for the sentence to be about, and it fails on a window the forecast covers
 * entirely: a watering window is today, the forecast reaches today, and "no
 * rain at all between now and the last day to do this" still reads as a promise
 * about tomorrow that nothing here proved and that tomorrow's own forecast row
 * can flatly contradict.
 */
function hasTheDaysItsWordingNames(statement: WeatherStatement, window: JobWindow): boolean {
  return (
    statement.wording === 'stands_on_one_day' || window.windowDates.length > SHORTEST_WINDOW_DAYS
  );
}

/**
 * The forecast days one statement is proved over, which is not always the whole
 * of what the forecast reached.
 *
 * A sentence saying "before the last day to do this" is read exclusively, so
 * the day it names as the deadline is a day it says nothing about, and reading
 * it back off that day would establish the sentence on the one day it excludes.
 * The days are filtered by date against the window's own last date rather than
 * by dropping the last row handed over, because a forecast with a hole in it
 * reaches the last day of the window without reaching all of them.
 *
 * On a window of one day this is empty, and that is the answer rather than a
 * side effect: the last day to do the job is today, the window holds no day
 * before it, and a sentence naming one would name a day the window does not
 * contain.
 */
function daysProving(statement: WeatherStatement, window: JobWindow): readonly ForecastDay[] {
  if (statement.proves_over === 'the_whole_window') return window.days;
  const last = window.windowDates.at(-1);
  return last === undefined ? [] : window.days.filter((day) => day.date < last);
}

/** Whether this job's act happens in the weather the statement reads. */
function readsThisJobsWeather(statement: WeatherStatement, weather: JobWeather): boolean {
  return statement.reads === 'the_nights_minimum'
    ? weather.facesTheNight
    : weather.standsInTheForecast;
}

/** Whether this statement may be offered for this job, before it is proved at all. */
function mayBeOffered(statement: WeatherStatement, window: JobWindow): boolean {
  if (!statement.argues_for.includes(window.templateId)) return false;
  if (!readsThisJobsWeather(statement, window.weather)) return false;
  if (!hasTheDaysItsWordingNames(statement, window)) return false;
  return statement.reach === 'one_day_settles_it' || coversTheWholeWindow(window);
}

/** Whether this statement may be offered for this job and the forecast bears it out. */
function isEstablished(statement: WeatherStatement, window: JobWindow): boolean {
  if (!mayBeOffered(statement, window)) return false;
  const days = daysProving(statement, window);
  return days.length > 0 && statement.holds(days);
}

/**
 * The clauses the forecast bears out over one job's window.
 *
 * @param window - The job, the days the forecast reached inside its window, and
 *        every date that window really has in it.
 * @returns The sentence for every statement that may be offered and holds over
 *          the days its own wording names, in catalogue order.
 */
export function establishedWeatherClauses(window: JobWindow): readonly string[] {
  return WEATHER_STATEMENTS.filter((statement) => isEstablished(statement, window)).map(
    (statement) => statement.clause,
  );
}
