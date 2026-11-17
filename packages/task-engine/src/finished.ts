import { fieldConfidence, type CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  type CalendarDay,
  formatIsoDate,
  differenceInDays,
  type Lifecycle,
  parseIsoDate,
  type Planting,
  type PlantingStatus,
  withEmptyHandedRun,
  withMorePickingToCome,
} from '@trellis/domain';

const EMPTY_HANDED_PICKINGS_BEFORE_ASKING = 3;

const PICKING_PERIOD_END = 'max' as const;

const CARRIES_OVER_BY_LIFECYCLE: Readonly<Record<Lifecycle, boolean>> = {
  annual: false,
  // A biennial's crop is its year-one growth, lifted or cut in the season it was sown.
  biennial: false,
  // A tender perennial is grown as an annual where the winter kills it, so a frost ends it.
  tender_perennial: false,
  herbaceous_perennial: true,
  woody_perennial: true,
  bulb: true,
};

/**
 * Reports whether a crop carries over to the next season. A biennial does not, because its crop is
 * its year-one growth, lifted or cut in the season it was sown. Nor does a tender perennial, which
 * is grown as an annual where the winter kills it.
 */
export function carriesOverBetweenSeasons(crop: CropRecord): boolean {
  return CARRIES_OVER_BY_LIFECYCLE[crop.lifecycle];
}

function standingAtItsPicking(crop: CropRecord, planting: Planting): boolean {
  const stage = crop.stages.find((one) => one.stage_key === planting.current_stage_key);
  return stage?.actions.includes('harvest') === true;
}

function pickingPeriodEndsOn(crop: CropRecord, planting: Planting): string {
  const days = crop.harvest.harvest_window_days[PICKING_PERIOD_END];
  return formatIsoDate(addDays(parseIsoDate(planting.stage_entered_on), days));
}

/**
 * Reports whether the record's picking window is a sourced figure. No published source states one
 * in days, so most curated records mark it low.
 */
export function pickingPeriodIsStated(crop: CropRecord): boolean {
  return fieldConfidence(crop.harvest, 'harvest_window_days') !== 'low';
}

export interface FinishedTriggers {
  readonly emptyHanded: number | null;
  readonly pickingRanOutOn: string | null;
  readonly pickingDays: number | null;
  readonly heatRunOverOn: CalendarDay | null;
}

export interface FinishedContext {
  readonly on: CalendarDay;
  readonly planningOpenedOn: CalendarDay;
  readonly heatRunOverOn: CalendarDay | null;
}

function answeredSince(said: CalendarDay | undefined, since: string): boolean {
  return said !== undefined && said >= since;
}

function askAgainAfterNotYetOn(crop: CropRecord, said: CalendarDay): string {
  return formatIsoDate(
    addDays(parseIsoDate(said), crop.harvest.harvest_window_days[PICKING_PERIOD_END]),
  );
}

function plannedSinceLastYear(
  said: CalendarDay,
  on: CalendarDay,
  planningOpenedOn: CalendarDay,
): boolean {
  const saidLastYear = parseIsoDate(said).getUTCFullYear() < parseIsoDate(on).getUTCFullYear();
  return saidLastYear && planningOpenedOn <= on;
}

function notYetStands(
  crop: CropRecord,
  planting: Planting,
  on: CalendarDay,
  planningOpenedOn: CalendarDay,
): boolean {
  const said = planting.still_picking_said_on;
  if (said === undefined || said < pickingPeriodEndsOn(crop, planting)) return false;
  return (
    askAgainAfterNotYetOn(crop, said) > on && !plannedSinceLastYear(said, on, planningOpenedOn)
  );
}

type PickingRangeTriggers = Pick<FinishedTriggers, 'pickingRanOutOn' | 'pickingDays'>;

function pickingRangeTriggers(
  crop: CropRecord,
  planting: Planting,
  { on, planningOpenedOn }: FinishedContext,
): PickingRangeTriggers {
  const ranOut = pickingPeriodEndsOn(crop, planting);
  if (ranOut > on || notYetStands(crop, planting, on, planningOpenedOn)) {
    return { pickingRanOutOn: null, pickingDays: null };
  }
  if (pickingPeriodIsStated(crop)) return { pickingRanOutOn: ranOut, pickingDays: null };
  return {
    pickingRanOutOn: null,
    pickingDays: differenceInDays(parseIsoDate(planting.stage_entered_on), parseIsoDate(on)),
  };
}

function boltsInHeat(crop: CropRecord): boolean {
  return crop.heat?.response === 'bolt';
}

function heatRunOverUnanswered(
  crop: CropRecord,
  planting: Planting,
  heatRunOverOn: CalendarDay | null,
): CalendarDay | null {
  if (heatRunOverOn === null || !boltsInHeat(crop)) return null;
  return answeredSince(planting.still_picking_said_on, heatRunOverOn) ? null : heatRunOverOn;
}

function emptyHandedRunToAsk(planting: Planting): number | null {
  const run = planting.empty_handed_pickings;
  return run >= EMPTY_HANDED_PICKINGS_BEFORE_ASKING ? run : null;
}

function standingToAsk(crop: CropRecord, planting: Planting): boolean {
  return (
    planting.status === 'active' &&
    !carriesOverBetweenSeasons(crop) &&
    standingAtItsPicking(crop, planting)
  );
}

function anyFires(triggers: FinishedTriggers): boolean {
  return Object.values(triggers).some((trigger) => trigger !== null);
}

export function askIfFinished(
  crop: CropRecord,
  planting: Planting,
  context: FinishedContext,
): FinishedTriggers | null {
  if (!standingToAsk(crop, planting)) return null;
  const triggers: FinishedTriggers = {
    emptyHanded: emptyHandedRunToAsk(planting),
    ...pickingRangeTriggers(crop, planting, context),
    heatRunOverOn: heatRunOverUnanswered(crop, planting, context.heatRunOverOn),
  };
  return anyFires(triggers) ? triggers : null;
}

function reachedItsPicking(crop: CropRecord, planting: Planting): boolean {
  const standing = crop.stages.findIndex((stage) => stage.stage_key === planting.current_stage_key);
  const picking = crop.stages.findIndex((stage) => stage.actions.includes('harvest'));
  return standing >= 0 && picking >= 0 && standing >= picking;
}

export function plantingAfterFinished(crop: CropRecord, planting: Planting): Planting {
  if (planting.status !== 'active') return planting;
  const status: PlantingStatus = reachedItsPicking(crop, planting) ? 'harvested' : 'failed';
  return { ...planting, status };
}

export function plantingAfterMorePickingToCome(planting: Planting, on: CalendarDay): Planting {
  if (planting.status !== 'active') return planting;
  return withMorePickingToCome(planting, on);
}

export function plantingAfterPickings(planting: Planting, run: number): Planting {
  if (planting.status !== 'active') return planting;
  return withEmptyHandedRun(planting, run);
}
