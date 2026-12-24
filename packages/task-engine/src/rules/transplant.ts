import { startsFromPlantingStock, type CuratedRange } from '@trellis/crop-schema/pure';
import { DAYS_PER_WEEK, formatIsoDate, keepsAnOutdoorSeason, type Planting } from '@trellis/domain';
import { standsInAFinalPosition } from '../sowing/closed-sowing.js';
import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import { plantOutDate, readyToMoveIndoorsOn } from '../dates.js';
import { averageLastFrost, frostCalendarAt, killedByAHardFreeze } from '../frost/frost-anchor.js';
import { hardensOffHere } from '../hardening/hardening.js';
import { hardeningRunFor } from '../hardening/bought-plant-hardening.js';
import { plantOutFields } from '../planting-out.js';
import { frostToleranceAtStage, isUnderCover, stageBeforePlantingOut } from '../stage.js';
import { windowFor } from '../family-window-limits.js';
import { coldNightHold, warmNightsNote } from './cold-night.js';
import {
  type Builder,
  containerLabel,
  type HoldDecision,
  growsInAPlanter,
  heldAsTooLate,
  hold,
  push,
  spacingSlots,
} from './builder.js';
import type { TemplateId } from '../templates.js';

export function ruleTransplant(builder: Builder, resolved: ResolvedPlanting): void {
  if (heldAsTooLate(builder, 'transplant', resolved)) return;
  if (startsFromPlantingStock(resolved.crop)) return;
  if (!isAwaitingTransplant(builder.context, resolved)) return;
  transplantAtItsSpacing(builder, resolved);
}

function transplantAtItsSpacing(builder: Builder, resolved: ResolvedPlanting): void {
  const spacing = resolved.crop.sowing.spacing_in_row_cm;
  if (spacing === undefined) return;
  const transplant = keepsAnOutdoorSeason(builder.context.space)
    ? plantOutAfterTheFrost
    : moveWhenGrown;
  transplant(builder, resolved, spacing);
}

function isAwaitingTransplant(context: GenerationContext, resolved: ResolvedPlanting): boolean {
  const { crop, planting } = resolved;
  return (
    standsInAFinalPosition(context, planting) &&
    planting.status === 'active' &&
    isUnderCover(crop, planting)
  );
}

function plantOutAfterTheFrost(
  builder: Builder,
  resolved: ResolvedPlanting,
  spacing: CuratedRange,
): void {
  const { context } = builder;
  const plantOut = plantOutDate(context, resolved);
  if (plantOut === null) return;

  const held = transplantHold(context, resolved, plantOut);
  if (held !== null) {
    hold(builder, 'transplant', resolved, held.reason, { note: held.note });
    return;
  }
  pushTransplant(builder, resolved, spacing, transplantCopyFor(context, resolved, plantOut));
}

function moveWhenGrown(builder: Builder, resolved: ResolvedPlanting, spacing: CuratedRange): void {
  const ready = readyToMoveIndoorsOn(resolved);
  const reason = notYetGrownHold(resolved) ?? stillGrowingOnHold(builder.context, ready);
  if (reason !== null) {
    hold(builder, 'transplant', resolved, reason);
    return;
  }
  pushTransplant(builder, resolved, spacing, {
    templateId: grownMoveTemplate(builder.context, resolved.planting),
    cropFields:
      ready === null
        ? ['sowing.spacing_in_row_cm']
        : ['sowing.spacing_in_row_cm', 'sowing.sow_indoor_weeks_before_transplant'],
    precondition:
      'the plants are big enough to move, and where they grow there is no frost for them to wait out',
  });
}

type PlantOutPlace = 'bed' | 'planter';

const PLANT_OUT_TEMPLATES = {
  plant_out: { bed: 'transplant.plant_out', planter: 'transplant.plant_out_planter' },
  plant_out_light_frost: {
    bed: 'transplant.plant_out_light_frost',
    planter: 'transplant.plant_out_light_frost_planter',
  },
  plant_out_greenhouse: {
    bed: 'transplant.plant_out_greenhouse',
    planter: 'transplant.plant_out_greenhouse_planter',
  },
  heated_greenhouse: {
    bed: 'transplant.heated_greenhouse',
    planter: 'transplant.heated_greenhouse_planter',
  },
  indoors: { bed: 'transplant.indoors', planter: 'transplant.indoors_planter' },
} as const satisfies Readonly<Record<string, Readonly<Record<PlantOutPlace, TemplateId>>>>;

function plantOutTemplate(
  base: keyof typeof PLANT_OUT_TEMPLATES,
  place: PlantOutPlace,
): TemplateId {
  return PLANT_OUT_TEMPLATES[base][place];
}

function plantOutPlaceOf(context: GenerationContext, planting: Planting): PlantOutPlace {
  return growsInAPlanter(context, planting) ? 'planter' : 'bed';
}

function grownMoveTemplate(context: GenerationContext, planting: Planting): TemplateId {
  return plantOutTemplate(
    context.space.exposure === 'greenhouse' ? 'heated_greenhouse' : 'indoors',
    plantOutPlaceOf(context, planting),
  );
}

function stillGrowingOnHold(context: GenerationContext, ready: Date | null): string | null {
  if (ready === null || passDay(context).getTime() >= ready.getTime()) return null;
  return `the seedlings grow on under cover until ${formatIsoDate(ready)}, which is as long after sowing as this crop's record says they need before they move`;
}

function transplantHold(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  plantOut: Date,
): HoldDecision | null {
  const early = earlyHold(context, resolved, plantOut);
  if (early !== null) return { reason: early, note: null, said: null };
  const cold = coldNightHold(context, resolved);
  if (cold === null) return null;
  return { reason: cold, note: warmNightsNote(context, resolved), said: null };
}

function earlyHold(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  plantOut: Date,
): string | null {
  return (
    notYetGrownHold(resolved) ??
    hardeningRunHold(context, resolved) ??
    beforePlantOutHold(context, plantOut)
  );
}

function beforePlantOutHold(context: GenerationContext, plantOut: Date): string | null {
  if (passDay(context).getTime() >= plantOut.getTime()) return null;
  return `the plants go out on ${formatIsoDate(plantOut)}, once the frosts have finished`;
}

function notYetGrownHold({ crop, planting }: ResolvedPlanting): string | null {
  const waiting = stageBeforePlantingOut(crop);
  if (waiting === undefined || planting.current_stage_key === waiting.stage_key) return null;
  return `the plants are still at ${planting.current_stage_key} and a plant goes into the ground from ${waiting.stage_key}`;
}

function hardeningRunHold(context: GenerationContext, resolved: ResolvedPlanting): string | null {
  if (!hardensOffHere(context)) return null;
  const schedule = hardeningRunFor(context, resolved);
  if (schedule === null) return null;
  const remaining = schedule.length - resolved.planting.hardening_off_days_done;
  if (remaining <= 0) return null;
  return `${String(remaining)} of the ${String(schedule.length)} days of hardening off are still to do, and a plant set out before it has had them scorches`;
}

interface TransplantCopy {
  readonly templateId: TemplateId;
  readonly cropFields: readonly string[];
  readonly precondition: string;
}

interface HardyCopy {
  readonly templateId: TemplateId;
  readonly condition: string;
}

const NO_KILLING_NIGHT_AHEAD = 'no night ahead is forecast colder than this plant can take';

function hardyCopyFor(
  context: GenerationContext,
  { crop, planting }: ResolvedPlanting,
  place: PlantOutPlace,
  plantOut: Date,
): HardyCopy | null {
  if (!killedByAHardFreeze(frostToleranceAtStage(crop, planting))) return null;
  if (context.space.exposure !== 'outdoor') return null;
  const lastFrost = averageLastFrost(
    frostCalendarAt(context.climate, context.space),
    passDay(context).getUTCFullYear(),
  );
  return passDay(context).getTime() < lastFrost.getTime()
    ? lightFrostCopy(place, plantOut, lastFrost)
    : afterLastFrostCopy(place, lastFrost);
}

function lightFrostCopy(place: PlantOutPlace, plantOut: Date, lastFrost: Date): HardyCopy {
  return {
    templateId: plantOutTemplate('plant_out_light_frost', place),
    condition: `the plant-out date ${formatIsoDate(plantOut)} has come before the average last frost on ${formatIsoDate(lastFrost)}, and ${NO_KILLING_NIGHT_AHEAD}`,
  };
}

function afterLastFrostCopy(place: PlantOutPlace, lastFrost: Date): HardyCopy {
  return {
    templateId: plantOutTemplate('plant_out', place),
    condition: `the average last frost on ${formatIsoDate(lastFrost)} has passed, and ${NO_KILLING_NIGHT_AHEAD}`,
  };
}

function transplantCopyFor(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  plantOut: Date,
): TransplantCopy {
  const place = plantOutPlaceOf(context, resolved.planting);
  const hardy = hardyCopyFor(context, resolved, place, plantOut);
  return hardy === null
    ? tenderTransplantCopy(context, place, plantOut)
    : hardyTransplantCopy(context, hardy);
}

function hardyTransplantCopy(context: GenerationContext, hardy: HardyCopy): TransplantCopy {
  const hardens = hardensOffHere(context);
  return {
    templateId: hardy.templateId,
    cropFields: plantOutFields(hardens),
    precondition: hardens
      ? `the hardening-off run is finished and ${hardy.condition}`
      : hardy.condition,
  };
}

function tenderTransplantCopy(
  context: GenerationContext,
  place: PlantOutPlace,
  plantOut: Date,
): TransplantCopy {
  const frostHasPassed = `the last frost has passed on ${formatIsoDate(plantOut)}`;
  if (!hardensOffHere(context)) {
    return {
      templateId: plantOutTemplate('plant_out_greenhouse', place),
      cropFields: plantOutFields(false),
      precondition: frostHasPassed,
    };
  }
  return {
    templateId: plantOutTemplate('plant_out', place),
    cropFields: plantOutFields(true),
    precondition: `the hardening-off run is finished and ${frostHasPassed}`,
  };
}

function pushTransplant(
  builder: Builder,
  resolved: ResolvedPlanting,
  spacing: CuratedRange,
  copy: TransplantCopy,
): void {
  const { context } = builder;
  const { crop, planting } = resolved;
  const bounds = windowFor('transplant', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'transplant',
    rule_id: 'transplant.plant_out',
    template_id: copy.templateId,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      ...spacingSlots(context, resolved, spacing),
    },
    weather_dependent: false,
    window: bounds,
    justification: {
      crop_fields: copy.cropFields,
      crop_version: crop.version,
      weather_rows: [],
      precondition: copy.precondition,
    },
  });
}
