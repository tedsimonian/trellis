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

export const EMPTY_HANDED_PICKINGS_BEFORE_ASKING = 3;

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

export function carriesOverBetweenSeasons(crop: CropRecord): boolean {
  return CARRIES_OVER_BY_LIFECYCLE[crop.lifecycle];
}

function standingAtItsPicking(crop: CropRecord, planting: Planting): boolean {
  const stage = crop.stages.find((one) => one.stage_key === planting.current_stage_key);
  return stage?.actions.includes('harvest') === true;
}

export function pickingPeriodEndsOn(crop: CropRecord, planting: Planting): string {
  const days = crop.harvest.harvest_window_days[PICKING_PERIOD_END];
  return formatIsoDate(addDays(parseIsoDate(planting.stage_entered_on), days));
}

// No published source states a picking window in days, so most curated records mark the figure low.
function pickingPeriodIsStated(crop: CropRecord): boolean {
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

function notYetStands(
  crop: CropRecord,
  planting: Planting,
  on: CalendarDay,
  planningOpenedOn: CalendarDay,
): boolean {
  const said = planting.still_picking_said_on;
  if (said === undefined || said < pickingPeriodEndsOn(crop, planting)) return false;
  const askAgainOn = formatIsoDate(
    addDays(parseIsoDate(said), crop.harvest.harvest_window_days[PICKING_PERIOD_END]),
  );
  if (askAgainOn <= on) return false;
  const saidLastYear = parseIsoDate(said).getUTCFullYear() < parseIsoDate(on).getUTCFullYear();
  return !(saidLastYear && planningOpenedOn <= on);
}

export function askIfFinished(
  crop: CropRecord,
  planting: Planting,
  { on, planningOpenedOn, heatRunOverOn }: FinishedContext,
): FinishedTriggers | null {
  if (planting.status !== 'active') return null;
  if (carriesOverBetweenSeasons(crop)) return null;
  if (!standingAtItsPicking(crop, planting)) return null;
  const ranOut = pickingPeriodEndsOn(crop, planting);
  const said = planting.still_picking_said_on;
  const pastItsRange = ranOut <= on && !notYetStands(crop, planting, on, planningOpenedOn);
  const stated = pickingPeriodIsStated(crop);
  const bolts = crop.heat?.response === 'bolt';
  const triggers: FinishedTriggers = {
    emptyHanded:
      planting.empty_handed_pickings >= EMPTY_HANDED_PICKINGS_BEFORE_ASKING
        ? planting.empty_handed_pickings
        : null,
    pickingRanOutOn: stated && pastItsRange ? ranOut : null,
    pickingDays:
      !stated && pastItsRange
        ? differenceInDays(parseIsoDate(planting.stage_entered_on), parseIsoDate(on))
        : null,
    heatRunOverOn:
      bolts && heatRunOverOn !== null && !answeredSince(said, heatRunOverOn) ? heatRunOverOn : null,
  };
  if (
    triggers.emptyHanded === null &&
    triggers.pickingRanOutOn === null &&
    triggers.pickingDays === null &&
    triggers.heatRunOverOn === null
  ) {
    return null;
  }
  return triggers;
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
