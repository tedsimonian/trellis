import {
  DAYS_PER_WEEK,
  differenceInDays,
  formatIsoDate,
  keepsAnOutdoorSeason,
  readinessMarkFor,
} from '@trellis/domain';
import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import { plantOutDate } from '../dates.js';
import { wasRaisedUnderCover, stageWanting } from '../stage.js';
import { windowFor } from '../family-window-limits.js';
import { type Builder, hold, push } from './builder.js';
import { warmNightsFromWithin, heldByColdGreenhouseNights } from './cold-night.js';

const POT_ON_MINIMUM_LEAD_DAYS = 14;

function plantOutTooSoonToPotOn(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): string | null {
  const plantOut = plantOutDate(context, resolved);
  if (plantOut === null) return null;
  if (heldByColdGreenhouseNights(context, resolved.crop, resolved.planting)) {
    return warmNightsTooSoonToPotOn(context);
  }
  if (differenceInDays(passDay(context), plantOut) >= POT_ON_MINIMUM_LEAD_DAYS) return null;
  return `planting out falls on ${formatIsoDate(plantOut)}, less than ${String(POT_ON_MINIMUM_LEAD_DAYS)} days away, so a bigger pot would only be moved again`;
}

function warmNightsTooSoonToPotOn(context: GenerationContext): string | null {
  const warm = warmNightsFromWithin(context, POT_ON_MINIMUM_LEAD_DAYS);
  if (warm === null) return null;
  return `the nights are forecast warm enough to plant out from ${warm}, less than ${String(POT_ON_MINIMUM_LEAD_DAYS)} days away, so a bigger pot would only be moved again`;
}

function potOnHold(context: GenerationContext, resolved: ResolvedPlanting): string | null {
  if (readinessMarkFor(resolved.planting, 'plant') === 'have_it') {
    return 'a bought plant comes in a pot sized for it, so a bigger pot would only be moved again';
  }
  if (!keepsAnOutdoorSeason(context.space)) {
    return 'the plants move straight into their own container, so a bigger pot would only be moved again';
  }
  return plantOutTooSoonToPotOn(context, resolved);
}

/**
 * Raises a pot-on card for a plant raised under cover once its stage calls for one. The stage
 * decides because no extension source publishes a lead time from germination to potting on.
 */
export function rulePotOn(builder: Builder, resolved: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = resolved;
  if (stageWanting(crop, planting, 'pot_on') === null) return;
  if (!wasRaisedUnderCover(crop, planting)) return;

  const soon = potOnHold(context, resolved);
  if (soon !== null) {
    hold(builder, 'pot_on', resolved, soon);
    return;
  }

  const bounds = windowFor('pot_on', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'pot_on',
    rule_id: 'pot_on.into_a_bigger_pot',
    template_id: 'pot_on.into_a_bigger_pot',
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      plant_count: planting.quantity,
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['stages.actions'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the roots have filled the container the plant was raised in',
    },
  });
}
