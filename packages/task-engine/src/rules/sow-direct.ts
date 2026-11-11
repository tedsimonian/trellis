import { type CropRecord, type CuratedRange } from '@trellis/crop-schema/pure';
import {
  type ForecastDay,
  type SlotValue,
  type Exposure,
  type Planting,
  SOIL_TEMPERATURE_DEPTH_CM,
  SOWING_LOOKAHEAD_DAYS,
  calendarOf,
  differenceInDays,
  formatIsoDate,
  keepsAnOutdoorSeason,
  standsInTheOutdoorForecast,
} from '@trellis/domain';
import { directSowWindowFor, wantsDirectSowing } from '../closed-sowing.js';
import { type GenerationContext, type ResolvedPlanting, passDay } from '../context.js';
import { type SowWindow, lastOutdoorSowingWindow, sowingQueryIn } from '../dates.js';
import { dateOfFirstAutumnFrost } from '../frost-anchor.js';
import { sowingShutNote } from '../fallback-plants.js';
import { sowDirectFields } from '../sowing-confidence.js';
import { cropsThisYearIn } from '../too-late-plants.js';
import { windowWithinBand } from '../window-band.js';
import { endingWithItsSupply } from './acquire.js';
import {
  type Builder,
  type HoldDecision,
  containerLabel,
  growsInAPlanter,
  hold,
  push,
  spacingSlots,
  stated,
  todaysForecast,
  weatherRowKey,
} from './builder.js';
import { sowingHeatHold } from './sowing-heat.js';
import { type SowingRanges, sowingOpensNote, sowingRangesFor } from './sowing-opens.js';
import type { TemplateId } from '../templates.js';

function sowingWindowName(context: GenerationContext): string {
  return context.space.exposure === 'greenhouse'
    ? 'greenhouse sowing window'
    : 'outdoor sowing window';
}

function sowDirectHold(
  context: GenerationContext,
  window: SowWindow,
  soil: number | null,
  minimum: number | undefined,
  ranges: SowingRanges | null,
): HoldDecision | null {
  if (differenceInDays(passDay(context), window.opens) > SOWING_LOOKAHEAD_DAYS) {
    return sowingOpensHold(context, window, ranges);
  }
  return coldSoilHold(context, soil, minimum);
}

function sowingOpensHold(
  context: GenerationContext,
  window: SowWindow,
  ranges: SowingRanges | null,
): HoldDecision {
  const anchor = window.lateAnchored
    ? ', which is the date nine years in ten have finished frosting rather than the average'
    : '';
  return {
    reason: `the ${sowingWindowName(context)} opens on ${formatIsoDate(window.opens)}${anchor}`,
    note: sowingOpensNote(window.opens, ranges),
    said: null,
  };
}

function coldSoilHold(
  context: GenerationContext,
  soil: number | null,
  minimum: number | undefined,
): HoldDecision | null {
  if (soil === null || minimum === undefined || soil >= minimum) return null;
  return {
    reason: `soil temperature ${stated(context, soil, 'C')} is below the ${stated(context, minimum, 'C')} minimum for this crop`,
    note: { kind: 'sowing_waits_for_warmth' },
    said: null,
  };
}
export function ruleSowDirect(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop } = item;
  if (!wantsDirectSowing(context, item)) return;

  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined) return;

  const window = directSowWindowFor(context, item, weeks);
  if (window === null) {
    hold(builder, 'sow.direct', item, sowingIsOverReason(context, crop, weeks), {
      note: sowingShutNote(context, item, cropsThisYearIn(context)),
    });
    return;
  }
  sowDirectIn(builder, item, window);
}

function forecastWhereItGrows(context: GenerationContext): ForecastDay | undefined {
  return standsInTheOutdoorForecast(context.space.exposure) ? todaysForecast(context) : undefined;
}

function sowDirectIn(builder: Builder, item: ResolvedPlanting, window: SowWindow): void {
  const { context } = builder;
  const { crop } = item;
  const today = forecastWhereItGrows(context);
  const facts: SowDirectFacts = {
    window,
    today,
    minimum: crop.sowing.soil_temp_germination_min_c,
  };

  const held = sowDirectHeld(context, crop, facts);
  if (held !== null) {
    hold(builder, 'sow.direct', item, held.reason, { note: held.note, said: held.said });
    return;
  }
  pushSowDirect(builder, item, facts);
}

function sowDirectHeld(
  context: GenerationContext,
  crop: CropRecord,
  facts: SowDirectFacts,
): HoldDecision | null {
  return (
    sowDirectHold(
      context,
      facts.window,
      facts.today?.soil_temperature_c ?? null,
      facts.minimum,
      sowingRangesFor(context, crop, 'outdoors'),
    ) ?? sowingHeatHold(context, crop)
  );
}

function sowingIsOverReason(
  context: GenerationContext,
  crop: CropRecord,
  weeks: CuratedRange,
): string {
  const year = passDay(context).getUTCFullYear();
  const last = lastOutdoorSowingWindow(sowingQueryIn(context, crop, weeks), year);
  const closed = formatIsoDate(last.closes);
  if (last.dating === 'curated_band') {
    return `the last ${sowingWindowName(context)} this crop's record states shut on ${closed}`;
  }
  const frost = dateOfFirstAutumnFrost(
    context.climate,
    calendarOf(context.space),
    year,
    crop.suitability.frost_tolerance,
  );
  if (last.dating === 'overwinters') {
    return `the last sowing of this crop that could still come up before the frost on ${formatIsoDate(frost)} had to go in by ${closed}`;
  }
  return `the last sowing of this crop that could still be picked before the frost on ${formatIsoDate(frost)} had to go in by ${closed}`;
}

interface SowDirectFacts {
  readonly window: SowWindow;
  readonly today: ForecastDay | undefined;
  readonly minimum: number | undefined;
}

interface SowDirectCopy {
  readonly templateId: TemplateId;
  readonly slots: Record<string, SlotValue>;
}

function pushSowDirect(builder: Builder, item: ResolvedPlanting, facts: SowDirectFacts): void {
  const { context } = builder;
  const { crop, planting } = item;
  const { window, today, minimum } = facts;

  const day = passDay(context);
  const start = day.getTime() > window.opens.getTime() ? day : window.opens;
  const requestedDays = Math.max(1, differenceInDays(start, window.closes));
  const bounds = endingWithItsSupply(
    context,
    planting.id,
    windowWithinBand('sow.direct', start, requestedDays, window.closes),
  );
  const copy = sowDirectCopy(context, crop, planting);

  push(builder, {
    planting_id: planting.id,
    family: 'sow.direct',
    rule_id: 'sow.direct.open_window',
    template_id: copy.templateId,
    slot_values: copy.slots,
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    window_clamped_to_band: bounds.clamped,
    justification: {
      crop_fields: sowDirectFields(crop, window),
      crop_version: crop.version,
      weather_rows: today === undefined ? [] : [weatherRowKey(context, today.date)],
      observations: [],
      precondition: sowDirectPrecondition(context, window, minimum),
    },
  });
}

type SowingPlace =
  'outdoor_bed' | 'outdoor_planter' | 'greenhouse_bed' | 'greenhouse_planter' | 'indoors';

const SOW_DIRECT_TEMPLATES: Readonly<
  Record<
    Exclude<SowingPlace, 'indoors'>,
    { readonly minimumStated: TemplateId | null; readonly noMinimum: TemplateId }
  >
> = {
  outdoor_bed: {
    minimumStated: 'sow.direct.open_window',
    noMinimum: 'sow.direct.open_window_unread',
  },
  outdoor_planter: {
    minimumStated: 'sow.direct.in_a_planter',
    noMinimum: 'sow.direct.in_a_planter_unread',
  },
  greenhouse_bed: {
    minimumStated: null,
    noMinimum: 'sow.direct.in_the_greenhouse_unread',
  },
  greenhouse_planter: {
    minimumStated: null,
    noMinimum: 'sow.direct.in_a_greenhouse_planter_unread',
  },
};

const SOWING_PLACES_BY_EXPOSURE: Readonly<
  Record<Exposure, { readonly bed: SowingPlace; readonly planter: SowingPlace }>
> = {
  indoor: { bed: 'indoors', planter: 'indoors' },
  greenhouse: { bed: 'greenhouse_bed', planter: 'greenhouse_planter' },
  outdoor: { bed: 'outdoor_bed', planter: 'outdoor_planter' },
};

function sowingPlaceOf(context: GenerationContext, planting: Planting): SowingPlace {
  const places = SOWING_PLACES_BY_EXPOSURE[context.space.exposure];
  return growsInAPlanter(context, planting) ? places.planter : places.bed;
}

function sowDirectSlots(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): Record<string, SlotValue> {
  return {
    plant_name: crop.common_name.toLowerCase(),
    container_label: containerLabel(context, planting.container_id),
    sow_depth: crop.sowing.sow_depth_mm.min,
    ...spacingSlots(context, { crop, planting }, crop.sowing.spacing_in_row_cm),
  };
}

function sowDirectCopy(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): SowDirectCopy {
  const published = sowDirectSlots(context, crop, planting);
  const place = sowingPlaceOf(context, planting);
  if (place === 'indoors') return { templateId: 'sow.direct.indoors', slots: published };
  const templates = SOW_DIRECT_TEMPLATES[place];
  // Open-Meteo serves soil_temperature_0_to_7cm_mean as null whenever it likes, so no card uses it.
  const minimum = crop.sowing.soil_temp_germination_min_c;
  return minimum === undefined || templates.minimumStated === null
    ? { templateId: templates.noMinimum, slots: published }
    : { templateId: templates.minimumStated, slots: { ...published, soil_temp_min: minimum } };
}

function sowDirectPrecondition(
  context: GenerationContext,
  window: SowWindow,
  minimum: number | undefined,
): string {
  if (!keepsAnOutdoorSeason(context.space)) {
    return 'with no outdoor season here this crop can be sown on any day of the year, whatever the weather outside';
  }
  if (minimum === undefined || !standsInTheOutdoorForecast(context.space.exposure)) {
    return `the sowing window is open from ${formatIsoDate(window.opens)} to ${formatIsoDate(window.closes)}`;
  }
  const depth = stated(context, SOIL_TEMPERATURE_DEPTH_CM, 'cm');
  return `soil at ${depth} is at or above ${stated(context, minimum, 'C')}`;
}
