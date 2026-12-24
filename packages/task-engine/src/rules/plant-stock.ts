import { startsFromPlantingStock } from '@trellis/crop-schema/pure';
import {
  differenceInDays,
  formatIsoDate,
  keepsAnOutdoorSeason,
  type SlotValue,
} from '@trellis/domain';

import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import { plantStockWindowFor, seasonQueryIn, type SowWindow } from '../dates.js';
import { standsInAFinalPosition } from '../sowing/closed-sowing.js';
import { stageBeforePlantingOut } from '../stage.js';
import { windowFor } from '../family-window-limits.js';
import {
  type Builder,
  containerLabel,
  growsInAPlanter,
  hold,
  push,
  spacingSlots,
} from './builder.js';
import type { TemplateId } from '../templates.js';

function waitingToBePlanted(resolved: ResolvedPlanting): boolean {
  const before = stageBeforePlantingOut(resolved.crop);
  return (
    resolved.planting.status === 'active' &&
    resolved.planting.current_stage_key === before?.stage_key
  );
}

function plantStockTemplate(context: GenerationContext, resolved: ResolvedPlanting): TemplateId {
  return growsInAPlanter(context, resolved.planting)
    ? 'transplant.plant_stock_planter'
    : 'transplant.plant_stock';
}

function holdUntilTheWindow(builder: Builder, resolved: ResolvedPlanting, window: SowWindow): void {
  hold(
    builder,
    'transplant',
    resolved,
    `the planting window opens on ${formatIsoDate(window.opens)}`,
  );
}

function plantingWindowField(crop: ResolvedPlanting['crop']): string {
  return crop.sowing.plant_weeks_relative_to_first_frost === undefined
    ? 'sowing.plant_weeks_relative_to_last_frost'
    : 'sowing.plant_weeks_relative_to_first_frost';
}

function stockSlots(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  stated: {
    readonly depthMin: number;
    readonly piece: string;
    readonly spacing: NonNullable<ResolvedPlanting['crop']['sowing']['spacing_in_row_cm']>;
  },
): Record<string, SlotValue> {
  const { crop, planting } = resolved;
  return {
    plant_name: crop.common_name.toLowerCase(),
    planting_piece: stated.piece,
    container_label: containerLabel(context, planting.container_id),
    plant_depth: stated.depthMin,
    ...spacingSlots(context, resolved, stated.spacing),
  };
}

function pushPlantStock(builder: Builder, resolved: ResolvedPlanting, window: SowWindow): void {
  const { context } = builder;
  const { crop, planting } = resolved;
  const depth = crop.sowing.plant_depth_mm;
  const piece = crop.sowing.planting_piece;
  const spacing = crop.sowing.spacing_in_row_cm;
  if (depth === undefined || piece === undefined || spacing === undefined) return;
  push(builder, {
    planting_id: planting.id,
    family: 'transplant',
    rule_id: 'transplant.plant_stock',
    template_id: plantStockTemplate(context, resolved),
    slot_values: stockSlots(context, resolved, {
      depthMin: depth.min,
      piece,
      spacing,
    }),
    weather_dependent: false,
    window: windowFor(
      'transplant',
      passDay(context),
      differenceInDays(passDay(context), window.closes) + 1,
    ),
    justification: {
      crop_fields: [
        'sowing.planting_piece',
        'sowing.plant_depth_mm',
        'sowing.spacing_in_row_cm',
        plantingWindowField(crop),
      ],
      crop_version: crop.version,
      weather_rows: [],
      precondition: `the planting window is open from ${formatIsoDate(window.opens)} to ${formatIsoDate(window.closes)}`,
    },
  });
}

function stockPlantingIsDue(context: GenerationContext, resolved: ResolvedPlanting): boolean {
  if (!startsFromPlantingStock(resolved.crop)) return false;
  if (!keepsAnOutdoorSeason(context.space)) return false;
  if (!standsInAFinalPosition(context, resolved.planting)) return false;
  return waitingToBePlanted(resolved);
}

export function rulePlantStock(builder: Builder, resolved: ResolvedPlanting): void {
  const { context } = builder;
  if (!stockPlantingIsDue(context, resolved)) return;
  const window = plantStockWindowFor(seasonQueryIn(context, resolved.crop), passDay(context));
  if (window === null) {
    hold(builder, 'transplant', resolved, 'the planting window for this crop has shut');
    return;
  }
  if (passDay(context).getTime() < window.opens.getTime()) {
    holdUntilTheWindow(builder, resolved, window);
    return;
  }
  pushPlantStock(builder, resolved, window);
}
