import {
  FEWEST_OFFERED_CLAUSES,
  type AgentRunRecord,
  type WeatherClauseWriter,
} from '@trellis/agent';
import { tokens } from '@trellis/design-tokens';
import type {
  Exposure,
  Forecast,
  ForecastDay,
  TaskCandidate,
  UnitPreferences,
} from '@trellis/domain';
import { addDays, formatIsoDate, lastUsableDate, parseIsoDate } from '@trellis/domain';
import {
  TEMPLATES_BY_ID,
  establishedWeatherClauses,
  jobWeather,
  renderedSlots,
  synthesise,
  type TaskTemplate,
} from '@trellis/task-engine';

/**
 * Template-bound synthesis: the one string a model has any say over.
 *
 * Section 5.9. The model chooses a template's single connective weather clause
 * from sentences this engine wrote, and writes nothing. Every other slot is a
 * validated figure from a crop record or a forecast, a safety-critical template
 * exposes no writable slot at all, and a refused or unreachable choice falls
 * back to the template's own curated sentence, so a model failure produces
 * flatter copy rather than no task.
 *
 * **What this file offers is the whole of what the model may say.** It used to
 * hand the model the forecast written out as facts and ask it for a sentence,
 * and the five checks on the answer were all checks on form, so a sentence
 * claiming the ground had stayed dry for a week passed them on a week the
 * forecast recorded rain. Now the offer is the template's own fallback first,
 * which is always apt because it states the rule's own reason, and after it
 * every statement `establishedWeatherClauses` proves against the forecast days
 * the job's window covers. Choosing cannot express a claim; only writing could.
 *
 * The clause stays a template rather than a finished sentence, and `synthesise`
 * fills its slots in the gardener's units at the moment somebody reads the card.
 * That is what keeps amendment A6 true of it: a clause stored as finished text
 * would be the one line on the card still reading in millimetres after the
 * gardener asked for inches.
 */

/** The longest a filled clause may be, which is the card body's own cap. */
const CLAUSE_MAX_CHARS = tokens.renderRule.cardBodyMaxChars;

/** What the pass produced, and what every call cost. */
export interface ClauseOutcome {
  /** The candidates, with a model-chosen clause on the ones that earned it. */
  readonly candidates: readonly TaskCandidate[];
  /** One row per model call, including the calls that failed. */
  readonly runs: readonly AgentRunRecord[];
}

/**
 * Every calendar date the job's own window covers, from the day it opens to the
 * last day the job can still be done on.
 *
 * `lastUsableDate` is what ends it, and never `formatIsoDate(window_end)`. A
 * window ends at an exclusive instant sitting on the midnight that starts the
 * day *after* the last usable one, so reading the end instant as a date added a
 * day the job cannot be done on to the run of days its own sentence is proved
 * over. Six of the eleven writable-clause templates carry a one-day window, so
 * the proof set was two days for a one-day job. That helper is this
 * repository's one definition of the day a gardener is told, which is why the
 * arithmetic is read from it rather than written again here.
 */
function datesInWindow(candidate: TaskCandidate): readonly string[] {
  const last = lastUsableDate(candidate);
  const dates: string[] = [];
  for (
    let day = parseIsoDate(formatIsoDate(candidate.window_start));
    formatIsoDate(day) <= last;
    day = addDays(day, 1)
  ) {
    dates.push(formatIsoDate(day));
  }
  return dates;
}

/**
 * The forecast rows for these dates, and no day outside them.
 *
 * Read date by date rather than filtered by a range, so the count of what comes
 * back is the one fact the catalogue needs from this seam: how much of the
 * window the forecast actually reached. A gap in the middle of a forecast
 * counts against the coverage exactly as a forecast that stops short does.
 */
function forecastDaysOn(dates: readonly string[], forecast: Forecast): readonly ForecastDay[] {
  const byDate = new Map(forecast.days.map((day) => [day.date, day]));
  const days: ForecastDay[] = [];
  for (const date of dates) {
    const day = byDate.get(date);
    if (day !== undefined) days.push(day);
  }
  return days;
}

/**
 * Every sentence this job may end up with, the template's own first.
 *
 * The fallback leads because it is the sentence that ships today and because it
 * is the one the model is told to keep when nothing else explains the job
 * better; the rest are proven against the forecast rather than written for the
 * occasion. A window the forecast does not reach establishes nothing at all, so
 * the offer is the fallback alone and the choice is a formality; that is
 * deliberate, because a statement drawn from no days would be established by
 * absence.
 *
 * The job is described to the catalogue rather than reduced to a run of days.
 * The window's own dates go over whole rather than as a count of them, because
 * three questions are asked of them there: they are what stops a window-wide
 * sentence being read off whatever prefix of it a seven-day forecast reached,
 * what stops a sentence written as a stretch of days being said about a window
 * that is one day long, and what says which day a sentence reading "before the
 * last day" excludes from its own proof. The family and the space's exposure
 * say which weather the job's own act is carried out in; and the template says
 * which sentences argue for it rather than against it, at the grain the job is
 * written at.
 */
function offeredClauses(
  candidate: TaskCandidate,
  forecast: Forecast,
  exposure: Exposure,
  fallback: string,
): readonly string[] {
  const dates = datesInWindow(candidate);
  const established = establishedWeatherClauses({
    templateId: candidate.template_id,
    weather: jobWeather(candidate.family, exposure),
    days: forecastDaysOn(dates, forecast),
    windowDates: dates,
  });
  return [fallback, ...established];
}

/** A template that exposes a writable clause, with the slot and the fallback for it. */
interface WritableClause {
  readonly template: TaskTemplate;
  readonly slot: string;
  readonly fallback: string;
}

/**
 * The clause a template exposes, or nothing where it exposes none.
 *
 * Two ways a template has nothing to ask for: it is safety-critical and
 * declares no writable slot at all, or the slot it declares has no curated
 * fallback to degrade to. A model is never asked about a slot the product
 * could not write itself.
 */
function clauseOf(template: TaskTemplate): WritableClause | null {
  const slot = template.model_writable_slots[0];
  if (slot === undefined) return null;
  const fallback = template.fallback_clauses[slot];
  return fallback === undefined ? null : { template, slot, fallback };
}

/** The clause a template id exposes, or nothing where the catalogue has never heard of it. */
function writableClauseOf(templateId: string): WritableClause | null {
  const template = TEMPLATES_BY_ID.get(templateId);
  return template === undefined ? null : clauseOf(template);
}

/**
 * Asks for one clause and puts it on the candidate, or leaves the candidate alone.
 *
 * **Nothing is asked where there is nothing to choose between**, and that is
 * decided here rather than inside the port, because the offer is already built
 * by this point and the decision needs nothing else. A job whose three gates
 * left the template's own sentence alone has its answer in it already:
 * `clauseSlots` writes exactly that sentence when no call is made.
 *
 * **Such a job leaves no `agent_runs` row at all**, which is the same thing
 * this function already does for a template that declares no writable slot,
 * because it is the same situation: no model was reached and nothing was spent.
 * The alternative, a row recording the refusal, was not taken. `agent_runs` is
 * the whole cost model and a row for a call nobody made is a cost that does not
 * exist; worse, the one shape honest enough to write it is the degraded row,
 * and the measurement puts this case at about a quarter of the jobs that reach
 * here, so writing it would bury the degradation that row exists to make
 * visible under a flood of passes that worked exactly as designed.
 *
 * @param writer - The port, which names a purpose and never a model.
 * @param candidate - The approved candidate.
 * @param forecast - The forecast the candidate was generated against.
 * @param exposure - What the space is exposed to.
 * @param units - The gardener's two unit settings.
 * @returns The candidate, and the run record where a call was made.
 */
async function clauseFor(
  writer: WeatherClauseWriter,
  candidate: TaskCandidate,
  forecast: Forecast,
  exposure: Exposure,
  units: UnitPreferences,
): Promise<{ candidate: TaskCandidate; run: AgentRunRecord | null }> {
  const writable = writableClauseOf(candidate.template_id);
  if (writable === null) return { candidate, run: null };

  const offered = offeredClauses(candidate, forecast, exposure, writable.fallback);
  if (offered.length < FEWEST_OFFERED_CLAUSES) return { candidate, run: null };

  const outcome = await writer.write({
    template_id: writable.template.id,
    headline: synthesise(candidate, candidate.window_start, units).headline,
    available_slots: renderedSlots(writable.template.id, candidate.slot_values, units),
    offered_clauses: offered,
    max_chars: CLAUSE_MAX_CHARS,
  });
  if (!outcome.result.ok) return { candidate, run: outcome.run };
  return {
    candidate: {
      ...candidate,
      slot_values: { ...candidate.slot_values, [writable.slot]: outcome.result.value },
    },
    run: outcome.run,
  };
}

/**
 * Writes the connective clause for every approved candidate whose template has one.
 *
 * @param writer - The port.
 * @param approved - The approved candidates.
 * @param forecast - The forecast they were generated against.
 * @param exposure - What the space is exposed to, which says which weather the
 *        jobs in it are carried out in.
 * @param units - The gardener's two unit settings.
 * @returns The candidates and every run record.
 */
export async function writeClauses(
  writer: WeatherClauseWriter,
  approved: readonly TaskCandidate[],
  forecast: Forecast,
  exposure: Exposure,
  units: UnitPreferences,
): Promise<ClauseOutcome> {
  const results = await Promise.all(
    approved.map(async (candidate) => clauseFor(writer, candidate, forecast, exposure, units)),
  );
  return {
    candidates: results.map((entry) => entry.candidate),
    runs: results.map((entry) => entry.run).filter((run): run is AgentRunRecord => run !== null),
  };
}
