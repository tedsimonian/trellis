import {
  type CalendarDay,
  type GardenSpace,
  type HeldNote,
  type Planting,
  type RainFellReason,
  type RainMeasuredBy,
  redrawn,
  type StageLookSaidNotYet,
  type TimeInvestment,
  timeInvestmentForTimeBudgetChoice,
  weeklyTimeBudgetSchema,
} from '@trellis/domain';
import { TEMPLATES_BY_ID } from '@trellis/task-engine';

import { logFailure } from '../crash/log';
import { seasonFromWire } from './season';
import {
  type WireCandidate,
  type WireReplan,
  type WireReplanAdded,
  type WireSeededDay,
  type WireSeededSeason,
} from './wire-season';

export function storedSeasonFrom(raw: unknown): WireSeededSeason {
  if (typeof raw !== 'object' || raw === null) throw new Error('A stored season is not an object.');
  return liftedSeason(raw as Readonly<Record<string, unknown>>);
}

function liftedSeason(stored: Readonly<Record<string, unknown>>): WireSeededSeason {
  const wire = {
    ...withoutTheBand(stored),
    timeInvestment: liftedInvestment(stored),
    replan: liftedReplan(stored['replan']),
    forecast: liftedForecast(stored['forecast']),
  } as WireSeededSeason;
  const dropped: string[] = [];
  const lifted = {
    ...wire,
    spaces: wire.spaces.map(liftedSpace),
    days: wire.days.map((day) => liftedDay(day, dropped)),
  };
  reportDropped(dropped);
  seasonFromWire(lifted);
  return lifted;
}

function liftedInvestment(stored: Readonly<Record<string, unknown>>): TimeInvestment | null {
  const said = stored['timeInvestment'] as TimeInvestment | null | undefined;
  return said ?? investmentForStoredBand(stored['timeBudget']);
}

function investmentForStoredBand(band: unknown): TimeInvestment | null {
  const said = weeklyTimeBudgetSchema.safeParse(band);
  return said.success ? timeInvestmentForTimeBudgetChoice(said.data) : null;
}

function liftedForecast(stored: unknown): unknown {
  const forecast = stored as Readonly<Record<string, unknown>>;
  return { ...forecast, recent_rain: forecast['recent_rain'] ?? [] };
}

function withoutTheBand(stored: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const rest = { ...stored };
  delete rest['timeBudget'];
  return rest;
}

const STORED_CARDS_WITH_NO_TEMPLATE = 'stored cards were dropped';

/**
 * Keeps the stored candidates whose template this build ships. Any other is a stale row rather than
 * a card, so it is dropped, and the next save writes it out of storage for good.
 *
 * @param dropped - collects the template id of each candidate dropped, for one log line
 */
function stillInTheCatalogue(
  candidates: readonly WireCandidate[],
  dropped: string[],
): readonly WireCandidate[] {
  return candidates.filter((candidate) => {
    if (TEMPLATES_BY_ID.has(candidate.template_id)) return true;
    dropped.push(candidate.template_id);
    return false;
  });
}

function reportDropped(dropped: readonly string[]): void {
  if (dropped.length === 0) return;
  const templates = [...new Set(dropped)].join(', ');
  logFailure(STORED_CARDS_WITH_NO_TEMPLATE, `${String(dropped.length)} from ${templates}`);
}

function liftedDay(day: WireSeededDay, dropped: string[]): WireSeededDay {
  const withdrawn = (day as { withdrawn?: readonly WireCandidate[] }).withdrawn ?? [];
  return {
    ...day,
    held: day.held.map(liftedHeld),
    released: stillInTheCatalogue(day.released, dropped),
    withdrawn: stillInTheCatalogue(withdrawn, dropped),
  };
}

function liftedHeld(note: HeldNote): HeldNote {
  return note.reason.kind === 'rain_fell'
    ? liftedRainFell(note, note.reason)
    : liftedSowingOpens(note);
}

function liftedRainFell(note: HeldNote, reason: RainFellReason): HeldNote {
  const { measured_by: stored, ...rest } = reason as Omit<RainFellReason, 'measured_by'> & {
    readonly measured_by?: RainMeasuredBy;
  };
  return { ...note, reason: { ...rest, measured_by: stored ?? 'forecast' } };
}

function liftedSowingOpens(note: HeldNote): HeldNote {
  const reason = note.reason as HeldNote['reason'] & { readonly last_sowing_on?: CalendarDay };
  if (reason.kind !== 'sowing_opens' || reason.last_sowing_on === undefined) return note;
  const { last_sowing_on, ...rest } = reason;
  return {
    ...note,
    reason: { ...rest, indoors: null, outdoors: { opens_on: reason.opens_on, last_sowing_on } },
  };
}

function liftedSpace(space: GardenSpace): GardenSpace {
  return {
    ...space,
    containers: space.containers.map(redrawn),
    plantings: space.plantings.map(liftedPlanting),
  };
}

function liftedPlanting(planting: Planting): Planting {
  const lifted = { ...planting, jobs_done: storedJobs(planting) };
  const said = planting.look_said_not_yet as
    | (Omit<StageLookSaidNotYet, 'past_longest_stay'> & { readonly past_longest_stay?: number })
    | undefined;
  if (said === undefined) return lifted;
  return {
    ...lifted,
    look_said_not_yet: { ...said, past_longest_stay: said.past_longest_stay ?? 0 },
  };
}

function storedJobs(planting: Planting): Planting['jobs_done'] {
  return (planting as { jobs_done?: Planting['jobs_done'] }).jobs_done ?? [];
}

function liftedReplan(stored: unknown): WireReplan | null {
  if (typeof stored !== 'object' || stored === null) return null;
  const fields = stored as Readonly<Record<string, unknown>>;
  return {
    saidOn: liftedSaidOn(fields),
    movedJobs: fields['movedJobs'] as number,
    added: (fields['added'] ?? ONE_SPACE) as WireReplanAdded,
  };
}

function liftedSaidOn(fields: Readonly<Record<string, unknown>>): CalendarDay | null {
  return (fields['saidOn'] ?? fields['on'] ?? null) as CalendarDay | null;
}

const ONE_SPACE: WireReplanAdded = { noun: 'space', count: 1 };
