import { type CropRecord, type CuratedRange } from '@trellis/crop-schema/pure';
import {
  frostRegimeOf,
  DAYS_PER_WEEK,
  formatIsoDate,
  keepsAnOutdoorSeason,
  type Planting,
} from '@trellis/domain';
import { standsInAFinalPosition } from '../closed-sowing.js';
import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import { plantOutDate, readyToMoveIndoorsOn } from '../dates.js';
import { averageLastFrost, killedByAHardFreeze } from '../frost-anchor.js';
import { hardensOffHere } from '../hardening.js';
import { hardeningRunFor } from '../bought-plant-hardening.js';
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

export function ruleTransplant(builder: Builder, item: ResolvedPlanting): void {
  if (heldAsTooLate(builder, 'transplant', item)) return;
  if (!isAwaitingTransplant(builder.context, item)) return;
  transplantAtItsSpacing(builder, item);
}

function transplantAtItsSpacing(builder: Builder, item: ResolvedPlanting): void {
  const spacing = item.crop.sowing.spacing_in_row_cm;
  if (spacing === undefined) return;
  const transplant = keepsAnOutdoorSeason(builder.context.space)
    ? plantOutAfterTheFrost
    : moveWhenGrown;
  transplant(builder, item, spacing);
}

function isAwaitingTransplant(context: GenerationContext, item: ResolvedPlanting): boolean {
  const { crop, planting } = item;
  return (
    standsInAFinalPosition(context, planting) &&
    planting.status === 'active' &&
    isUnderCover(crop, planting)
  );
}

function plantOutAfterTheFrost(
  builder: Builder,
  item: ResolvedPlanting,
  spacing: CuratedRange,
): void {
  const { context } = builder;
  const { crop, planting } = item;
  const plantOut = plantOutDate(context, item);
  if (plantOut === null) return;

  const held = transplantHold(context, crop, planting, plantOut);
  if (held !== null) {
    hold(builder, 'transplant', item, held.reason, { note: held.note });
    return;
  }
  pushTransplant(builder, item, spacing, transplantCopyFor(context, crop, planting, plantOut));
}

function moveWhenGrown(builder: Builder, item: ResolvedPlanting, spacing: CuratedRange): void {
  const { crop, planting } = item;
  const ready = readyToMoveIndoorsOn(crop, planting);
  const reason = notYetGrownHold(crop, planting) ?? stillGrowingOnHold(builder.context, ready);
  if (reason !== null) {
    hold(builder, 'transplant', item, reason);
    return;
  }
  pushTransplant(builder, item, spacing, {
    templateId: grownMoveTemplate(builder.context, planting),
    cropFields:
      ready === null
        ? ['sowing.spacing_in_row_cm']
        : ['sowing.spacing_in_row_cm', 'sowing.sow_indoor_weeks_before_transplant'],
    precondition:
      'the plants are big enough to move, and where they grow there is no frost for them to wait out',
  });
}

const GROWN_MOVE_TEMPLATES = {
  greenhouse: {
    bed: 'transplant.heated_greenhouse',
    planter: 'transplant.heated_greenhouse_planter',
  },
  indoors: { bed: 'transplant.indoors', planter: 'transplant.indoors_planter' },
} as const;

function grownMoveTemplate(context: GenerationContext, planting: Planting): TemplateId {
  const templates =
    GROWN_MOVE_TEMPLATES[context.space.exposure === 'greenhouse' ? 'greenhouse' : 'indoors'];
  return growsInAPlanter(context, planting) ? templates.planter : templates.bed;
}

function stillGrowingOnHold(context: GenerationContext, ready: Date | null): string | null {
  if (ready === null || passDay(context).getTime() >= ready.getTime()) return null;
  return `the seedlings grow on under cover until ${formatIsoDate(ready)}, which is as long after sowing as this crop's record says they need before they move`;
}

function transplantHold(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
  plantOut: Date,
): HoldDecision | null {
  const early = earlyHold(context, crop, planting, plantOut);
  if (early !== null) return { reason: early, note: null, said: null };
  const cold = coldNightHold(context, crop, planting);
  if (cold === null) return null;
  return { reason: cold, note: warmNightsNote(context, crop, planting), said: null };
}

function earlyHold(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
  plantOut: Date,
): string | null {
  return (
    notYetGrownHold(crop, planting) ??
    hardeningRunHold(context, { crop, planting }) ??
    beforePlantOutHold(context, plantOut)
  );
}

function beforePlantOutHold(context: GenerationContext, plantOut: Date): string | null {
  if (passDay(context).getTime() >= plantOut.getTime()) return null;
  return `the plants go out on ${formatIsoDate(plantOut)}, once the frosts have finished`;
}

function notYetGrownHold(crop: CropRecord, planting: Planting): string | null {
  const waiting = stageBeforePlantingOut(crop);
  if (waiting === undefined || planting.current_stage_key === waiting.stage_key) return null;
  return `the plants are still at ${planting.current_stage_key} and a plant goes into the ground from ${waiting.stage_key}`;
}

function hardeningRunHold(context: GenerationContext, item: ResolvedPlanting): string | null {
  if (!hardensOffHere(context)) return null;
  const schedule = hardeningRunFor(context, item);
  if (schedule === null) return null;
  const remaining = schedule.length - item.planting.hardening_off_days_done;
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
  crop: CropRecord,
  planting: Planting,
  inAPlanter: boolean,
  plantOut: Date,
): HardyCopy | null {
  if (!killedByAHardFreeze(frostToleranceAtStage(crop, planting))) return null;
  if (context.space.exposure !== 'outdoor') return null;
  const lastFrost = averageLastFrost(
    context.climate,
    frostRegimeOf(context.space),
    passDay(context).getUTCFullYear(),
  );
  return passDay(context).getTime() < lastFrost.getTime()
    ? lightFrostCopy(inAPlanter, plantOut, lastFrost)
    : afterLastFrostCopy(inAPlanter, lastFrost);
}

function lightFrostCopy(inAPlanter: boolean, plantOut: Date, lastFrost: Date): HardyCopy {
  return {
    templateId: inAPlanter
      ? 'transplant.plant_out_light_frost_planter'
      : 'transplant.plant_out_light_frost',
    condition: `the plant-out date ${formatIsoDate(plantOut)} has come before the average last frost on ${formatIsoDate(lastFrost)}, and ${NO_KILLING_NIGHT_AHEAD}`,
  };
}

function afterLastFrostCopy(inAPlanter: boolean, lastFrost: Date): HardyCopy {
  return {
    templateId: inAPlanter ? 'transplant.plant_out_planter' : 'transplant.plant_out',
    condition: `the average last frost on ${formatIsoDate(lastFrost)} has passed, and ${NO_KILLING_NIGHT_AHEAD}`,
  };
}

function transplantCopyFor(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
  plantOut: Date,
): TransplantCopy {
  const inAPlanter = growsInAPlanter(context, planting);
  const hardy = hardyCopyFor(context, crop, planting, inAPlanter, plantOut);
  return hardy === null
    ? tenderTransplantCopy(context, inAPlanter, plantOut)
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
  inAPlanter: boolean,
  plantOut: Date,
): TransplantCopy {
  const frostHasPassed = `the last frost has passed on ${formatIsoDate(plantOut)}`;
  if (!hardensOffHere(context)) {
    return {
      templateId: inAPlanter
        ? 'transplant.plant_out_greenhouse_planter'
        : 'transplant.plant_out_greenhouse',
      cropFields: plantOutFields(false),
      precondition: frostHasPassed,
    };
  }
  return {
    templateId: inAPlanter ? 'transplant.plant_out_planter' : 'transplant.plant_out',
    cropFields: plantOutFields(true),
    precondition: `the hardening-off run is finished and ${frostHasPassed}`,
  };
}

function pushTransplant(
  builder: Builder,
  item: ResolvedPlanting,
  spacing: CuratedRange,
  copy: TransplantCopy,
): void {
  const { context } = builder;
  const { crop, planting } = item;
  const bounds = windowFor('transplant', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'transplant',
    rule_id: 'transplant.plant_out',
    template_id: copy.templateId,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      ...spacingSlots(context, item, spacing),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: copy.cropFields,
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: copy.precondition,
    },
  });
}
