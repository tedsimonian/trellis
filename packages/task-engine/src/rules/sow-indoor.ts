import {
  DAYS_PER_WEEK,
  addDays,
  SOWING_LOOKAHEAD_DAYS,
  type SlotValue,
  calendarDay,
  differenceInDays,
  formatIsoDate,
  lastDayHasPassed,
  seasonYearOfDay,
} from '@trellis/domain';
import { type GenerationContext, type ResolvedPlanting, passDay } from '../context.js';
import { indoorSowWindowFor, sowingRouteFor } from '../sowing/closed-sowing.js';
import { type IndoorSowWindow, plantOutDate } from '../dates.js';
import { hardeningDaysOf, hardeningRunFor } from '../hardening/bought-plant-hardening.js';
import { hardensOffIn } from '../planting-out.js';
import { isAnAutumnNight } from '../frost/autumn-end.js';
import { endOfTheGrowingSeason } from '../frost/frost-anchor.js';
import { sowingShutNote } from '../fallback-plants.js';
import { sowIndoorFields } from '../sowing/sowing-confidence.js';
import { daysFromSowingToAStageWanting } from '../stage.js';
import { tooLateWords } from '../late-planting.js';
import { cropsThisYearIn, latePlantsOf } from '../too-late-plants.js';
import { windowWithinFamilyLimits } from '../family-window-limits.js';
import { endingWithItsSupply } from './acquire.js';
import { plantingOutAfterTheForecast } from './hardening-weather.js';
import { type Builder, type HoldDecision, hold, push } from './builder.js';
import { sowingOpensNote, sowingRangesFor } from './sowing-opens.js';
import type { TemplateId } from '../templates.js';

function sowIndoorHold(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  window: IndoorSowWindow,
): HoldDecision | null {
  return (
    windowClosedHold(context, resolved, window) ??
    tooLateHold(context, resolved) ??
    notYetOpenHold(context, resolved, window)
  );
}

function windowClosedHold(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  window: IndoorSowWindow,
): HoldDecision | null {
  if (!lastDayHasPassed(window.closes, passDay(context))) return null;
  const before =
    window.plantOut === null
      ? ''
      : `, which is ${String(window.leadWeeks)} weeks before planting out on ${formatIsoDate(window.plantOut)}`;
  return {
    reason: `the indoor sowing window closed on ${formatIsoDate(window.closes)}${before}`,
    note: sowingShutNote(context, resolved, cropsThisYearIn(context)),
    said: null,
  };
}

function tooLateHold(context: GenerationContext, resolved: ResolvedPlanting): HoldDecision | null {
  const late = latePlantsOf(context, resolved);
  if (late === null) return null;
  return { reason: tooLateWords(late.reason, late.plantOut), note: late.reason, said: null };
}

function notYetOpenHold(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  window: IndoorSowWindow,
): HoldDecision | null {
  if (differenceInDays(passDay(context), window.opens) <= SOWING_LOOKAHEAD_DAYS) return null;
  return {
    reason: `the indoor sowing window opens on ${formatIsoDate(window.opens)}`,
    note: sowingOpensNote(window.opens, sowingRangesFor(context, resolved.crop, 'indoors')),
    said: null,
  };
}

export function ruleSowIndoor(builder: Builder, resolved: ResolvedPlanting): void {
  const { context } = builder;
  if (sowingRouteFor(context, resolved) !== 'under_cover') return;

  const window = indoorSowWindowFor(context, resolved);
  if (window === null) return;

  const held = sowIndoorHold(context, resolved, window);
  if (held !== null) {
    hold(builder, 'sow.indoor', resolved, held.reason, { note: held.note });
    return;
  }
  pushSowIndoor(builder, resolved, window);
}

function pushSowIndoor(
  builder: Builder,
  resolved: ResolvedPlanting,
  window: IndoorSowWindow,
): void {
  const { context } = builder;
  const { crop, planting } = resolved;
  const day = passDay(context);
  const start = day.getTime() > window.opens.getTime() ? day : window.opens;
  const requestedDays = Math.max(1, differenceInDays(start, window.closes));
  const bounds = endingWithItsSupply(
    context,
    planting.id,
    windowWithinFamilyLimits('sow.indoor', start, requestedDays, window.closes),
  );
  const copy = sowIndoorCopy(context, resolved, window, start);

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
    window: bounds,
    window_clamped_to_band: bounds.clamped,
    justification: {
      crop_fields: sowIndoorFields(window),
      crop_version: crop.version,
      weather_rows: [],
      precondition: copy.precondition,
    },
  });
}

interface SowIndoorCopy {
  readonly templateId: TemplateId;
  readonly slots: Record<string, SlotValue>;
  readonly precondition: string;
}

function laterOf(date: Date, other: Date | null): Date {
  return other !== null && other.getTime() > date.getTime() ? other : date;
}

function readyToGoOutOn(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  start: Date,
): Date | null {
  const toHardening = daysFromSowingToAStageWanting(resolved.crop, 'sow.indoor', 'harden_off');
  const run = hardeningDaysOf(context, resolved);
  return toHardening === null || run === null ? null : addDays(start, toHardening + run);
}

function plantedOutOn(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  start: Date,
  ownDate: Date,
): Date {
  const plantOut = laterOf(ownDate, plantOutDate(context, resolved));
  const run = hardensOffIn(context.space.exposure) ? hardeningRunFor(context, resolved) : null;
  if (run === null) return plantOut;
  return plantingOutAfterTheForecast(
    context,
    resolved,
    run,
    laterOf(plantOut, readyToGoOutOn(context, resolved, start)),
  );
}

function sowIndoorCopy(
  context: GenerationContext,
  resolved: ResolvedPlanting,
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
  const out = plantedOutOn(context, resolved, start, plantOut);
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
  const firstFrost = endOfTheGrowingSeason(
    { climate, regime: 'outdoor' },
    seasonYearOfDay(climate, opens),
  );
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
