import {
  FEWEST_OFFERED_CLAUSES,
  type AgentRunRecord,
  type WeatherClauseWriter,
} from '@trellis/agent';
import type {
  CalendarDay,
  DateOrder,
  Exposure,
  ForecastDay,
  ForecastReading,
  TaskCandidate,
  UnitPreferences,
} from '@trellis/domain';
import {
  WEATHER_CLAUSE_MAX_CHARS,
  addDays,
  formatIsoDate,
  lastUsableDate,
  parseIsoDate,
} from '@trellis/domain';
import {
  TEMPLATES_BY_ID,
  establishedWeatherClauses,
  jobWeather,
  renderedSlots,
  synthesise,
  type TaskTemplate,
} from '@trellis/task-engine';

export interface ClauseOutcome {
  readonly candidates: readonly TaskCandidate[];
  readonly runs: readonly AgentRunRecord[];
}

export interface ClausePass {
  readonly forecast: ForecastReading;
  readonly today: CalendarDay;
  readonly exposure: Exposure;
  readonly units: UnitPreferences;
  readonly dateOrder: DateOrder;
}

function datesFrom(first: CalendarDay, last: CalendarDay): readonly CalendarDay[] {
  const dates: CalendarDay[] = [];
  for (let day = parseIsoDate(first); formatIsoDate(day) <= last; day = addDays(day, 1)) {
    dates.push(formatIsoDate(day));
  }
  return dates;
}

function forecastDaysOn(
  dates: readonly CalendarDay[],
  forecast: ForecastReading,
): readonly ForecastDay[] {
  const days: ForecastDay[] = [];
  for (const date of dates) {
    const day = forecast.days.on(date);
    if (day !== undefined) days.push(day);
  }
  return days;
}

function offeredClauses(
  candidate: TaskCandidate,
  pass: ClausePass,
  fallback: string,
): readonly string[] {
  const last = lastUsableDate(candidate);
  const statedDates = datesFrom(pass.today, last);
  const established = establishedWeatherClauses({
    templateId: candidate.template_id,
    weather: jobWeather(candidate.family, pass.exposure),
    days: forecastDaysOn(statedDates, pass.forecast),
    statedDates,
    windowDates: datesFrom(formatIsoDate(candidate.window_start), last),
  });
  return [fallback, ...established];
}

interface WritableClause {
  readonly template: TaskTemplate;
  readonly slot: string;
  readonly fallback: string;
}

function clauseOf(template: TaskTemplate): WritableClause | null {
  const slot = template.model_writable_slots[0];
  if (slot === undefined) return null;
  const fallback = template.fallback_clauses[slot];
  return fallback === undefined ? null : { template, slot, fallback };
}

function writableClauseOf(templateId: string): WritableClause | null {
  const template = TEMPLATES_BY_ID.get(templateId);
  return template === undefined ? null : clauseOf(template);
}

async function clauseFor(
  writer: WeatherClauseWriter,
  candidate: TaskCandidate,
  pass: ClausePass,
): Promise<{ candidate: TaskCandidate; run: AgentRunRecord | null }> {
  const writable = writableClauseOf(candidate.template_id);
  if (writable === null) return { candidate, run: null };

  const offered = offeredClauses(candidate, pass, writable.fallback);
  if (offered.length < FEWEST_OFFERED_CLAUSES) return { candidate, run: null };

  const outcome = await writer.write({
    template_id: writable.template.id,
    headline: synthesise(candidate, candidate.window_start, pass.units, pass.dateOrder).headline,
    available_slots: renderedSlots(
      writable.template.id,
      candidate.slot_values,
      pass.units,
      pass.dateOrder,
    ),
    offered_clauses: offered,
    max_chars: WEATHER_CLAUSE_MAX_CHARS,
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

export async function writeClauses(
  writer: WeatherClauseWriter,
  approved: readonly TaskCandidate[],
  pass: ClausePass,
): Promise<ClauseOutcome> {
  const results = await Promise.all(
    approved.map(async (candidate) => clauseFor(writer, candidate, pass)),
  );
  return {
    candidates: results.map((entry) => entry.candidate),
    runs: results.map((entry) => entry.run).filter((run): run is AgentRunRecord => run !== null),
  };
}
