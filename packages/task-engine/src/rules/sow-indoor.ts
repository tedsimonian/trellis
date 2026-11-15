import {
  DAYS_PER_WEEK,
  addDays,
  SOWING_LOOKAHEAD_DAYS,
  type SlotValue,
  calendarDay,
  differenceInDays,
  formatIsoDate,
  lastDayHasPassed,
} from '@trellis/domain';
import { type GenerationContext, type ResolvedPlanting, passDay } from '../context.js';
import { indoorSowWindowFor, sowingRouteFor } from '../closed-sowing.js';
import { type IndoorSowWindow, plantOutDate } from '../dates.js';
import { hardeningDaysOf, hardeningRunFor } from '../bought-plant-hardening.js';
import { hardensOffIn } from '../planting-out.js';
import { endOfTheGrowingSeason, isAnAutumnNight } from '../frost-anchor.js';
import { sowingShutNote } from '../fallback-plants.js';
import { sowIndoorFields } from '../sowing-confidence.js';
import { daysFromSowingToAStageWanting } from '../stage.js';
import { tooLateWords } from '../late-planting.js';
import { cropsThisYearIn, latePlantsOf } from '../too-late-plants.js';
import { windowWithinBand } from '../window-band.js';
import { endingWithItsSupply } from './acquire.js';
import { plantingOutAfterTheForecast } from './hardening-weather.js';
import { type Builder, type HoldDecision, hold, push } from './builder.js';
import { sowingOpensNote, sowingRangesFor } from './sowing-opens.js';
import type { TemplateId } from '../templates.js';

function sowIndoorHold(
  context: GenerationContext,
  item: ResolvedPlanting,
  window: IndoorSowWindow,
): HoldDecision | null {
  return (
    windowClosedHold(context, item, window) ??
    tooLateHold(context, item) ??
    notYetOpenHold(context, item, window)
  );
}

function windowClosedHold(
  context: GenerationContext,
  item: ResolvedPlanting,
  window: IndoorSowWindow,
): HoldDecision | null {
  if (!lastDayHasPassed(window.closes, passDay(context))) return null;
  const before =
    window.plantOut === null
      ? ''
      : `, which is ${String(window.leadWeeks)} weeks before planting out on ${formatIsoDate(window.plantOut)}`;
  return {
    reason: `the indoor sowing window closed on ${formatIsoDate(window.closes)}${before}`,
    note: sowingShutNote(context, item, cropsThisYearIn(context)),
    said: null,
  };
}

function tooLateHold(context: GenerationContext, item: ResolvedPlanting): HoldDecision | null {
  const late = latePlantsOf(context, item);
  if (late === null) return null;
  return { reason: tooLateWords(late.reason, late.plantOut), note: late.reason, said: null };
}

function notYetOpenHold(
  context: GenerationContext,
  item: ResolvedPlanting,
  window: IndoorSowWindow,
): HoldDecision | null {
  if (differenceInDays(passDay(context), window.opens) <= SOWING_LOOKAHEAD_DAYS) return null;
  return {
    reason: `the indoor sowing window opens on ${formatIsoDate(window.opens)}`,
    note: sowingOpensNote(window.opens, sowingRangesFor(context, item.crop, 'indoors')),
    said: null,
  };
}

export function ruleSowIndoor(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  if (sowingRouteFor(context, item) !== 'under_cover') return;

  const window = indoorSowWindowFor(context, item);
  if (window === null) return;

  const held = sowIndoorHold(context, item, window);
  if (held !== null) {
    hold(builder, 'sow.indoor', item, held.reason, { note: held.note });
    return;
  }
  pushSowIndoor(builder, item, window);
}

function pushSowIndoor(builder: Builder, item: ResolvedPlanting, window: IndoorSowWindow): void {
  const { context } = builder;
  const { crop, planting } = item;
  const { opens, closes } = window;
  const day = passDay(context);
  const start = day.getTime() > opens.getTime() ? day : opens;
  const bounds = endingWithItsSupply(
    context,
    planting.id,
    windowWithinBand('sow.indoor', start, Math.max(1, differenceInDays(start, closes)), closes),
  );
  const copy = sowIndoorCopy(context, item, window, start);

  push(builder, {
    planting_id: planting.id,
    family: 'sow.indoor',
    rule_id: 'sow.indoor.open_window',
    template_id: copy.templateId,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      sow_depth: crop.sowing.sow_depth_mm.min,
      ...copy.slots,
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    window_clamped_to_band: bounds.clamped,
    justification: {
      crop_fields: sowIndoorFields(window),
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: copy.precondition,
    },
  });
}

interface SowIndoorCopy {
  readonly templateId: TemplateId;
  readonly slots: Record<string, SlotValue>;
  readonly precondition: string;
}

function plantOutFloor(context: GenerationContext, item: ResolvedPlanting, ownDate: Date): Date {
  const planned = plantOutDate(context, item);
  return planned !== null && planned.getTime() > ownDate.getTime() ? planned : ownDate;
}

function readyToGoOutOn(context: GenerationContext, item: ResolvedPlanting, start: Date): Date | null {
  const toHardening = daysFromSowingToAStageWanting(item.crop, 'sow.indoor', 'harden_off');
  const run = hardeningDaysOf(context, item);
  return toHardening === null || run === null ? null : addDays(start, toHardening + run);
}

function plantedOutOn(
  context: GenerationContext,
  item: ResolvedPlanting,
  start: Date,
  ownDate: Date,
): Date {
  const plantOut = plantOutFloor(context, item, ownDate);
  const run = hardensOffIn(context.space.exposure) ? hardeningRunFor(context, item) : null;
  if (run === null) return plantOut;
  const ready = readyToGoOutOn(context, item, start);
  const floor = ready !== null && ready.getTime() > plantOut.getTime() ? ready : plantOut;
  return plantingOutAfterTheForecast(context, item, run, floor);
}

function sowIndoorCopy(
  context: GenerationContext,
  item: ResolvedPlanting,
  window: IndoorSowWindow,
  start: Date,
): SowIndoorCopy {
  const { plantOut, leadWeeks } = window;
  if (plantOut === null) {
    return {
      templateId: 'sow.indoor.indoors',
      slots: { weeks_to_planting_out: Math.round(leadWeeks) },
      precondition: `the plants keep no outdoor season, so they move to their own container ${String(leadWeeks)} weeks after sowing rather than on a frost date`,
    };
  }
  const out = plantedOutOn(context, item, start, plantOut);
  return {
    templateId: plantOutTemplate(context, window.opens),
    slots: {
      weeks_to_planting_out: Math.round(differenceInDays(start, out) / DAYS_PER_WEEK),
    },
    precondition: `the plants go out on about ${formatIsoDate(out)}`,
  };
}

type SowingSeason = 'spring' | 'before_the_autumn_frost' | 'after_the_autumn_frost';

function sowingSeasonOf(context: GenerationContext, opens: Date): SowingSeason {
  const { climate } = context;
  if (!isAnAutumnNight(climate, calendarDay(formatIsoDate(opens)))) return 'spring';
  const firstFrost = endOfTheGrowingSeason(climate, 'outdoor', opens.getUTCFullYear());
  return opens.getTime() < firstFrost.getTime()
    ? 'before_the_autumn_frost'
    : 'after_the_autumn_frost';
}

const PLANT_OUT_TEMPLATES: Readonly<
  Record<SowingSeason, { readonly outside: TemplateId; readonly greenhouse: TemplateId }>
> = {
  spring: { outside: 'sow.indoor.open_window', greenhouse: 'sow.indoor.open_window_greenhouse' },
  before_the_autumn_frost: {
    outside: 'sow.indoor.autumn',
    greenhouse: 'sow.indoor.autumn_greenhouse',
  },
  after_the_autumn_frost: {
    outside: 'sow.indoor.winter',
    greenhouse: 'sow.indoor.winter_greenhouse',
  },
};

function plantOutTemplate(context: GenerationContext, opens: Date): TemplateId {
  const templates = PLANT_OUT_TEMPLATES[sowingSeasonOf(context, opens)];
  return context.space.exposure === 'greenhouse' ? templates.greenhouse : templates.outside;
}
