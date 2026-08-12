import type { AgentRunRecord, WeatherClauseWriter } from '@trellis/agent';
import { tokens } from '@trellis/design-tokens';
import type { Forecast, TaskCandidate, UnitPreferences } from '@trellis/domain';
import { formatIsoDate, formatMeasurement } from '@trellis/domain';
import {
  TEMPLATES_BY_ID,
  renderedSlots,
  synthesise,
  type TaskTemplate,
} from '@trellis/task-engine';

/**
 * Template-bound synthesis: the one string a model may put in front of a gardener.
 *
 * Section 5.9. The model writes a template's single connective weather clause
 * and nothing else. Every other slot is a validated figure from a crop record or
 * a forecast, a safety-critical template exposes no writable slot at all, and a
 * refused or unreachable clause falls back to the template's own curated
 * sentence, so a model failure produces flatter copy rather than no task.
 *
 * The clause comes back as a template rather than as a finished sentence, and
 * `synthesise` fills its slots in the gardener's units at the moment somebody
 * reads the card. That is what keeps amendment A6 true of it: a clause stored as
 * finished text would be the one line on the card still reading in millimetres
 * after the gardener asked for inches.
 */

/** The longest a filled clause may be, which is the card body's own cap. */
const CLAUSE_MAX_CHARS = tokens.renderRule.cardBodyMaxChars;

/** What the pass produced, and what every call cost. */
export interface ClauseOutcome {
  /** The candidates, with a model-written clause on the ones that earned it. */
  readonly candidates: readonly TaskCandidate[];
  /** One row per model call, including the calls that failed. */
  readonly runs: readonly AgentRunRecord[];
}

/** The forecast days the job's own window covers, already written out. */
function factsFor(candidate: TaskCandidate, forecast: Forecast, units: UnitPreferences): string[] {
  const from = formatIsoDate(candidate.window_start);
  const to = formatIsoDate(candidate.window_end);
  return forecast.days
    .filter((day) => day.date >= from && day.date <= to)
    .map(
      (day) =>
        `${day.date}: low ${figure(day.temperature_min_c, 'C', units)}, ` +
        `high ${figure(day.temperature_max_c, 'C', units)}, ` +
        `${figure(day.precipitation_mm, 'mm', units)} of rain, frost ${day.frost_band}`,
    );
}

/** One figure, written the way the gardener's own settings state it. */
function figure(value: number, unit: 'C' | 'mm', units: UnitPreferences): string {
  return formatMeasurement({ value, unit }, units);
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
 * fallback to degrade to. A model is never asked to write a slot the product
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
 * @param writer - The port, which names a purpose and never a model.
 * @param candidate - The approved candidate.
 * @param forecast - The forecast the candidate was generated against.
 * @param units - The gardener's two unit settings.
 * @returns The candidate, and the run record where a call was made.
 */
async function clauseFor(
  writer: WeatherClauseWriter,
  candidate: TaskCandidate,
  forecast: Forecast,
  units: UnitPreferences,
): Promise<{ candidate: TaskCandidate; run: AgentRunRecord | null }> {
  const writable = writableClauseOf(candidate.template_id);
  if (writable === null) return { candidate, run: null };

  const outcome = await writer.write({
    template_id: writable.template.id,
    headline: synthesise(candidate, candidate.window_start, units).headline,
    available_slots: renderedSlots(writable.template.id, candidate.slot_values, units),
    forecast_facts: factsFor(candidate, forecast, units),
    fallback_clause: writable.fallback,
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
 * @param units - The gardener's two unit settings.
 * @returns The candidates and every run record.
 */
export async function writeClauses(
  writer: WeatherClauseWriter,
  approved: readonly TaskCandidate[],
  forecast: Forecast,
  units: UnitPreferences,
): Promise<ClauseOutcome> {
  const results = await Promise.all(
    approved.map(async (candidate) => clauseFor(writer, candidate, forecast, units)),
  );
  return {
    candidates: results.map((entry) => entry.candidate),
    runs: results.map((entry) => entry.run).filter((run): run is AgentRunRecord => run !== null),
  };
}
