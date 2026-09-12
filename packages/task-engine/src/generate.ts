import {
  BASE_URGENCY_BY_FAMILY,
  FROST_BAND_LOOKAHEAD_DAYS,
  FROST_TOLERANCE_VALUES,
  GROWING_MEDIUM_NAMES,
  HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C,
  HEAT_RUN_LOOKAHEAD_DAYS,
  SOIL_TEMPERATURE_DEPTH_CM,
  SOWING_LOOKAHEAD_DAYS,
  WINDOW_BOUNDS_BY_FAMILY,
  addDays,
  assertNever,
  canHoldAFinalPosition,
  dayAndShortMonth,
  differenceInDays,
  endOfLastDay,
  facesTheOutdoorNight,
  formatIsoDate,
  formatMeasurement,
  frostWasAnswered,
  isFinalPosition,
  isResting,
  lastDayHasPassed,
  lastUsableDate,
  parseIsoDate,
  standsInTheOutdoorForecast,
  type ForecastDay,
  type FrostAnsweredDay,
  type FrostBand,
  type FrostTolerance,
  type GardenSpace,
  type GreenhouseProfile,
  type MeasurementUnit,
  type PinchStyle,
  type Planting,
  type SlotValue,
  type StageAction,
  type HeldReason,
  type TaskCandidate,
  type TaskFamily,
  type Urgency,
} from '@trellis/domain';
import {
  fieldConfidence,
  type CropHeat,
  type CropRecord,
  type CropStage,
  type CuratedRange,
  type GreenhouseTarget,
} from '@trellis/crop-schema/pure';

import {
  ACQUISITION_LEAD_DAYS,
  acquisitionDates,
  collectSupplyNeeds,
  type AcquisitionDates,
  type SupplyNeed,
} from './acquire.js';
import { confirmationsDue, type ConfirmationRequest } from './confirm.js';
import { consistencyFaultPhraseAtStage, ripenessDetail } from './crop-copy.js';
import {
  passDay,
  resolvePlantings,
  type GenerationContext,
  type ResolvedPlanting,
} from './context.js';
import { observationsDue, type ObservationRequest } from './observe.js';
import { hardensOffIn, plantOutFields, reachesTheGround } from './planting-out.js';
import { wasRaisedUnderCover } from './stage.js';
import {
  hardeningOffOpens,
  indoorSowWindow,
  type IndoorSowWindow,
  lastOutdoorSowingWindow,
  lastSowingThatMatures,
  nextSowWindow,
  plantOutDate,
  type SowWindow,
} from './dates.js';
import { askIfFinished, type FinishedTriggers } from './finished.js';
import { insistedIndoorSowWindow, insistedSowWindow } from './insisted.js';
import { dateOfFirstAutumnFrost } from './frost-anchor.js';
import { sowingOutlookFor } from './sowing-outlook.js';
import { SEED_ROUTES, seedRouteOf, type SeedRoute } from './starting.js';
import { acquireRuleId } from './supply.js';
import { containerKey, cropInContainerKey, plantingsOfTheCropInTheContainer } from './subject.js';
import { shadeStandingUntil } from './shade.js';
import { lastWateredAcross } from './watering.js';
import {
  hardeningChain,
  hardeningSchedule,
  projectedPlantingOut,
  type HardeningChain,
  type HardeningStep,
} from './hardening.js';
import {
  assumedRiseC,
  brightness,
  conditionTemplateFor,
  firstToSuffer,
  greenhouseProfileOf,
  hasReadableThermometer,
  heaterCoversNight,
  reachesCeiling,
  readingAgeHours,
  readingIsDue,
  ventingIsManual,
  type VentCeiling,
} from './greenhouse.js';
import { firstHeatRun, type HeatRun } from './heat-run.js';
import { SOW_INDOOR_FIELDS, sowDirectFields } from './sowing-confidence.js';
import {
  DEFAULT_HARVEST_TEMPLATE,
  HARVEST_TEMPLATE_BY_CATEGORY,
  HEAT_TEMPLATE_BY_RESPONSE,
  heatReliefSteps,
} from './templates.js';

/** Hours in one day, for turning a window bound in hours into a date. */
const HOURS_PER_DAY = 24;

/** Milliseconds in one hour. */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/** Days per week, for reporting a week-shaped crop field in a sentence. */
const DAYS_PER_WEEK = 7;

/**
 * The frost bands that justify a protection task.
 *
 * `watch` deliberately does not. Plan section 5.6: at 10 to 30 percent the
 * engine narrows or holds a sowing window silently and says nothing, because a
 * task the user cannot act usefully on is noise.
 */
export const PROTECTIVE_FROST_BANDS: readonly FrostBand[] = ['elevated', 'high'];

/** Urgency for a frost protection task, by band. Plan section 5.6. */
const FROST_URGENCY_BY_BAND: Readonly<Record<'elevated' | 'high', Urgency>> = {
  high: 5,
  elevated: 4,
};

/**
 * The urgency a frost task raised for a band carries, or null where the band
 * raises none.
 *
 * Exported because the frost interrupt asks the same question of tonight's own
 * band rather than of the urgency frozen onto a task days earlier, and one
 * definition of which band earns the channel is what stops the two drifting.
 *
 * @param band - The forecast day's frost band.
 * @returns The urgency, or null for a band the product raises no task for.
 */
export function frostUrgencyForBand(band: FrostBand): Urgency | null {
  return band === 'high' || band === 'elevated' ? FROST_URGENCY_BY_BAND[band] : null;
}

/**
 * How close the heat run has to be before the task earns the interrupt channel.
 *
 * One day. The notification design allows exactly one class that breaks through
 * and the frost interrupt already holds it, so a second family joining it has
 * to be held to the same test: irreversible loss inside 24 hours. A run that
 * starts tomorrow is that. A run that starts on Friday is a loss inside 72
 * hours, which is the daily digest, and putting it on the interrupt channel
 * would spend the one thing the design says must stay trustworthy.
 */
const HEAT_INTERRUPT_LEAD_DAYS = 1;

/** The run starts inside the lead time: the interrupt level. */
const HEAT_URGENCY_IMMINENT: Urgency = 5;

/** The run is further out: the digest carries it, same day. */
const HEAT_URGENCY_APPROACHING: Urgency = 4;

/**
 * The urgency of asking a gardener what their plant looks like.
 *
 * Three rather than the family's own two, and it is the whole difference
 * between a question that gets asked and one the cap never releases. Urgency 3
 * is where the table puts a closing window, "after it the job it feeds cannot
 * happen", and that is exactly what this is: sixteen of the nineteen rules are
 * gated on the stage a planting stands on, so a plant nobody has looked at
 * stops for the rest of the season rather than losing a day. Measured on the
 * seeded garden on 20 August 2026: at the family's own 2 the question lost the
 * per-space daily cap to a watering job on every day of the season and was
 * never once released.
 *
 * Not four, and not five. A frost tonight and a heat run tomorrow are losses
 * nothing can undo, and a question that outranked them would be the product
 * asking about a plant it is about to lose. It sits with sowing, transplanting,
 * harvesting and acquiring, which is the company it belongs in: each of those is
 * a thing that has to happen before the next thing is possible at all.
 *
 * It is above `minimumDigestUrgency`, so a question can reach the daily digest.
 * That is intended: one line in one digest is what stops a plant standing still
 * for a fortnight because nobody opened the app on the morning it was asked.
 *
 * The other rule in this family keeps the family's own 2. A question about a job
 * whose window has closed asks about something already over and can wait a day
 * at no cost; this cannot.
 */
const OBSERVATION_URGENCY: Urgency = 3;

/**
 * What a gardener would be told about a night nothing answered for, and the
 * whole of it.
 *
 * Two sentences rather than one because the two jobs are about two nights: the
 * frost warning walks the forecast and can be about any night in it, and a day
 * of a hardening-off run is about tonight, which the product already names that
 * way. Neither says why nothing was known, because why is a fact about this
 * product's own sourcing and the gardener is owed the consequence instead.
 *
 * They are the two this file names rather than writes in place. Every other
 * gardener sentence here is built where its gate decides, out of that gate's own
 * figures, and everything a rule says beyond it is `HeldCandidate.reason`, which
 * is for the log.
 *
 * **Neither of these two reaches a gardener today, and that is a fact about the
 * readers rather than about these words.** The one surface that draws a held
 * sentence is a cancellation entry, and no withdrawal can select either of
 * these: `unjustifiedWeatherTasks` keeps a card whose own night went unanswered
 * rather than taking it back, and a hardening-off window is one day long, so
 * such a card is never withdrawn at all. The wording is kept because a string
 * that can reach a gardener has to be safe before it does, and both would
 * otherwise be written in a hurry on the day some reader starts drawing one.
 */
const NOTHING_SAID_ABOUT_THAT_NIGHT = 'nothing said whether that night would be frosty';

/** The same sentence about tonight, which is the only night a run step is about. */
const NOTHING_SAID_ABOUT_TONIGHT = 'nothing said whether tonight would be frosty';

/** A candidate the generator declined to produce, and the reason a person would give. */
export interface HeldCandidate {
  readonly family: TaskFamily;
  readonly crop_slug: string;
  readonly planting_id: string;
  /**
   * Why, in a sentence written for a log and read by a developer.
   *
   * Uncapped, ungated and free to say anything a rule knows, which is what it
   * is for: `pnpm simulate` prints it, the engine files it as the event's own
   * `detail`, and the sweeps that measure the product's silence count it. It
   * names models, cells, dates and the product's own machinery freely, because
   * every reader of it is a person debugging this.
   *
   * **No gardener ever reads it.** See `said`, which is the half they do.
   */
  readonly reason: string;
  /**
   * The whole of what a gardener may be told about this hold, or null.
   *
   * Null is the ordinary answer, and it means the product says nothing beyond
   * the sentence it already publishes for a job whose weather went away. A rule
   * with something worth saying writes it here, and what it writes is gardener
   * copy: no model, no cell, no calendar date and none of this engine's own
   * vocabulary.
   *
   * **The split is the point, and one string serving both audiences is the
   * failure it exists to stop.** `reason` above was the diary's sentence until
   * 12 September 2026, so a line written for a terminal was landing verbatim in
   * an append-only book the product asks a gardener to trust: one of them told
   * them which national models had answered for their garden. `held.ts` had
   * already settled the same question for the wire, in the same words.
   */
  readonly said: string | null;
  /**
   * The one fact from the closed vocabulary a gardener may be told, or null.
   *
   * Null is the ordinary answer and the safe one. `@trellis/domain`'s `held.ts`
   * holds the whole set and says why it is closed: a rule added tomorrow states
   * nothing to anybody until somebody writes its entry, which is the same rule
   * a crop field marked low confidence already lives under.
   */
  readonly note: HeldReason | null;
  /**
   * The day of the forecast this hold is about, or null where it is about none.
   *
   * Null is the ordinary answer: a rule that looks at the garden as it stands
   * declines the job itself, and its sentence is true of today whatever day the
   * job would have fallen on. The frost walk is the exception, because it steps
   * the forecast night by night and so files several holds about one plant in
   * one pass, each about a different night.
   *
   * It travels with the hold because a hold is read back as the reason a card
   * was taken off the plan, and a weather card is about one day: `heldReasonFor`
   * in `apps/engine/src/pipeline/revalidate.ts` writes that reason into the
   * gardener's own diary, so a hold about one night standing in for a card about
   * another files a sentence that is not true. It is a calendar date on the
   * garden's own calendar, which is how a card's day is read there too.
   */
  readonly about_day: string | null;
}

/**
 * A rule's decision not to raise a job: the log's sentence, and what may be said.
 *
 * The three travel together because they are one decision made in one place. A
 * rule that worked out its sentence in one branch and its note in another would
 * have two ladders of gates to keep in step, and the note would drift onto the
 * wrong branch the first time either moved.
 */
interface HoldDecision {
  readonly reason: string;
  readonly note: HeldReason | null;
  /**
   * The gardener's own sentence, where this gate has one. See `HeldCandidate.said`.
   *
   * Null is the ordinary answer and means the product says no more than it
   * already publishes. It is stated rather than left out, so a gate written
   * tomorrow has to answer the question rather than inherit a default: the gates
   * of a family whose card can be taken back are the ones whose answer a
   * gardener reads in the book for the rest of the season.
   */
  readonly said: string | null;
}

/** What one generation pass produces. */
export interface GenerationResult {
  readonly candidates: readonly TaskCandidate[];
  readonly held: readonly HeldCandidate[];
}

interface Builder {
  readonly context: GenerationContext;
  readonly candidates: TaskCandidate[];
  readonly held: HeldCandidate[];
}

/**
 * A measurement as the gardener reads it.
 *
 * The only way this file states one. Every held reason and every precondition is
 * prose a person eventually sees, in the simulator today and in the diary when it
 * stops holding, so amendment A6 applies to them exactly as it does to a task:
 * the unit comes from the gardener's setting and never from the sentence.
 *
 * @param context - The generation context, which carries the two unit settings.
 * @param value - The figure, in the unit its source stated it in.
 * @param unit - That unit.
 * @returns The figure and its unit together.
 */
function stated(context: GenerationContext, value: number, unit: MeasurementUnit): string {
  return formatMeasurement({ value, unit }, context.units);
}

/**
 * The forecast row for the day the pass is standing on, or nothing where the
 * forecast does not reach it.
 *
 * Found by `context.today`, which is the garden's own calendar day, rather than
 * by the UTC date of the pass instant. The two are the same date in every
 * replay, because a replay runs each day at that day's own UTC midnight, and
 * they are different dates for a real pass far enough from UTC: a Seoul pass at
 * five in the morning would read the row for yesterday.
 *
 * `candidateId` below is deliberately not moved onto it. That one is an
 * identity rather than a reading of the calendar, and re-keying it would mint a
 * fresh candidate for every job in every live garden on the day it shipped.
 *
 * @param context - The generation context.
 * @returns Today's forecast row, or undefined.
 */
function todaysForecast(context: GenerationContext): ForecastDay | undefined {
  return context.forecast.days.find((day) => day.date === context.today);
}

function weatherRowKey(context: GenerationContext, date: string): string {
  return `cell:${context.forecast.cell_key}:${date}`;
}

/**
 * A deterministic candidate identifier.
 *
 * The same context must produce the same identifier, or a replayed season would
 * generate a fresh set of rows every run and duplicate suppression would never
 * fire. Nothing random and nothing clock-derived goes into it.
 */
function candidateId(
  context: GenerationContext,
  plantingId: string,
  family: TaskFamily,
  /**
   * What tells two candidates of one family for one planting apart, on a day
   * when both are offered. Empty for every family whose rules produce at most
   * one candidate per planting, which is all of them but `acquire`: seed and
   * fill are two jobs and the same planting can want both.
   */
  variant = '',
): string {
  return `${context.space.id}:${plantingId}:${family}${variant}:${formatIsoDate(context.at)}`;
}

/**
 * A window that fits its family's bounds.
 *
 * The requested length is clamped rather than accepted, because plan section
 * 5.4 makes window length a property of the family and not of the rule. A
 * weather-dependent task with a long window would still be on the list after
 * the forecast that justified it had changed, which is exactly the tension
 * short windows exist to resolve.
 */
function windowFor(
  family: TaskFamily,
  start: Date,
  requestedDays: number,
): { start: Date; end: Date } {
  const bounds = WINDOW_BOUNDS_BY_FAMILY[family];
  const requestedHours = requestedDays * HOURS_PER_DAY;
  const hours = Math.min(bounds.maxHours, Math.max(bounds.minHours, requestedHours));
  return { start, end: new Date(start.getTime() + hours * MILLISECONDS_PER_HOUR) };
}

/** A window, and whether the band it came from is what ended it. */
interface BandedWindow {
  readonly start: Date;
  readonly end: Date;
  /** True when the band closed the window before its family's floor was reached. */
  readonly clamped: boolean;
}

/**
 * A window that fits its family's bounds and never outlives the calendar band
 * it was read from.
 *
 * Four rules take their timing from a band the season itself closes, and the
 * family floor in `WINDOW_BOUNDS_BY_FAMILY` is blind to it. That floor is right
 * in the general case, which is why it exists: a job offered with a two-day
 * window in April is a job the gardener has no room to plan around. It is wrong
 * at the end of a band, where it gave a sowing offered two days before its
 * window shut a whole week to be done in, and so let the product put a due date
 * on a sowing after the day it had itself decided was too late.
 *
 * The band closes at the end of its own last day rather than at the midnight
 * that starts it. That is the same day the rules' own hold gates still offer the
 * job on, and it is the day the copy names, so the gardener keeps the whole of
 * the closing day rather than losing it to an off-by-one. `endOfLastDay` is that
 * instant, and it is read from `@trellis/domain` rather than added here, because
 * every gate that decides whether a band is over has to reach the same midnight
 * this one clamps a card to.
 *
 * @param family - The task family, which supplies the floor and the ceiling.
 * @param start - When the window opens.
 * @param requestedDays - What the rule would like, before either bound applies.
 * @param bandCloses - The last day of the band, at UTC midnight.
 * @returns The window, and whether the band is what ended it.
 */
function windowWithinBand(
  family: TaskFamily,
  start: Date,
  requestedDays: number,
  bandCloses: Date,
): BandedWindow {
  const unclamped = windowFor(family, start, requestedDays);
  const bandEnds = endOfLastDay(bandCloses);
  if (unclamped.end.getTime() <= bandEnds.getTime()) return { ...unclamped, clamped: false };
  return { start, end: bandEnds, clamped: true };
}

function stageFor(crop: CropRecord, stageKey: string): CropStage | undefined {
  return crop.stages.find((stage) => stage.stage_key === stageKey);
}

function greenhouseTargetFor(crop: CropRecord, stageKey: string): GreenhouseTarget | undefined {
  return crop.greenhouse.targets.find((target) => target.stage_key === stageKey);
}

/**
 * The stage a growing planting is at, when that stage asks for an action.
 *
 * Most rules begin the same way: the planting has to be in the ground, and the
 * stage it is at has to list the action in its `actions`. Task volume is a
 * property of the crop record rather than of the engine, and this is the one
 * place that reads it.
 *
 * @param crop - The curated record.
 * @param planting - The planting being considered.
 * @param action - The stage action the rule implements.
 * @returns The stage, or null when the rule has nothing to do.
 */
function stageWanting(crop: CropRecord, planting: Planting, action: StageAction): CropStage | null {
  if (planting.status !== 'active') return null;
  const stage = stageFor(crop, planting.current_stage_key);
  return stage?.actions.includes(action) === true ? stage : null;
}

function containerLabel(context: GenerationContext, containerId: string): string {
  return (
    context.space.containers.find((container) => container.id === containerId)?.label ?? containerId
  );
}

function push(
  builder: Builder,
  candidate: Omit<TaskCandidate, 'id' | 'garden_space_id' | 'urgency' | 'subject_task_id'> & {
    urgency?: Urgency;
    /** Only `observe.confirm` asks about another task, so every other rule omits this. */
    subject_task_id?: string;
  },
  variant = '',
): void {
  const { context } = builder;
  builder.candidates.push({
    ...candidate,
    id: candidateId(context, candidate.planting_id ?? 'space', candidate.family, variant),
    garden_space_id: context.space.id,
    urgency: candidate.urgency ?? BASE_URGENCY_BY_FAMILY[candidate.family],
    subject_task_id: candidate.subject_task_id ?? null,
  });
}

/**
 * What a hold carries besides the log's own sentence, where the rule has any of
 * it to give.
 *
 * One bag rather than three positional defaults, because the three are
 * independent: the frost walk names a night and carries no closed-vocabulary
 * fact, the three rules that carry a note name no day, and a rule may have
 * something for a gardener without either.
 */
interface HoldFacts {
  /** The one fact from the closed vocabulary a gardener may be told. */
  readonly note?: HeldReason | null;
  /** The forecast day the hold is about, where the rule is walking days. */
  readonly aboutDay?: string | null;
  /** The gardener's own sentence, where this rule has written one. */
  readonly said?: string | null;
}

/**
 * A rule's own sentence, and the gardener's beside it where the rule has one.
 *
 * The pair travels together for the same reason `HoldDecision` keeps a reason
 * and its note together: a gate that worked out its log sentence in one branch
 * and its gardener sentence in another would be two ladders to keep in step.
 */
interface HoldWords {
  readonly reason: string;
  readonly said: string | null;
}

/** A rule that has nothing for a gardener beyond what the product already says. */
function forTheLogAlone(reason: string): HoldWords {
  return { reason, said: null };
}

function hold(
  builder: Builder,
  family: TaskFamily,
  item: ResolvedPlanting,
  reason: string,
  facts: HoldFacts = {},
): void {
  builder.held.push({
    family,
    crop_slug: item.crop.slug,
    planting_id: item.planting.id,
    reason,
    said: facts.said ?? null,
    note: facts.note ?? null,
    about_day: facts.aboutDay ?? null,
  });
}

/**
 * Why direct sowing cannot happen today, or null when nothing is in the way.
 *
 * Kept apart from the rule that emits the task so that each gate reads as one
 * sentence. The order matters: a not-yet-open window is a fact about the date
 * and a cold soil is a fact about this particular year, and the most general
 * answer is the useful one. The third gate, having no window left at all, is the
 * caller's, because `nextSowWindow` answers it by returning nothing.
 *
 * **A day with no soil reading stands aside rather than refusing**, which is
 * what lets a plan reach past the forecast horizon to the autumn frost. A
 * sowing rests on the calendar and the record; the soil is this year's
 * correction to that, and there is no correction to make on a day the forecast
 * does not cover. `late-sowing.test.ts` holds it, and the shortlist's own guard
 * in `apps/app/src/onboarding/silenced-sowing.test.ts` rests on it: a crop the
 * plant list offers has to be a crop the engine really builds a sowing for.
 *
 * @param context - The generation context, which carries the pass's own day and the climate.
 * @param window - The frost-anchored window computed by the caller.
 * @param soil - Today's soil temperature in degrees Celsius, or null when unknown.
 * @param minimum - The crop's germination minimum, or undefined when unpublished.
 * @param lastSowingOn - The last day a sowing of this crop is taken here this
 *        year, or null where the record states none. Only the first gate uses
 *        it, and only to say the second half of a sentence a phone may draw.
 * @returns The reason to hold, or null to go ahead.
 */
function sowDirectHold(
  context: GenerationContext,
  window: SowWindow,
  soil: number | null,
  minimum: number | undefined,
  lastSowingOn: string | null,
): HoldDecision | null {
  if (differenceInDays(passDay(context), window.opens) > SOWING_LOOKAHEAD_DAYS) {
    const anchor = window.lateAnchored
      ? ', which is the date nine years in ten have finished frosting rather than the average'
      : '';
    return {
      reason: `the outdoor sowing window opens on ${formatIsoDate(window.opens)}${anchor}`,
      note: sowingOpensNote(window.opens, lastSowingOn),
      // No sentence for the book. A sowing window is weather-independent, so no
      // withdrawal can reach one of these gates at all.
      said: null,
    };
  }
  if (soil !== null && minimum !== undefined && soil < minimum) {
    // No note. The two figures are temperatures, and the design system publishes
    // no sentence stating a soil temperature to a gardener, so this is a hold
    // the phone stays silent about rather than one it explains.
    return {
      reason: `soil temperature ${stated(context, soil, 'C')} is below the ${stated(context, minimum, 'C')} minimum for this crop`,
      note: null,
      said: null,
    };
  }
  return null;
}

/**
 * The sowing-is-still-ahead fact, or nothing where only half of it is known.
 *
 * Both days or neither. `notSownUntilLine` on the phone names the day a sowing
 * opens and the last day one is taken, and a crop whose record states no last
 * sowing has no second half for that sentence, so it says nothing at all rather
 * than half of it.
 *
 * @param opens - The day the window this rule is waiting on opens.
 * @param lastSowingOn - The last day a sowing is taken here this year, or null.
 * @returns The closed-vocabulary fact, or null.
 */
function sowingOpensNote(opens: Date, lastSowingOn: string | null): HeldReason | null {
  if (lastSowingOn === null) return null;
  return { kind: 'sowing_opens', opens_on: formatIsoDate(opens), last_sowing_on: lastSowingOn };
}

/**
 * The last day a sowing of this crop is taken in this space this year.
 *
 * Read off `sowingOutlookFor`, which is the one judgement about starting a crop
 * in a place that the crop shortlist and the sowing rules already share. Working
 * it out here from the record's own offset would be a second answer to a
 * question this repository keeps one answer to, and the two would come to
 * disagree about one crop on one day.
 *
 * @param context - The generation context, for the cell, the day and the space.
 * @param crop - The curated record.
 * @returns The day, as `YYYY-MM-DD`, or null where the record states no sowing.
 */
function lastSowingDayFor(context: GenerationContext, crop: CropRecord): string | null {
  const outlook = sowingOutlookFor(crop, context.climate, passDay(context), context.space.exposure);
  if (outlook.kind !== 'available' || outlook.closes === null) return null;
  return formatIsoDate(outlook.closes);
}

/**
 * Whether the place this planting names is one a crop is grown on to harvest in.
 *
 * Two questions and neither one is the roof on its own. The space has to be
 * able to hold a final position at all, which a dwelling cannot, and the
 * container the planting sits in has to be one, which a windowsill tray is not.
 * `canHoldAFinalPosition` and `isFinalPosition` in `@trellis/domain` are both
 * halves, so every reader of the line reads one definition rather than its own.
 *
 * A container the space does not have is not a final position either. The
 * validator refuses such a candidate outright, and answering false here means
 * no rule ever builds one to be refused.
 *
 * **Two families ask it and they ask it of the same place.** A direct sowing
 * puts the seed there and planting out puts the plant there, so a space with
 * nowhere final in it can offer neither, and a space with somewhere final in it
 * can offer both. That is why this is named for the place rather than for the
 * sowing it was written for on 20 August 2026: `ruleTransplant` used to read
 * `exposure === 'outdoor'`, so a plant raised in a greenhouse was sown and then
 * stood still for the rest of the season with no way into the bed beside it.
 *
 * @param context - The generation context, for the space and its containers.
 * @param planting - The planting, for the container it names.
 * @returns Whether the crop would be grown on to harvest where it stands.
 */
function standsInAFinalPosition(context: GenerationContext, planting: Planting): boolean {
  const { space } = context;
  if (!canHoldAFinalPosition(space.exposure)) return false;
  const container = space.containers.find((row) => row.id === planting.container_id);
  return container !== undefined && isFinalPosition(container.kind);
}

/**
 * Whether a plant raised here has to be hardened off before it is planted out.
 *
 * The one question the roof really does answer on its own, and the reason this
 * is not folded into the line above. Hardening off is acclimatising a soft
 * plant to being *outdoors*: to full sun, to wind and to the night. A plant that
 * moves from a tray on the bench into the bed under the same glass meets none of
 * those, so a run of fourteen daily cards asking a greenhouse gardener to put
 * their plants outside for an hour would be asking for something the job does
 * not need and the space does not do.
 *
 * So it is skipped rather than emitted empty, and `transplantHold` reads the
 * same answer: a run that is never offered may not be a reason to refuse the
 * planting out that follows it, or the plant is held for a fortnight it can
 * never serve.
 *
 * A bought plant is the same answer for the same reason. One raised at a garden
 * centre and carried into a greenhouse has gone from under cover to under cover.
 *
 * @param context - The generation context, for the space.
 * @returns Whether the hardening-off run means anything in this space.
 */
function hardensOffHere(context: GenerationContext): boolean {
  return hardensOffIn(context.space.exposure);
}

/**
 * Whether each way of starting a seed could ever be built for this planting
 * here, with the calendar left out of it.
 *
 * A total record over the two, so a third way of starting a seed fails to
 * compile here rather than being silently unplannable. Each entry is that rule's
 * own standing gates and nothing else: what the curated record says the crop
 * takes, and what the place can do about it.
 *
 * **Nothing in either entry moves as the year does**, and that is the property
 * `sowingRouteFor` rests on. A gate that read a window would make which of the
 * two sowings a planting is on a fact about the morning it was asked on, which
 * is the non-determinism this whole judgement exists to take out.
 *
 * **A bed under glass is a final position.** Until 20 August 2026 the direct
 * entry read `exposure === 'outdoor'`, which was `data/enums/propagation_method
 * .yaml`'s own wording repeated back, and it left a greenhouse gardener with
 * nothing to sow: every window under cover in the Minneapolis climate has shut
 * by 19 April, and fourteen of the thirty-five curated records state no other
 * way of starting. Gardeners really do sow radish straight into a greenhouse
 * bed. The vocabulary was what was wrong, and it has been widened to say so.
 *
 * **A sowing under cover is a promise to plant out**, so `reachesTheGround` is
 * that route's own standing gate: where a curated figure the move itself rests
 * on is marked low, the move can never be offered and the promise must not be
 * made. See `planting-out.ts`.
 */
const ROUTE_STANDS_HERE: Readonly<
  Record<SeedRoute, (context: GenerationContext, item: ResolvedPlanting) => boolean>
> = {
  where_it_grows: (context, item) =>
    item.crop.sowing.propagation_methods.includes('direct_sow') &&
    standsInAFinalPosition(context, item.planting),
  under_cover: (context, item) =>
    item.crop.sowing.propagation_methods.includes('sow_indoor_transplant') &&
    reachesTheGround(item.crop, context.space.exposure),
};

/**
 * Which of the two sowings this planting takes, or null where it takes neither.
 *
 * **One planting reaches one sowing rule, and that is the whole of this
 * function.** Until 12 September 2026 there was no such judgement: each rule
 * asked the status, the source, the crop's published methods and the place, and
 * neither asked `plantings.raised_under_cover`. Sixteen of the thirty-five
 * curated records publish both ways of starting, so one planting of any of them
 * reached both rules, and `RULES` runs the direct sowing first. A basil chosen
 * in a Minneapolis bed on 15 January was held by both on the same morning and
 * the day carried two notes about it saying different things; a sunflower in the
 * same bed on 19 April had both rules build a card. Which of the two a gardener
 * read first was rule order, and rule order is not a source of truth.
 *
 * **The gardener's own answer decides it.** `plantings.raised_under_cover` is
 * where they put it, through the route question both flows that create a
 * planting ask, and `seedRouteOf` is the one reading of that pair. An answer
 * naming a route this record or this place cannot take is answered with silence
 * rather than with the other route: a gardener who said they would raise it
 * under cover is not asking to be told to sow it in the bed.
 *
 * **Where the planting says nothing, the product may act only where it would
 * never have asked.** A planting carries no answer where the gardener was never
 * put the question, and the product only ever puts it where more than one route
 * can be planned: `plannableRouteCount` in `starting.ts` is that test, and
 * `route.ts` reads it so that "a radish is sown where it will grow" is never
 * asked about. So exactly one standing route is not a tie to be broken, it is a
 * question that was already answered before anybody could have been asked, and
 * refusing to plan it would leave a chosen crop with no sowing at all. Two
 * standing routes with no answer beside them is the real silence: it is the one
 * thing only the gardener knows, and neither the record, the place nor the order
 * of this file may stand in for them.
 *
 * **Nothing the product writes reaches that silence**, and it is settled where
 * the pick is made rather than guessed at here: `routesAfterPicks` records the
 * recommendation where there is one and `insistedRouteFor` where there is none,
 * so both flows that create a planting put an answer on it. The silence is a
 * planting written before either did, or one written by hand into a fixture.
 *
 * @param context - The generation context, for the space.
 * @param item - The planting and the curated record behind it.
 * @returns The route, or null where no sowing may be offered at all.
 */
function sowingRouteFor(context: GenerationContext, item: ResolvedPlanting): SeedRoute | null {
  const { planting } = item;
  if (planting.status !== 'planned' || planting.source !== 'seed') return null;
  const standing = SEED_ROUTES.filter((route) => ROUTE_STANDS_HERE[route](context, item));
  const chosen = seedRouteOf(planting);
  if (chosen !== null) return standing.includes(chosen) ? chosen : null;
  return standing.length === ONE_ROUTE ? (standing[0] ?? null) : null;
}

/** How many routes have to stand for an unanswered planting to be planned at all. */
const ONE_ROUTE = 1;

/**
 * Whether a direct sowing could ever be offered for this planting.
 *
 * The route and nothing else, because `sowingRouteFor` has already asked every
 * question this used to ask for itself: the planting is chosen and not in the
 * ground, it began as a seed, the place it would go into is a final position,
 * and the record says the crop can be sown where it grows.
 *
 * @param context - The generation context, for the space.
 * @param item - The planting and the curated record behind it.
 * @returns Whether to go on and read the calendar.
 */
function wantsDirectSowing(context: GenerationContext, item: ResolvedPlanting): boolean {
  return sowingRouteFor(context, item) === 'where_it_grows';
}

/**
 * Direct sowing, gated on both the frost-anchored window and the soil.
 *
 * Two gates rather than one, because a calendar date says when the season has
 * usually arrived and a soil temperature says whether it has arrived this year.
 * Plan section 7.3 states the crop record in exactly those terms: sow so many
 * weeks either side of the last frost, once the soil reaches a temperature.
 */
function ruleSowDirect(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop } = item;
  if (!wantsDirectSowing(context, item)) return;

  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined) return;

  const window =
    nextSowWindow(crop, context.climate, passDay(context), weeks) ??
    insistedSowWindow(context, item, weeks);
  if (window === null) {
    hold(builder, 'sow.direct', item, sowingIsOverReason(context, crop, weeks));
    return;
  }

  const today = todaysForecast(context);
  const facts: SowDirectFacts = {
    window,
    today,
    minimum: crop.sowing.soil_temp_germination_min_c,
  };

  const held = sowDirectHold(
    context,
    facts.window,
    today?.soil_temperature_c ?? null,
    facts.minimum,
    lastSowingDayFor(context, crop),
  );
  if (held !== null) {
    hold(builder, 'sow.direct', item, held.reason, { note: held.note });
    return;
  }
  pushSowDirect(builder, item, facts);
}

/**
 * Why there is no sowing left for this crop this year.
 *
 * Two sentences rather than one, because two different things shut a sowing
 * window and only one of them is the frost. A late window really does end where
 * the season leaves no time to reach picking, and naming the frost beside the
 * date is what makes that sentence answer the gardener's next question. A crop
 * that ran out of the curated band its own sources publish has no frost in the
 * story at all, and naming one is a claim about the gardener's garden that is
 * not true of it.
 *
 * **It named the frost either way until 21 August 2026, and on two crops that
 * was false.** Cantaloupe and watermelon shut on 5 May in Minneapolis, which is
 * the far end of their curated band; their own countback from the frost allows a
 * sowing until 2 July, so the held reason blamed a frost eight weeks after the
 * real deadline. `SowWindow.dating` is which of them shut it.
 *
 * **An overwintering autumn sowing is the third sentence and it names a
 * different race.** That window ends where the seed could no longer come up
 * before the cold, not where the crop could no longer be picked, so saying
 * picking would be false about a crop that is picked the following year.
 *
 * The band's own sentence claims nothing beyond the record, because there are
 * three ways to reach it and only one of them is the record stating no late
 * sowing: a record with no span for a countback to work on has none either, and
 * so does a crop whose countback lands inside the band. Saying "and no later
 * sowing" would be true of the first and wrong about the other two.
 *
 * @param context - The generation context, which carries the pass's own day and the climate.
 * @param crop - The curated record.
 * @param weeks - The record's own offset from the last frost, in weeks.
 * @returns The reason, in the shape every other held reason takes.
 */
function sowingIsOverReason(
  context: GenerationContext,
  crop: CropRecord,
  weeks: CuratedRange,
): string {
  const year = passDay(context).getUTCFullYear();
  const last = lastOutdoorSowingWindow(crop, context.climate, year, weeks);
  const closed = formatIsoDate(last.closes);
  if (last.dating === 'curated_band') {
    return `the last outdoor sowing window this crop's record states shut on ${closed}`;
  }
  const frost = dateOfFirstAutumnFrost(context.climate, year, crop.suitability.frost_tolerance);
  if (last.dating === 'overwinters') {
    return `the last outdoor sowing of this crop that could still come up before the frost on ${formatIsoDate(frost)} had to go in by ${closed}`;
  }
  return `the last outdoor sowing of this crop that could still be picked before the frost on ${formatIsoDate(frost)} had to go in by ${closed}`;
}

/**
 * Everything the direct sowing task is built from, once the gates have passed.
 *
 * The day's soil reading is deliberately not here. It is what the gate reads and
 * it never reaches the card, so it is a local in `ruleSowDirect` rather than a
 * fact the task is built from; `sowDirectCopy` says why that matters.
 */
interface SowDirectFacts {
  readonly window: SowWindow;
  /** Today's forecast row, or undefined when the forecast does not reach today. */
  readonly today: ForecastDay | undefined;
  readonly minimum: number | undefined;
}

/** The template a direct sowing takes, and the slots that template asks for. */
interface SowDirectCopy {
  readonly templateId: string;
  readonly slots: Record<string, SlotValue>;
}

/**
 * Emits the direct sowing task.
 *
 * The task's own window runs from today, or from the day the sowing window
 * opens when that is still ahead, to the day it closes.
 */
function pushSowDirect(builder: Builder, item: ResolvedPlanting, facts: SowDirectFacts): void {
  const { context } = builder;
  const { crop, planting } = item;
  const { window, today, minimum } = facts;

  const day = passDay(context);
  const start = day.getTime() > window.opens.getTime() ? day : window.opens;
  const requestedDays = Math.max(1, differenceInDays(start, window.closes));
  const bounds = windowWithinBand('sow.direct', start, requestedDays, window.closes);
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

/**
 * Which of the two direct sowing templates this crop is on, and the slots that
 * template asks for.
 *
 * **Nothing that varies day to day may reach this function, and that is what it
 * exists to guarantee.** The card would otherwise be a card whose shape follows
 * the vendor: the forecast decides which of two sentences a gardener reads about
 * one job, and it decides it again on every pass. The only input is the crop
 * record, and the record cannot move mid-season. Do not add the day's forecast
 * as a parameter here.
 *
 * The duplicate rule is no longer what stops it, and that changed on 30 August
 * 2026. `rejectForDuplicate` in `validate.ts` composed `isTheSameJob`, which
 * folds on `workGroupOf(template_id)` rather than on the identifier, and both
 * direct sowing templates carry `work_group: 'sow.direct'`, so a day-chosen
 * template no longer splits one job into two. The conclusion above stands on
 * its own without it and is the reason to keep this function on the record
 * alone.
 *
 * That is also why the fuller template states the crop's own germination
 * minimum and never the day's soil reading. The reading is the volatile figure:
 * Open-Meteo serves `soil_temperature_0_to_7cm_mean` as null whenever it likes,
 * and the forecast covers a week where a plan covers a season, so a card built
 * on it is a card whose shape follows the vendor. It was built on it until 23
 * August 2026, first as `soil ?? 0`, which put nought degrees into a slot a
 * gardener is shown on the card, and then as a second template chosen by the
 * day, which is the shape above. The soil gate itself is unchanged and still
 * reads the day: `sowDirectHold` refuses a morning whose measured reading is
 * below the minimum.
 *
 * Eight of the thirty-five curated records publish no minimum, so those crops
 * are always on the unread template and the other twenty-seven always on the
 * fuller one, on every day of every year.
 *
 * Choosing the template and filling its slots is one function on purpose. They
 * were two, each restating the same predicate about the same two values, and a
 * candidate is only valid while the two agree: a template whose required slots
 * the candidate does not fill is refused by `rejectForMissingSlots`, which is
 * the silent failure where a sowing job never appears and there is no Done to
 * press.
 *
 * @param context - The generation context, which carries the space's containers.
 * @param crop - The curated record the sowing is of.
 * @param planting - The planting being sown.
 * @returns The template identifier and the slot values that template asks for.
 */
function sowDirectCopy(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): SowDirectCopy {
  const spacing = crop.sowing.spacing_in_row_cm;
  const published: Record<string, SlotValue> = {
    plant_name: crop.common_name.toLowerCase(),
    container_label: containerLabel(context, planting.container_id),
    sow_depth: crop.sowing.sow_depth_mm.max,
    // Unreachable by construction, and `propagation-completeness` in
    // `packages/crop-schema/src/lint.ts` is what makes it so: a record that
    // publishes `direct_sow` and states no standing spacing is refused rather
    // than curated. That rule holds the whole argument, including why the
    // spacing is refused where the germination minimum below is given a template
    // of its own instead. The branch stays because the schema marks the field
    // optional, and leaving the slot out is still the right answer for a record
    // that never passed `pnpm crops:validate`: the validator drops the candidate
    // rather than the card telling a gardener to thin the row to nothing.
    ...(spacing === undefined ? {} : { spacing: spacing.max }),
  };

  const minimum = crop.sowing.soil_temp_germination_min_c;
  return minimum === undefined
    ? { templateId: 'sow.direct.open_window_unread', slots: published }
    : { templateId: 'sow.direct.open_window', slots: { ...published, soil_temp_min: minimum } };
}

/**
 * What has to be true for the sowing task to stand.
 *
 * A crop with no published germination minimum has only the calendar to stand
 * on, so the sentence says the calendar rather than naming a number nobody
 * curated.
 */
function sowDirectPrecondition(
  context: GenerationContext,
  window: SowWindow,
  minimum: number | undefined,
): string {
  if (minimum === undefined) {
    return `the sowing window is open from ${formatIsoDate(window.opens)} to ${formatIsoDate(window.closes)}`;
  }
  const depth = stated(context, SOIL_TEMPERATURE_DEPTH_CM, 'cm');
  return `soil at ${depth} is at or above ${stated(context, minimum, 'C')}`;
}

/**
 * What the succession chain for one crop in one space currently looks like.
 *
 * Read off the plantings rather than off a plan, which is the whole point of the
 * family. The gardener who sowed three days late has a `started_on` three days
 * late, so every sowing after it moves with them, and the gardener who never
 * confirmed the first sowing has no `started_on` at all and is never asked for
 * the second.
 */
interface SuccessionChain {
  /**
   * The planting that speaks for the chain, or null when the space holds none of
   * this crop. One planting speaks, so a bed holding four batches of radish
   * produces one succession candidate rather than four.
   */
  readonly speaker: string | null;
  /** When the most recent batch actually went in, or null when none is confirmed. */
  readonly lastSownOn: Date | null;
  /** True when a batch is chosen and not yet in the ground, which `sow.direct` already owns. */
  readonly awaitingSowing: boolean;
}

/**
 * The date a planting actually went into the ground, or null when it has not.
 *
 * `planned` is the state a planting sits in until the sowing task is confirmed,
 * so it is the state that means "nothing happened yet" however the record was
 * filled in. Every other state is a planting that was sown, including a
 * `harvested` one: the first batch being lifted must not break the chain, or
 * succession would stop working at exactly the moment the gardener needs it to
 * keep going.
 */
function actualSowingDate(planting: Planting): Date | null {
  if (planting.status === 'planned' || planting.started_on === undefined) return null;
  return parseIsoDate(planting.started_on);
}

/** The batch of this crop that went in most recently, by the date it actually went in. */
function latestSown(batches: readonly Planting[]): { planting: Planting; sownOn: Date } | null {
  let latest: { planting: Planting; sownOn: Date } | null = null;
  for (const planting of batches) {
    const sownOn = actualSowingDate(planting);
    if (sownOn === null) continue;
    if (latest === null || sownOn.getTime() > latest.sownOn.getTime())
      latest = { planting, sownOn };
  }
  return latest;
}

/**
 * Reads the chain off the space.
 *
 * @param context - The generation context, which carries the space.
 * @param cropSlug - The crop whose chain is being read.
 * @returns Who speaks for the chain, when it was last sown, and whether a
 *          sowing is already waiting to happen.
 */
function successionChain(context: GenerationContext, cropSlug: string): SuccessionChain {
  const batches = context.space.plantings.filter((planting) => planting.crop_slug === cropSlug);
  const latest = latestSown(batches);
  return {
    // With nothing sown yet, the first batch speaks, so the reason for the
    // silence is stated once rather than once per batch.
    speaker: (latest?.planting ?? batches[0])?.id ?? null,
    lastSownOn: latest?.sownOn ?? null,
    awaitingSowing: batches.some((planting) => planting.status === 'planned'),
  };
}

/** Everything the succession decision is made from, once the chain has an anchor. */
interface SuccessionFacts {
  /** When the last batch actually went in. */
  readonly sownOn: Date;
  /** When the next one falls due, counted from that. */
  readonly due: Date;
  /** The autumn frost this crop is planned against. */
  readonly frost: Date;
  /** The last day a sowing can go in and still reach harvest before that frost. */
  readonly maturesInTime: Date;
  /** The earlier of that day and the day the crop's own sowing window closes. */
  readonly closes: Date;
  /** The crop's own interval, which is also the longest window the task may hold. */
  readonly intervalDays: number;
}

/**
 * Works out when the next sowing is due and when the chain has to stop.
 *
 * Two bounds, and the earlier one wins. The sowing window is the season saying
 * when this crop can be sown at all, and the frost cutoff is arithmetic: a
 * sowing that cannot reach harvest before the frost is seed spent for nothing,
 * which is the failure this whole calculation exists to prevent.
 *
 * The frost date comes from `context.climate`, which is the cell the terrain
 * guard already moved where it could not be trusted, so a mountain garden stops
 * sowing earlier without anything here knowing about terrain.
 *
 * @param context - The generation context.
 * @param crop - The curated record.
 * @param sownOn - When the last batch actually went in.
 * @returns The facts, or null when the record does not support the arithmetic.
 */
function successionFacts(
  context: GenerationContext,
  crop: CropRecord,
  sownOn: Date,
): SuccessionFacts | null {
  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  const interval = crop.sowing.succession_interval_days;
  const year = passDay(context).getUTCFullYear();
  const maturesInTime = lastSowingThatMatures(crop, context.climate, year);
  if (weeks === undefined || interval === undefined || maturesInTime === null) return null;

  // The last day the record lets this crop be sown outdoors at all, which for a
  // crop sown at intervals is the close of its late window rather than of its
  // curated band. It used to be the band, on the reading that a chain bounded by
  // a window it was not running inside would carry over a gap the sources put
  // there. That gap turned out to be the product's own: `lateWindowOpens` in
  // `dates.ts` says why the band's far end is not where sowing stops, and the
  // same record field decides both, so the chain and the first sowing cannot
  // now disagree about which days of the year this crop may go in on.
  const windowCloses = lastOutdoorSowingWindow(crop, context.climate, year, weeks).closes;
  const frost = dateOfFirstAutumnFrost(context.climate, year, crop.suitability.frost_tolerance);
  return {
    sownOn,
    due: addDays(sownOn, interval.max),
    frost,
    maturesInTime,
    closes:
      maturesInTime.getTime() < windowCloses.getTime() ? maturesInTime : new Date(windowCloses),
    intervalDays: interval.max,
  };
}

/**
 * When the chain ends, and which of the two bounds ended it.
 *
 * Two bounds close a chain and they close it for opposite reasons, so a single
 * sentence covering both would be wrong half the time. A window that has closed
 * is the season saying this crop is finished being sown; a maturity cutoff is
 * the frost saying anything sown now would not be picked. The gardener deserves
 * to know which, because only one of them is about the frost.
 */
function chainEnd(facts: SuccessionFacts): string {
  return facts.closes.getTime() === facts.maturesInTime.getTime()
    ? `${formatIsoDate(facts.closes)}, the last day a sowing could still be picked before the frost on ${formatIsoDate(facts.frost)}`
    : `${formatIsoDate(facts.closes)}, when the outdoor sowing window for this crop closes`;
}

/**
 * Why the next sowing cannot be offered today, or null to go ahead.
 *
 * The order runs from the most general answer to the most specific, exactly as
 * the direct sowing gates do: the chain being over for the season is a fact
 * about the year, the next sowing falling past the end is a fact about this
 * chain, and it simply not being due yet is a fact about today.
 *
 * The last gate has no lookahead, unlike the direct sowing one. A sowing window
 * opens once a season and is worth knowing about a fortnight out; a succession
 * sowing comes round again every few days, so offering one early would put a
 * card on the season screen whose window has not opened, every few days, all
 * summer. It is offered on the day it is due and not before.
 */
function successionHold(context: GenerationContext, facts: SuccessionFacts): string | null {
  if (lastDayHasPassed(facts.closes, passDay(context))) {
    return `sowing this crop again stopped for the season on ${chainEnd(facts)}`;
  }
  if (facts.due.getTime() > facts.closes.getTime()) {
    return `the next sowing would fall on ${formatIsoDate(facts.due)}, after ${chainEnd(facts)}`;
  }
  if (passDay(context).getTime() < facts.due.getTime()) {
    return `the next sowing falls due on ${formatIsoDate(facts.due)}, ${String(facts.intervalDays)} days after the last one went in`;
  }
  return null;
}

/**
 * The next sowing in a succession chain.
 *
 * A comfortable job and never an urgent one. It sits a rung below every other
 * sowing on the urgency ladder, so the volume cap drops it before it drops
 * anything with a deadline, and it never reaches the digest at all.
 */
function ruleSowSuccession(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (context.space.exposure !== 'outdoor') return;
  if (crop.sowing.succession_habit !== 'interval') return;

  const chain = successionChain(context, crop.slug);
  if (chain.speaker !== planting.id) return;

  if (chain.awaitingSowing) {
    hold(
      builder,
      'sow.succession',
      item,
      'a sowing of this crop is already on the list, and the next one is counted from the day it goes in',
    );
    return;
  }
  if (chain.lastSownOn === null) {
    hold(
      builder,
      'sow.succession',
      item,
      'no sowing of this crop has been confirmed yet, so there is no date to count the next one from',
    );
    return;
  }
  offerSuccession(builder, item, chain.lastSownOn);
}

/** Emits the succession sowing, or holds it with the reason a person would give. */
function offerSuccession(builder: Builder, item: ResolvedPlanting, sownOn: Date): void {
  const { context } = builder;
  const facts = successionFacts(context, item.crop, sownOn);
  if (facts === null) return;

  const reason = successionHold(context, facts);
  if (reason !== null) {
    hold(builder, 'sow.succession', item, reason);
    return;
  }
  pushSowSuccession(builder, item, facts);
}

/**
 * Pushes the succession sowing.
 *
 * The window opens today, because the gates above have already established that
 * today is the day it fell due. It runs for the crop's own interval, or for what
 * is left before the chain has to stop, whichever is shorter. Longer than the
 * interval and the task would still be open when the sowing after it falls due,
 * and duplicate suppression would swallow that one and stall the chain.
 */
function pushSowSuccession(builder: Builder, item: ResolvedPlanting, facts: SuccessionFacts): void {
  const { context } = builder;
  const { crop, planting } = item;

  const bounds = windowWithinBand(
    'sow.succession',
    passDay(context),
    facts.intervalDays,
    facts.closes,
  );

  push(builder, {
    planting_id: planting.id,
    family: 'sow.succession',
    rule_id: 'sow.succession.next_batch',
    template_id: 'sow.succession.next_batch',
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      sow_depth: crop.sowing.sow_depth_mm.max,
      days_since_last_sowing: differenceInDays(facts.sownOn, passDay(context)),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    window_clamped_to_band: bounds.clamped,
    justification: {
      crop_fields: [
        'sowing.succession_habit',
        'sowing.succession_interval_days',
        'sowing.sow_outdoor_weeks_relative_to_last_frost',
        'sowing.days_to_maturity',
        'sowing.sow_depth_mm',
      ],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: `the last sowing of this crop went in on ${formatIsoDate(facts.sownOn)} and a sowing today still reaches picking before ${formatIsoDate(facts.frost)}`,
    },
  });
}

/**
 * Why sowing under cover cannot happen today, or null when nothing is in the way.
 *
 * @param context - The generation context, which carries the pass's own day.
 * @param window - The window counted back from the day the plants go out.
 * @param lastSowingOn - The last day a sowing of this crop is taken here this
 *        year, or null where the record states none.
 * @returns The reason to hold, or null to go ahead.
 */
function sowIndoorHold(
  context: GenerationContext,
  window: IndoorSowWindow,
  lastSowingOn: string | null,
): HoldDecision | null {
  if (lastDayHasPassed(window.closes, passDay(context))) {
    // No note. A sowing window that has shut is the ending `sowing-closed.ts`
    // already reads on the phone off the same judgement, and it draws it on the
    // chip and files it in the diary. A second copy on the wire would be a
    // second answer to one question.
    return {
      reason: `the indoor sowing window closed on ${formatIsoDate(window.closes)}, which is ${String(window.leadWeeks)} weeks before planting out on ${formatIsoDate(window.plantOut)}`,
      note: null,
      said: null,
    };
  }
  if (differenceInDays(passDay(context), window.opens) > SOWING_LOOKAHEAD_DAYS) {
    return {
      reason: `the indoor sowing window opens on ${formatIsoDate(window.opens)}`,
      note: sowingOpensNote(window.opens, lastSowingOn),
      said: null,
    };
  }
  return null;
}

/** Sowing under cover, counted back from the date the plants go out. */
function ruleSowIndoor(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  // Every standing gate this rule ever had, in the one place both sowing rules
  // read: the planting is chosen and not in the ground, it began as a seed
  // rather than at a tray somebody else raised, the record states this way of
  // starting, and a plant raised here could really reach the ground afterwards.
  // Silent rather than held, because that is what marking a figure low asks for
  // everywhere else.
  if (sowingRouteFor(context, item) !== 'under_cover') return;

  const stated = indoorSowWindow(crop, context.climate, passDay(context).getUTCFullYear());
  if (stated === null) return;
  const window = insistedIndoorSowWindow(context, item) ?? stated;

  const held = sowIndoorHold(context, window, lastSowingDayFor(context, crop));
  if (held !== null) {
    hold(builder, 'sow.indoor', item, held.reason, { note: held.note });
    return;
  }

  const { opens, closes, plantOut } = window;
  const day = passDay(context);
  const start = day.getTime() > opens.getTime() ? day : opens;
  const bounds = windowWithinBand(
    'sow.indoor',
    start,
    Math.max(1, differenceInDays(start, closes)),
    closes,
  );

  push(builder, {
    planting_id: planting.id,
    family: 'sow.indoor',
    rule_id: 'sow.indoor.open_window',
    template_id: 'sow.indoor.open_window',
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      sow_depth: crop.sowing.sow_depth_mm.max,
      weeks_to_planting_out: Math.round(differenceInDays(start, plantOut) / DAYS_PER_WEEK),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    window_clamped_to_band: bounds.clamped,
    justification: {
      crop_fields: SOW_INDOOR_FIELDS,
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: `the plants go out on about ${formatIsoDate(plantOut)}`,
    },
  });
}

/**
 * Every planting of one crop in this space that is waiting to be planted out.
 *
 * `stageWanting` already insists the planting is active and standing at a stage
 * whose curated actions include hardening off, which is the stage a plant
 * occupies between being raised and going in the ground however it got there: a
 * seed sown under cover reaches it by germinating, and a bought plant starts
 * there, which is exactly what the `seedling` planting source means.
 *
 * Exported for the reason `plantingsCoveredBy` is exported: the rule raises one
 * card for the group and the reader that works out what answering it settled has
 * to draw the same group, or the plant beside the named one keeps the run alive
 * on its own. `season/worked.ts` on the device is that reader.
 *
 * @param space - The space the card belongs to.
 * @param crop - The curated record behind the crop it names.
 * @returns The plants, which go out together.
 */
export function plantingsHardeningOff(space: GardenSpace, crop: CropRecord): readonly Planting[] {
  return space.plantings.filter(
    (planting) =>
      planting.crop_slug === crop.slug && stageWanting(crop, planting, 'harden_off') !== null,
  );
}

/** Everything one day of the hardening-off run is decided from. */
interface HardeningFacts {
  readonly schedule: readonly HardeningStep[];
  readonly chain: HardeningChain;
  /** Today's step, or undefined when the run is already finished. */
  readonly step: HardeningStep | undefined;
  /** The day the run opens, counted back from planting out. */
  readonly opens: Date;
  /** The frost-anchored planting-out date, before any missed day moves it. */
  readonly plantOut: Date;
}

/**
 * Hardening off, as one day of a graduated run rather than as one instruction.
 *
 * The run's length is the crop record's own curated field and its shape is
 * derived in `hardening.ts` from published extension guidance. This rule does
 * three things with them: it counts the run backwards from the frost-anchored
 * planting-out date, it reads how far the gardener has actually got off the
 * plantings, and it offers exactly the next day of the run and never a day the
 * plant has not earned.
 *
 * **It is for a plant that was raised under cover, and until 20 August 2026 it
 * did not ask.** Four of the curated records name both routes, so a gardener who
 * answered `sow.direct` for basil, broccoli, cabbage or cauliflower had a
 * fortnight of cards asking them to put a plant outside for an hour that had
 * been standing in the bed since it was sown. `wasRaisedUnderCover` is the same
 * question `isUnderCover` asks second, and it is asked here rather than the
 * whole of `isUnderCover` because a record that names no planting-out stage at
 * all still states a run, and whether that run means anything is about where the
 * plant was raised rather than about where its spine ends. It lives in
 * `stage.ts` because the walk asks it a third time, to choose which of a stage's
 * two entry conditions this plant is waiting on.
 */
function ruleHardenOff(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (!hardensOffHere(context)) return;
  if (!wasRaisedUnderCover(crop, planting)) return;
  if (stageWanting(crop, planting, 'harden_off') === null) return;

  const days = crop.sowing.hardening_off_days;
  const plantOut = plantOutDate(context, crop);
  const opens = hardeningOffOpens(context, crop);
  if (days === undefined || plantOut === null || opens === null) return;

  const chain = hardeningChain(plantingsHardeningOff(context.space, crop));
  // One card for the crop and never one per plant, the way the acquisition
  // family groups. The least advanced planting speaks, because the group goes
  // out together.
  if (chain.speaker !== planting.id) return;

  const schedule = hardeningSchedule(Math.round(days.max));
  if (schedule === null) {
    hold(
      builder,
      'harden_off',
      item,
      `this crop states ${String(Math.round(days.max))} days of hardening off, which is too few for the plants to reach a full day outside at any rate a source publishes`,
    );
    return;
  }

  offerHardeningDay(builder, item, {
    schedule,
    chain,
    step: schedule[chain.daysDone],
    opens,
    plantOut,
  });
}

/**
 * Why today is not a day of the run, or null to go ahead.
 *
 * The order runs from the most general answer to the most specific, as every
 * other family's gates do. The run being over is a fact about the planting, the
 * run not having opened is a fact about the season, today already being done is
 * a fact about today, and the weather is a fact about this particular day.
 */
function hardeningHold(context: GenerationContext, facts: HardeningFacts): HoldWords | null {
  const { chain, step, opens, plantOut, schedule } = facts;
  if (step === undefined) {
    return forTheLogAlone(
      `all ${String(schedule.length)} days of hardening off are done, so the plants are ready to go into the ground`,
    );
  }
  if (chain.daysDone === 0 && passDay(context).getTime() < opens.getTime()) {
    return forTheLogAlone(
      `hardening off starts on ${formatIsoDate(opens)}, ${String(schedule.length)} days before planting out on ${formatIsoDate(plantOut)}`,
    );
  }
  if (chain.lastStepOn !== null && differenceInDays(chain.lastStepOn, passDay(context)) < 1) {
    return forTheLogAlone(
      `day ${String(chain.daysDone)} of hardening off was confirmed on ${formatIsoDate(chain.lastStepOn)}, and the next one falls the day after`,
    );
  }
  return hardeningWeatherHold(context, step);
}

/**
 * The hold for a day the forecast reached and held no row for.
 *
 * The same answer the gate below gives a row that is there and says nothing
 * about the figure it reads, because the two are one fact about this pass: it
 * has no reading for today. Going ahead on a missing row is reading silence as a
 * promise that the day is mild, and it is a state the product reaches without
 * anything having gone wrong. A pass reading an aggregate that answered short of
 * today is handed a forecast that still reaches past this day, so today's row is
 * the one missing: from the middle of the series where the source answered short
 * of a day inside it, and from the front where it answered short of this
 * morning, which leaves a forecast opening on tomorrow.
 *
 * The two sentences part because the log is read by somebody working out which
 * figure was missing and the two gates read different ones. The gardener's half
 * is the one the unanswered night already files, and it is true either way.
 *
 * @param context - The generation context, for the day and the gardener's units.
 * @param step - The day of the run being weighed.
 * @returns The hold, which is never null.
 */
function nothingIsForecastForToday(context: GenerationContext, step: HardeningStep): HoldWords {
  if (step.phase === 'overnight') {
    return {
      reason: `the forecast holds no row for ${context.today}, so nothing says whether a night out is safe, and a night out is the one thing that would undo the whole run`,
      said: NOTHING_SAID_ABOUT_TONIGHT,
    };
  }
  return forTheLogAlone(
    `the forecast holds no row for ${context.today}, so nothing says whether the day reaches the ${stated(context, HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C, 'C')} a soft plant goes outside above`,
  );
}

/**
 * Why today's weather is wrong for this day of the run, or null.
 *
 * Today's row and never the whole forecast horizon. A card that is one day of a
 * run is invalidated by that day's weather alone, and holding today's hour
 * outdoors because a frost is forecast six days out would stall the run for a
 * week over a night the plants will be indoors for anyway.
 *
 * Two gates, because the two kinds of day are exposed to different things. A day
 * out is a daytime session, so what matters is whether it gets warm enough for a
 * soft plant to be outside at all. A night out is the whole night, so what
 * matters is frost.
 *
 * **The row is looked up before either of them, and a forecast that reaches
 * today without holding a row for it holds the step.** Both gates read a figure
 * off that row, so a row the forecast covered and did not supply is silence
 * about both, which is the same reading `theCardsDayWasAnswered` makes from the
 * other end of the pass.
 *
 * **A forecast that stops short of today is distance rather than silence, and
 * the step goes out on the strength of the run's own schedule.** Which of the
 * two an absent row is cannot be read back off the rows, so it is carried:
 * `GenerationContext.forecastReach` is stated where the whole forecast was still
 * in hand. An empty day list is not the tell either way. The scheduled pass
 * plans one day against a forecast issued for that day, so no row at all there
 * is total silence about today and the step holds; a replay past the last row of
 * its recording has the same empty list and is distance.
 *
 * Hardening off is the one weather family whose run reaches past the forecast
 * horizon, and `replaySeason` walks every day from the day being planned to the
 * median first autumn frost, so holding on distance would take the family out of
 * the forward plan rather than keep a plant off a frosty lawn.
 */
function hardeningWeatherHold(context: GenerationContext, step: HardeningStep): HoldWords | null {
  const today = todaysForecast(context);
  if (today === undefined) {
    return context.forecastReach === 'stops_short_of_today'
      ? null
      : nothingIsForecastForToday(context, step);
  }
  if (step.phase === 'overnight') {
    // A night no national model answered for is not a night this rule can call
    // safe. The step is held rather than offered, which costs the run a day and
    // is the same answer every other rule here gives a number nobody supplied;
    // offering it would be reading silence as a promise that the night is mild,
    // and a night out is the one step of the run that can undo the whole of it.
    //
    // The gardener's half of this hold reaches no surface today, because a
    // hardening-off window is one day long, so `aDayIsLeftAfterToday` never
    // holds for one of these cards and none is ever withdrawn.
    if (!frostWasAnswered(today)) {
      return {
        reason: `no national model gave a minimum temperature for tonight, so nothing says whether a night out is safe, and a night out is the one thing that would undo the whole run`,
        said: NOTHING_SAID_ABOUT_TONIGHT,
      };
    }
    return PROTECTIVE_FROST_BANDS.includes(today.frost_band)
      ? forTheLogAlone(
          `frost is ${String(Math.round(today.frost_probability * 100))} percent likely tonight, and a night out is the one thing that would undo the whole run`,
        )
      : null;
  }
  if (today.temperature_max_c < HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C) {
    return forTheLogAlone(
      `today only reaches ${stated(context, today.temperature_max_c, 'C')}, and a soft plant does not go outside below ${stated(context, HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C, 'C')}`,
    );
  }
  return null;
}

/** Emits one day of the run, or holds it with the reason a person would give. */
function offerHardeningDay(builder: Builder, item: ResolvedPlanting, facts: HardeningFacts): void {
  const words = hardeningHold(builder.context, facts);
  if (words !== null) {
    hold(builder, 'harden_off', item, words.reason, { said: words.said });
    return;
  }
  if (facts.step !== undefined) pushHardenOff(builder, item, facts, facts.step);
}

/** The template one day of the run fills, and the slots that go in it. */
interface HardeningCopy {
  readonly templateId: string;
  readonly slots: Record<string, SlotValue>;
  readonly precondition: string;
}

/**
 * One day of the run, turned into the parts a candidate needs.
 *
 * Day one is its own sentence whatever phase it is in, because it is the only
 * day that has to say what this is and why a plant that looks perfectly well
 * needs it. After that the phase decides, and the phase came from the schedule
 * rather than from here.
 */
function hardeningCopy(
  crop: CropRecord,
  step: HardeningStep,
  totalDays: number,
  plantingOut: Date,
): HardeningCopy {
  const plant_name = crop.common_name.toLowerCase();
  // Read on the UTC day boundary every window in this engine is placed on, then
  // said the way a gardener writes a date. The slot is filled once here and is
  // read on whatever later day the card is still standing, so it carries the
  // gardener's own form rather than the day key the engine reasons in.
  const planting_out_date = dayAndShortMonth(formatIsoDate(plantingOut));
  if (step.day === 1) {
    return {
      templateId: 'harden_off.first_day',
      slots: { plant_name, hardening_days: totalDays, planting_out_date },
      precondition: 'the plants are still under cover and have not been outside yet',
    };
  }
  if (step.phase === 'overnight') {
    return {
      templateId: 'harden_off.overnight',
      slots: { plant_name, hardening_day: step.day, planting_out_date },
      precondition: 'no frost is forecast tonight',
    };
  }
  return {
    templateId: step.phase === 'open_sun' ? 'harden_off.open_sun' : 'harden_off.sheltered',
    slots: {
      plant_name,
      hardening_day: step.day,
      outdoor_hours: step.hours ?? 0,
      planting_out_date,
    },
    precondition: `day ${String(step.day - 1)} of hardening off has been done and today is warm enough to put the plants out`,
  };
}

/**
 * Pushes one day of the run.
 *
 * The window is exactly today, which is what makes a missed day visible rather
 * than assumed: tomorrow the window has closed, the count on the planting has
 * not moved, and the same day of the run is offered again. The planting-out date
 * the card states is the projected one, so a gardener three days behind reads the
 * date their own garden is on.
 */
function pushHardenOff(
  builder: Builder,
  item: ResolvedPlanting,
  facts: HardeningFacts,
  step: HardeningStep,
): void {
  const { context } = builder;
  const { crop, planting } = item;
  const stepsLeft = facts.schedule.length - step.day + 1;
  const plantingOut = projectedPlantingOut(facts.plantOut, passDay(context), stepsLeft);
  const copy = hardeningCopy(crop, step, facts.schedule.length, plantingOut);
  const bounds = windowFor('harden_off', passDay(context), 1);

  push(builder, {
    planting_id: planting.id,
    family: 'harden_off',
    rule_id: `harden_off.${step.phase}`,
    template_id: copy.templateId,
    slot_values: copy.slots,
    weather_dependent: true,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['sowing.hardening_off_days', 'sowing.transplant_weeks_relative_to_last_frost'],
      crop_version: crop.version,
      weather_rows: [weatherRowKey(context, context.today)],
      observations: [],
      precondition: copy.precondition,
    },
  });
}

/**
 * The stage a planting stands at while it waits to be planted out.
 *
 * Read off the record's own spine rather than assumed to be `seedling`. Every
 * transplanted record states a stage whose entry condition is the transplant task
 * being completed, so the stage before that one is, by the record's own account,
 * where a plant waits.
 */
function stageBeforePlantingOut(crop: CropRecord): CropStage | undefined {
  const index = crop.stages.findIndex(
    (stage) =>
      stage.entry_condition.kind === 'task_completed' &&
      stage.entry_condition.family === 'transplant',
  );
  return index <= 0 ? undefined : crop.stages[index - 1];
}

/**
 * True while this planting has not yet passed the stage a plant waits at to be
 * planted out.
 *
 * At or before, because the waiting stage is where a plant that has been raised
 * stands while it waits, and a plant that has been planted out has left it.
 *
 * A stage the record does not carry is not before anything, which is what the
 * first half refuses.
 */
function isWaitingToBePlantedOut(
  crop: CropRecord,
  waiting: CropStage,
  planting: Planting,
): boolean {
  const at = stageIndex(crop, planting.current_stage_key);
  return at >= 0 && at <= stageIndex(crop, waiting.stage_key);
}

/** Where one stage sits on the spine, or -1 where the record does not carry it. */
function stageIndex(crop: CropRecord, stageKey: string): number {
  return crop.stages.findIndex((stage) => stage.stage_key === stageKey);
}

/**
 * True while this planting is still under cover rather than in the garden.
 *
 * A tray on a windowsill sits inside an outdoor space in the model, because the
 * space is where it is going and not where it is. Three rules have to know the
 * difference, and every one of them is a rule about the weather: rain does not
 * land on a plant indoors, and a frost does not reach one. The fourth, hardening
 * off, is the rule this state exists for.
 *
 * A crop that is only ever direct sown publishes no planting-out stage, so this
 * is false for it and every rule runs exactly as it always did.
 *
 * **The stage a plant waits at is not the only stage it spends indoors.** A seed
 * sown under cover enters the first stage of its own spine on the day it goes
 * into the tray, and every stage from there to planting out is spent on the same
 * windowsill. That only became reachable when answering a sowing job started
 * moving a planting to `active`, on 19 August 2026, and until it did, the one
 * active planting under cover was a bought plant, which starts at the waiting
 * stage.
 *
 * **The planting answers for itself on every one of those stages, the waiting
 * one included.** `raised_under_cover` is the gardener's own route, recorded
 * where the planting was created or read off the sowing job they answered, and
 * it is the only thing that can tell a tray of broccoli on a windowsill from the
 * same seed in a bed. Until 20 August 2026 the waiting stage was exempt from
 * that and answered true whatever the planting said, which was the reading this
 * function had before the field existed and was left behind when the field
 * arrived. It is what offered hardening off and planting out to a basil that had
 * been in the ground since May, and what rained on nothing and frosted nothing
 * standing in that same bed. A planting that has never been told falls back to
 * the record's own account of the crop, which is the reading each of those rows
 * already had; `wasRaisedUnderCover` in `stage.ts` holds both halves, because
 * the stage machine reads it too.
 */
export function isUnderCover(crop: CropRecord, planting: Planting): boolean {
  const waiting = stageBeforePlantingOut(crop);
  if (waiting === undefined) return false;
  if (!isWaitingToBePlantedOut(crop, waiting, planting)) return false;
  return wasRaisedUnderCover(crop, planting);
}

/**
 * Planting out, which waits for the frosts and for the hardening-off run.
 *
 * Two gates and both of them are the point. The frost date says when the season
 * will take the plant; the run says when the plant will take the season. A
 * product that offered this on the climate date alone would be handing a
 * gardener a soft plant and a hole in the ground, which is the failure hardening
 * off exists to prevent.
 *
 * **The second of those two gates is not universal, and until 20 August 2026
 * the rule pretended it was.** The gate on the rule read `exposure ===
 * 'outdoor'`, so a plant raised under glass was sown, germinated and then stood
 * still for the rest of the season: no planting out, no hardening off, and
 * nothing after the sowing at all. Where the plant goes is `standsInAFinalPosition`,
 * which is the same line #203 drew for the sowing that starts it, read off the
 * container the planting already names rather than guessed: the gardener said
 * where the plant was going when they made the planting, and under glass that is
 * the bed beside the bench. Whether the run means anything is `hardensOffHere`,
 * which it does not under a roof.
 */
function ruleTransplant(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (!standsInAFinalPosition(context, planting)) return;
  if (planting.status !== 'active') return;
  if (!isUnderCover(crop, planting)) return;

  const plantOut = plantOutDate(context, crop);
  const spacing = crop.sowing.spacing_in_row_cm;
  if (plantOut === null || spacing === undefined) return;

  const reason = transplantHold(context, crop, planting, plantOut);
  if (reason !== null) {
    hold(builder, 'transplant', item, reason);
    return;
  }
  pushTransplant(builder, item, plantOut, spacing.max);
}

/**
 * Why the plants cannot go out today, or null when they can.
 *
 * The run first, because it is a fact about these plants, and the frost date
 * second, because it is a fact about the year. A gardener whose plants are not
 * ready deserves to hear that rather than a date they would then wait for.
 *
 * **A run that is never offered may never be the reason.** `hardensOffHere` is
 * read here and in `ruleHardenOff`, so the two cannot drift apart: under glass
 * no day of the run is ever released, `hardening_off_days_done` therefore never
 * moves off zero, and a rule that still demanded the run would hold the plant
 * with "14 of the 14 days of hardening off are still to do" every morning until
 * the season ended. That is worse than the silence it replaced, because it reads
 * as the gardener's own fault.
 *
 * The frost date is unchanged under glass, and deliberately. `facesTheNight`
 * already says that by dawn an unheated house has lost its heat to a clear sky
 * and sits close to outside, which is plan section 6.6, and section 6.1 forbids
 * guessing an interior offset. So a greenhouse waits for the same day an open
 * bed does, exactly as #203 gave it the cell's own frost-anchored sowing window
 * with no offset.
 */
function transplantHold(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
  plantOut: Date,
): string | null {
  const notGrown = notYetGrownHold(crop, planting);
  if (notGrown !== null) return notGrown;
  const reason = hardeningRunHold(context, crop, planting);
  if (reason !== null) return reason;
  if (passDay(context).getTime() < plantOut.getTime()) {
    return `the plants go out on ${formatIsoDate(plantOut)}, once the frosts have finished`;
  }
  return null;
}

/**
 * Why these plants are not far enough along to move, or null.
 *
 * The plant's own position, and it is the first thing asked because it is the
 * most basic fact about it: a seed that went into a tray a week ago is not a
 * plant that can be set out however finished the frosts are.
 *
 * **The card used to be offered on the frost date alone.** `isUnderCover` is
 * true anywhere at or before the stage a raised plant waits at, which is right
 * for the three weather rules that read it, because a tray is indoors from the
 * day the seed goes in. It is not right for this one. Answering a planting-out
 * job asks `plantingAfterCompletedTask` to move the plant, and that reads what
 * the plant is really waiting on: a plant still waiting to germinate is waiting
 * on a look and not on this job, so the answer moved nothing, the card was spent,
 * and the plant stood where it was for the rest of the season. Measured on a
 * cabbage on 21 August 2026.
 *
 * The frost date is anchored to the year and the plant's own progress is not, so
 * the two really can arrive in that order: a crop sown late, or one whose
 * gardener has not answered a stage question yet, reaches the frost date while
 * still short of the stage its record says a plant waits at.
 *
 * A record that names no planting-out stage never reaches here, because
 * `ruleTransplant` has already asked `isUnderCover`.
 */
function notYetGrownHold(crop: CropRecord, planting: Planting): string | null {
  const waiting = stageBeforePlantingOut(crop);
  if (waiting === undefined || planting.current_stage_key === waiting.stage_key) return null;
  return `the plants are still at ${planting.current_stage_key} and a plant goes into the ground from ${waiting.stage_key}`;
}

/** How much of the run is still to do, or null where it is done or never asked for. */
function hardeningRunHold(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): string | null {
  if (!hardensOffHere(context)) return null;
  const days = crop.sowing.hardening_off_days;
  const schedule = days === undefined ? null : hardeningSchedule(Math.round(days.max));
  if (schedule === null) return null;
  const remaining = schedule.length - planting.hardening_off_days_done;
  if (remaining <= 0) return null;
  return `${String(remaining)} of the ${String(schedule.length)} days of hardening off are still to do, and a plant set out before it has had them scorches`;
}

/**
 * Which planting-out template this space takes, and what it may cite.
 *
 * The same shape `frostTemplateFor` takes one family below, and for the same
 * reason: a gardener standing inside a structure gets different instructions
 * from one standing in a bed, and one of those instructions is why the glass
 * does not move the date. The trigger is identical either way.
 *
 * The citation moves with the words. A rule cites the fields it actually used,
 * so a greenhouse may not cite `sowing.hardening_off_days`: under glass no day
 * of the run is offered, `transplantHold` never reads the field, and citing it
 * would put a figure behind the task that had no part in producing it. That
 * matters beyond tidiness, because a citation is what `validateCandidates`
 * checks a crop record's confidence against.
 *
 * Both lists live in `planting-out.ts`, which is where `sowingOutlookFor` reads
 * them to answer whether this job could ever be built for a crop at all. Two
 * copies of them would be two answers to that question, which is the fault
 * `sowing-confidence.ts` was written to close at the other end of the spine.
 */
interface TransplantCopy {
  readonly templateId: string;
  readonly cropFields: readonly string[];
  readonly precondition: string;
}

/** The words and the citations, by whether the plants are going out or going in. */
function transplantCopyFor(context: GenerationContext, plantOut: Date): TransplantCopy {
  const frostHasPassed = `the last frost has passed on ${formatIsoDate(plantOut)}`;
  if (!hardensOffHere(context)) {
    return {
      templateId: 'transplant.plant_out_greenhouse',
      cropFields: plantOutFields(false),
      precondition: frostHasPassed,
    };
  }
  return {
    templateId: 'transplant.plant_out',
    cropFields: plantOutFields(true),
    precondition: `the hardening-off run is finished and ${frostHasPassed}`,
  };
}

/** Emits the planting-out task. */
function pushTransplant(
  builder: Builder,
  item: ResolvedPlanting,
  plantOut: Date,
  spacing: number,
): void {
  const { context } = builder;
  const { crop, planting } = item;
  const bounds = windowFor('transplant', passDay(context), DAYS_PER_WEEK);
  const copy = transplantCopyFor(context, plantOut);
  push(builder, {
    planting_id: planting.id,
    family: 'transplant',
    rule_id: 'transplant.plant_out',
    template_id: copy.templateId,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      spacing,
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

/**
 * The watering template this crop wants at this stage, and the fault it names.
 *
 * A crop whose record names a fault uneven watering causes gets the template
 * that says so, but only once the planting has reached a stage that fault
 * reaches. Blossom end rot is a fruiting fault, and a gardener told about it
 * while the plant is a seedling has been given a worry rather than a cause.
 */
function wateringCopy(
  crop: CropRecord,
  planting: Planting,
): { templateId: string; faultNames: string | null } {
  const faultNames = consistencyFaultPhraseAtStage(crop, planting.current_stage_key);
  return {
    templateId: faultNames === null ? 'water.outdoor.dry_spell' : 'water.outdoor.keep_it_even',
    faultNames,
  };
}

/** Everything the watering rule reasons over, worked once from the record and the forecast. */
interface WaterFacts {
  /** How often this stage wants water, in days. */
  readonly cadence: number;
  /** What the crop needs over that many days, in millimetres. */
  readonly needOverCadence: number;
  /** What the forecast offers over the same days. */
  readonly rainMm: number;
  /**
   * The forecast days that rain was really counted over.
   *
   * Shorter than the cadence where the forecast runs out first, and shorter
   * again where a day inside the cadence is missing from it, which is why
   * neither half of the rain hold states the cadence.
   */
  readonly horizon: readonly ForecastDay[];
  /**
   * How many calendar days those rows span, counted inclusively from the pass's
   * own day to the furthest row really counted.
   *
   * A span and never `horizon.length`, because the two part the moment a day
   * inside the cadence is missing from the forecast: three days of calendar can
   * come back as two rows, and "20 mm of rain is forecast over the next 2 days"
   * then tells a gardener the rain arrives a day sooner than the forecast says.
   * That is a figure no source supplies reaching a gardener, which is the one
   * thing this whole path exists to stop.
   */
  readonly horizonDays: number;
}

/**
 * How many calendar days a set of forecast rows spans.
 *
 * Inclusive of both ends, so a horizon that is only the pass's own day is one
 * day, and nought where the forecast reached none of them at all.
 *
 * @param context - The assembled context, for the pass's own day.
 * @param horizon - The rows rain was counted over.
 * @returns The span in days.
 */
function horizonSpanDays(context: GenerationContext, horizon: readonly ForecastDay[]): number {
  const last = horizon.at(-1);
  if (last === undefined) return 0;
  return differenceInDays(passDay(context), parseIsoDate(last.date)) + 1;
}

/**
 * The forecast rows standing inside one cadence of the pass's own day.
 *
 * A span of calendar days rather than a count of rows. A day the source gave an
 * incomplete reading for is missing from the forecast rather than written down
 * as a day with no weather, so the first `cadence` rows can reach further into
 * the calendar than `cadence` days: rain falling past the cadence would then be
 * weighed against a need worked out over the cadence, and the two halves of the
 * comparison would be about different stretches of weather.
 *
 * @param context - The assembled context, for the day and the forecast.
 * @param cadence - How many days this stage wants between waterings.
 * @returns The forecast rows from the pass's own day to the end of the cadence.
 */
function wateringHorizon(context: GenerationContext, cadence: number): readonly ForecastDay[] {
  const last = formatIsoDate(addDays(passDay(context), cadence - 1));
  return context.forecast.days.filter((day) => day.date >= context.today && day.date <= last);
}

/**
 * The four figures, or null when the stage states no cadence to work them from.
 *
 * Task volume is a property of the crop record, so a stage that names no
 * cadence is a stage the record does not want watering tasks for.
 */
function waterFacts(
  context: GenerationContext,
  crop: CropRecord,
  stage: CropStage,
): WaterFacts | null {
  const cadence = stage.task_cadence_days;
  if (cadence === undefined) return null;
  const horizon = wateringHorizon(context, cadence);
  const needMm = stage.water_mm_per_week ?? crop.water.water_mm_per_week.min;
  return {
    cadence,
    needOverCadence: (needMm * cadence) / DAYS_PER_WEEK,
    rainMm: horizon.reduce((total, day) => total + day.precipitation_mm, 0),
    horizon,
    horizonDays: horizonSpanDays(context, horizon),
  };
}

/**
 * How long since the water last went over this crop in this container, or null
 * where nobody has said.
 *
 * The group and not the one plant the rule is walking, because a watering card
 * asks for a depth of water over a container and answering it wets every plant
 * of that crop standing in it. `lastWateredAcross` is that reading and
 * `JOB_SUBJECT_BY_FAMILY` is what says the job has that grain; the answer is
 * written to the plant the card named and read back across the whole group,
 * which is the shape `shadeStandingUntil` already takes one field along.
 *
 * Reading the named plant alone is what let a bed holding two sowings of radish
 * be handed a second card for the sowing the first card did not name. Two
 * identical cards on one morning is how it showed up first; a card every morning
 * is what it would have become the moment either of them was grouped without the
 * other.
 *
 * @param context - The assembled context, for the space and the day.
 * @param planting - Any plant of the group, which is what names it.
 * @returns Whole days since the last watering anyone recorded, or null.
 */
function daysSinceWatering(context: GenerationContext, planting: Planting): number | null {
  const on = lastWateredAcross(plantingsOfTheCropInTheContainer(context.space, planting.id));
  if (on === null) return null;
  return differenceInDays(parseIsoDate(on), passDay(context));
}

/**
 * Why watering is not wanted today, or null when it is.
 *
 * Two answers, and rain is the second because the first is about this bed and
 * the second is about the week. Rain auto-satisfies rather than cancels, per
 * plan 5.4.
 */
function waterOutdoorHold(
  context: GenerationContext,
  planting: Planting,
  facts: WaterFacts,
): HoldDecision | null {
  const since = daysSinceWatering(context, planting);
  if (since !== null && since < facts.cadence) {
    return {
      reason: `these plants were watered ${String(since)} days ago and this stage wants water every ${String(facts.cadence)} days`,
      note: { kind: 'watered_recently', days_ago: since, cadence_days: facts.cadence },
      said: `these plants were watered ${String(since)} days ago, so they do not need it yet`,
    };
  }
  if (facts.rainMm >= facts.needOverCadence) {
    return {
      reason: `${stated(context, facts.rainMm, 'mm')} of rain is forecast over the next ${String(facts.horizonDays)} days, which covers the ${stated(context, facts.needOverCadence, 'mm')} this crop needs`,
      said: `${stated(context, facts.rainMm, 'mm')} of rain is forecast over the next ${String(facts.horizonDays)} days, which covers the ${stated(context, facts.needOverCadence, 'mm')} these plants need`,
      // The days the rain was really counted over, as a span of calendar days
      // and never as a count of rows. Both halves of this hold say that figure
      // rather than the cadence: the phone says it out loud, and naming a day
      // the forecast never covered is the same fault as claiming rain that has
      // not fallen.
      note: { kind: 'rain_covers_watering', forecast_days: facts.horizonDays },
    };
  }
  return null;
}

/** Watering, which the forecast can satisfy instead of the user. */
function ruleWaterOutdoor(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (context.space.exposure !== 'outdoor') return;
  // Rain does not land on a plant that is still under cover, so the rule whose
  // whole shape is "the forecast can satisfy this instead of the user" has
  // nothing to say about one.
  if (isUnderCover(crop, planting)) return;
  const stage = stageWanting(crop, planting, 'water');
  if (stage === null) return;

  const facts = waterFacts(context, crop, stage);
  if (facts === null) return;

  const held = waterOutdoorHold(context, planting, facts);
  if (held !== null) {
    hold(builder, 'water.outdoor', item, held.reason, { note: held.note, said: held.said });
    return;
  }
  pushWaterOutdoor(builder, item, facts);
}

/** Emits the watering task, in the shape the crop's own record asks for. */
function pushWaterOutdoor(builder: Builder, item: ResolvedPlanting, facts: WaterFacts): void {
  const { context } = builder;
  const { crop, planting } = item;
  const { cadence, needOverCadence, rainMm, horizon } = facts;

  const bounds = windowFor('water.outdoor', passDay(context), 1);
  const copy = wateringCopy(crop, planting);
  push(builder, {
    planting_id: planting.id,
    family: 'water.outdoor',
    rule_id: copy.templateId,
    template_id: copy.templateId,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      water_depth: Number(needOverCadence.toFixed(1)),
      // The same figure again, which the template states as the volume it is.
      water_per_area: Number(needOverCadence.toFixed(1)),
      rain_depth: Number(rainMm.toFixed(1)),
      ...(copy.faultNames === null ? {} : { fault_names: copy.faultNames }),
    },
    weather_dependent: true,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [
        'water.water_mm_per_week',
        `stages.${planting.current_stage_key}.water_mm_per_week`,
        ...(copy.faultNames === null ? [] : ['water.consistency_faults']),
      ],
      crop_version: crop.version,
      weather_rows: horizon.map((day) => weatherRowKey(context, day.date)),
      observations: [],
      precondition: `less than ${stated(context, needOverCadence, 'mm')} of rain in the next ${String(cadence)} days`,
    },
  });
}

/** Thinning, which is a stage action and never weather driven. */
function ruleThin(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (stageWanting(crop, planting, 'thin') === null) return;
  const spacing = crop.sowing.spacing_in_row_cm;
  if (spacing === undefined) return;

  const bounds = windowFor('thin', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'thin',
    rule_id: 'thin.seedlings',
    template_id: 'thin.seedlings',
    slot_values: { plant_name: crop.common_name.toLowerCase(), spacing: spacing.max },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['sowing.spacing_in_row_cm'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the seedlings are still crowded',
    },
  });
}

/**
 * Potting on, which is the step of a plant's route the product could not carry.
 *
 * `pot_on` has been a declared family since the catalogue was written and there
 * was no template for it anywhere, so `generateCandidates` could not produce one
 * card. A gardener raising a cherry tomato under cover was told to sow it, asked
 * what it looked like, told to harden it off and told to plant it out, and was
 * never once told to move it out of the seed tray it had outgrown. That is the
 * gap the captain's decision of 25 August 2026 names when it says the whole
 * process has to be taken account of: "they may need to start from trays to sow
 * seedlings and then transplant them into pots".
 *
 * **It is dated from a curated figure and never from a lead time.** Thirteen
 * records ask for it on a stage's own `actions`, which is the same signal
 * `ruleThin` and `ruleSupport` are dated from and the only one that could
 * honestly date this: no consulted extension source publishes how many days
 * after germination a seedling wants a bigger pot, and inventing one would be
 * inventing the number this repository refuses to invent.
 *
 * **Two gates, and the second is the whole of what makes it a potting on.** The
 * stage says the plant is ready, and `wasRaisedUnderCover` says the plant is in
 * something it can outgrow rather than in the ground. Four records name both
 * routes and carry `pot_on` on a stage all the same, so without the second gate
 * a basil sown straight into a bed in May would be told to lift it into a pot.
 * It is `wasRaisedUnderCover` rather than `isUnderCover`, for the reason
 * `ruleHardenOff` reads the same one: `isUnderCover` asks a second time whether
 * the plant is standing at the stage a raised plant waits at, and a plant is
 * potted on well before it gets there.
 *
 * Nothing stops it being offered again except the answer, through
 * `REPEAT_BY_FAMILY` and the validator's own `rejectForSettled`, which is the
 * road `ruleSupport` already takes. The table said `once_and_already_settled`
 * until this landed and no record gates any stage on the family, so the card
 * would have come back on every morning of a stage that runs up to 35 days.
 */
function rulePotOn(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (stageWanting(crop, planting, 'pot_on') === null) return;
  if (!wasRaisedUnderCover(crop, planting)) return;

  const bounds = windowFor('pot_on', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'pot_on',
    rule_id: 'pot_on.into_a_bigger_pot',
    template_id: 'pot_on.into_a_bigger_pot',
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      // The stage's own `actions` and nothing else, because nothing else was
      // read. There is no size on this card, so no size is cited: the only
      // container figure a record publishes is the final one, and the pot a
      // seedling steps through on the way there is not curated anywhere.
      crop_fields: ['stages.actions'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the roots have filled the container the plant was raised in',
    },
  });
}

/**
 * Support, which is one physical act however long the plant stands.
 *
 * The rule is a stage gate and nothing else, which is what it always was: the
 * plant is tall enough, the record asks for a stake, so the job is offered. What
 * stops it being offered again is the answer, through `REPEAT_BY_FAMILY` and the
 * validator's own `rejectForSettled`. Adding the gate here instead would put one
 * family's copy of a rule that belongs to every one-time family; see `once.ts`.
 */
function ruleSupport(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (stageWanting(crop, planting, 'support') === null) return;
  if (crop.suitability.support_required === 'none') return;

  const bounds = windowFor('support', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'support',
    rule_id: 'support.stake',
    template_id: 'support.stake',
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      support_kind: crop.suitability.support_required,
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['suitability.support_required'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition:
        'the plant is tall enough to need holding up and short enough to tie in without damage',
    },
  });
}

/** The pinching template each curated style asks for. Adding a style breaks the compile here. */
const PINCH_TEMPLATE_BY_STYLE: Readonly<Record<PinchStyle, string>> = {
  side_shoot: 'prune.pinch.side_shoots',
  growing_tip: 'prune.pinch.growing_tip',
};

/**
 * Pinching, which is two opposite jobs and never one.
 *
 * The stage says the job happens and `training.pinch_style` says which job it
 * is. A crop with no training group produces nothing here, which is the safe
 * outcome and the ordinary one: most crops are never pinched, and the two that
 * are want the opposite thing done to them.
 */
function rulePinch(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (stageWanting(crop, planting, 'pinch') === null) return;
  if (crop.training === null) return;

  const bounds = windowFor('prune.pinch', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'prune.pinch',
    rule_id: `prune.pinch.${crop.training.pinch_style}`,
    template_id: PINCH_TEMPLATE_BY_STYLE[crop.training.pinch_style],
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['training.pinch_style'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the plant is still growing and has not been cut back this week',
    },
  });
}

/**
 * Pollination, on the crops where a flower cannot set fruit on its own.
 *
 * Gated on the record's own botany rather than on the stage alone, so a crop
 * whose flowers are perfect can never reach it however its stages are written.
 * A tomato needs nothing said and saying it would invent a worry; the crop
 * linter holds the same rule from the data side.
 */
function rulePollinate(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (stageWanting(crop, planting, 'pollinate') === null) return;
  const sexes = new Set(crop.flower_sexes);
  if (!sexes.has('male') || !sexes.has('female')) return;

  const bounds = windowFor('pollinate', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'pollinate',
    rule_id: 'pollinate.separate_flowers',
    template_id: 'pollinate.by_insects',
    slot_values: { plant_name: crop.common_name.toLowerCase() },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['flower_sexes'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the plant is in flower and no fruit has set yet',
    },
  });
}

/**
 * True when the outdoor forecast is the weather this planting is actually in.
 *
 * The heat rule's gate, and the watering rule's. It rules out a greenhouse,
 * whose daytime interior the outdoor forecast says nothing reliable about, and
 * it rules out a tray still under cover, which spends the heat run indoors and
 * on which no rain lands.
 *
 * Frost asks a different question and has its own gate, `facesTheNight`. The
 * two used to share this one, which meant a greenhouse got no frost warning at
 * all and plan section 6.6 was not implemented.
 */
function standsInTheForecast(context: GenerationContext, item: ResolvedPlanting): boolean {
  const { crop, planting } = item;
  return (
    planting.status === 'active' &&
    standsInTheOutdoorForecast(context.space.exposure) &&
    !isUnderCover(crop, planting)
  );
}

/**
 * True when the outdoor night minimum is the night this planting will actually
 * spend.
 *
 * The frost rule's own gate, and it is deliberately wider than the heat rule's.
 * The two families ask different questions of the same forecast and a structure
 * answers them differently, which is the physics plan section 6.1 sets out. By
 * day a closed house runs hotter than the air outside by an amount nothing here
 * knows, so the outdoor maximum is not the number a plant under glass is sitting
 * at and `heat.protect` must stay out. By dawn an unheated house has lost its
 * heat to a clear sky and sits close to outside, so the outdoor minimum is very
 * nearly the number that plant is sitting at, and section 6.6 states the
 * conclusion outright: a greenhouse never suppresses a frost warning.
 *
 * A tray still under cover inside an *outdoor* space is a different thing again
 * and stays excluded: the space is where it is going rather than where it is. A
 * plant in a greenhouse space is already where it is.
 */
function facesTheNight(context: GenerationContext, item: ResolvedPlanting): boolean {
  const { exposure } = context.space;
  if (item.planting.status !== 'active') return false;
  if (!facesTheOutdoorNight(exposure)) return false;
  if (exposure === 'greenhouse') return true;
  return !isUnderCover(item.crop, item.planting);
}

/**
 * The plantings of one space, grouped as one job of a family speaks for them.
 *
 * `subject.ts` holds the two keys and says which family folds on which: the heat
 * interrupt and the three waterings on the crop in the container, because each
 * card states a figure read off that crop's own record, and the frost interrupt
 * on the container alone, because a sheet of fleece does not ask what is under
 * it. This is the forward reading of those keys; the validator reads the same
 * ones backward when it decides whether a card is already open.
 *
 * @param items - Every planting paired with its crop record, in the space's own
 *        order, which is what keeps the plant that speaks for a group stable.
 * @param keyOf - The grain, which is one of the two keys `subject.ts` exports.
 * @returns One group per key, in first-seen order.
 */
function groupedBy(
  items: readonly ResolvedPlanting[],
  keyOf: (planting: Planting) => string,
): readonly (readonly ResolvedPlanting[])[] {
  const groups = new Map<string, ResolvedPlanting[]>();
  for (const item of items) {
    const key = keyOf(item.planting);
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** True where this plant faces the night at a stage its record does not shrug off. */
function needsFrostCover(context: GenerationContext, item: ResolvedPlanting): boolean {
  return facesTheNight(context, item) && !toleratesFrostAtStage(item.crop, item.planting);
}

/**
 * Frost protection: one card per container, not one per crop and not one per
 * plant.
 *
 * The fleece is one sheet and it does not ask what is under it. Throwing it over
 * a bed covers the radish and the basil alike, so everything standing in one
 * container facing one frosty night is one job.
 * `WITHHOLDING_COST_BY_FAMILY` in the domain recorded the per-plant version as a
 * grouping defect; 21 August 2026 took it the rest of the way, past the crop and
 * on to the container. `the_container` in `JobSubject` argues the boundary,
 * including why the structure over the container is not it.
 *
 * One card **per frosty night**, though, and that is unchanged: a night is what
 * kills, the fleece comes off in the morning so the plants get light, and it
 * goes back on the next evening. So the frost family groups across plants and
 * never across nights. Heat is the other way round and `ruleHeatProtect` says
 * why.
 *
 * The least frost-tolerant plant that needs covering speaks for the container.
 * See `frostSpeakerIn`.
 */
function ruleFrostProtect(builder: Builder, items: readonly ResolvedPlanting[]): void {
  for (const group of groupedBy(items, containerKey)) {
    const speaker = frostSpeakerIn(builder.context, group);
    if (speaker !== null) coverFirstFrostyNight(builder, speaker);
  }
}

/**
 * The plant that speaks for a container facing a frosty night, or null where
 * nothing in it needs covering.
 *
 * The least frost-tolerant of them, read at the stage each one is standing on,
 * and that is the whole of the choice: the card is that crop's own existing card
 * rather than a sentence merged out of several. Nothing is averaged and nothing
 * is invented; one curated record is chosen and it is the plant that would be
 * lost first, so the cover the card asks for is enough for everything beside it.
 *
 * `FROST_TOLERANCE_VALUES` runs from most to least tolerant, so the furthest
 * along it wins. A tie is settled by the space's own planting order, which is
 * what keeps the plant a container's card names stable from night to night.
 */
function frostSpeakerIn(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): ResolvedPlanting | null {
  let speaker: ResolvedPlanting | null = null;
  let sensitivity = -1;
  for (const item of group) {
    if (!needsFrostCover(context, item)) continue;
    const rank = FROST_TOLERANCE_VALUES.indexOf(frostToleranceAtStage(item.crop, item.planting));
    if (rank <= sensitivity) continue;
    speaker = item;
    sensitivity = rank;
  }
  return speaker;
}

/**
 * Whether the gardener's own heater covers this night, recorded as a hold.
 *
 * Plan section 6.6 in the one place it can change what a gardener is told. An
 * unheated greenhouse never reaches this: it gets no offset at all, so the task
 * fires exactly as it would outdoors. A heated one is trusted only while the
 * outdoor minimum stays at or above the set point the gardener gave, which a
 * night cold enough to reach a frost band essentially never does.
 *
 * It is recorded rather than returned quietly because nothing is dropped
 * silently, and because this is the one decision in the product where a
 * structure is allowed to argue with a frost warning. If it ever starts firing,
 * somebody should be able to see that it did.
 */
function heldByHeater(builder: Builder, item: ResolvedPlanting, day: ForecastDay): boolean {
  const profile = greenhouseProfileOf(builder.context.space);
  if (profile === null) return false;
  if (!heaterCoversNight(profile, day.temperature_min_c)) return false;
  const setPoint = stated(builder.context, profile.heater_set_point_c ?? 0, 'C');
  hold(
    builder,
    'frost.protect',
    item,
    `the greenhouse heater is set to hold ${setPoint} and the outdoor low on ${day.date} stays at or above it`,
    // The one hold of this family a withdrawal can really select, so it is the
    // one that has to carry a sentence for the book. A card raised for a night
    // the heater then covers is taken back on the night it names, and the
    // gardener's half says what that means for them without naming the night:
    // never a calendar date, and never where the figure came from.
    {
      aboutDay: day.date,
      said: `the greenhouse heater is set to hold ${setPoint}, which covers that night`,
    },
  );
  return true;
}

/**
 * Walks the forecast for the first night this planting has to be covered.
 *
 * The first day close enough to act on ends the search. A second cover task for
 * a frost further out says nothing the first one has not already said.
 */
function coverFirstFrostyNight(builder: Builder, item: ResolvedPlanting): void {
  for (const day of builder.context.forecast.days) {
    // A night nobody answered for is neither a frosty night nor a safe one, and
    // the card states a probability, so there is no card to raise. It is held
    // rather than passed over in silence, so the pass's own record says the
    // night was unanswered, and the walk goes on: a night further out that was
    // answered still gets its card.
    //
    // Proposing nothing for such a night is not the frost having gone, and the
    // withdrawal judgement is where that difference is kept: a card already out
    // about this night keeps its warning rather than being taken back on the
    // strength of this silence. See `theCardsDayWasAnswered` in
    // `withdrawal.ts`, which is why the gardener's half below reaches no diary.
    if (!frostWasAnswered(day)) {
      hold(
        builder,
        'frost.protect',
        item,
        `no national model gave a minimum temperature for ${day.date}, so nothing says whether that night is frosty`,
        { aboutDay: day.date, said: NOTHING_SAID_ABOUT_THAT_NIGHT },
      );
      continue;
    }
    if (!PROTECTIVE_FROST_BANDS.includes(day.frost_band)) continue;
    if (heldByHeater(builder, item, day)) return;
    if (pushFrostProtect(builder, item, day)) return;
  }
}

/**
 * Which cover template a frost task takes, by where the plant is standing.
 *
 * A gardener inside a greenhouse gets different instructions from one in a bed,
 * and one of those instructions is that the glass will not save the plants
 * tonight. The trigger is identical either way, which is plan section 6.6's
 * "a greenhouse never suppresses a frost warning".
 */
function frostTemplateFor(context: GenerationContext): string {
  return context.space.exposure === 'greenhouse'
    ? 'frost.protect.cover_greenhouse'
    : 'frost.protect.cover';
}

/**
 * True when the crop shrugs the frost off where it currently stands.
 *
 * The stage figure wins over the crop-wide one, because a seedling of a hardy
 * crop is not yet hardy.
 */
function toleratesFrostAtStage(crop: CropRecord, planting: Planting): boolean {
  const tolerance = frostToleranceAtStage(crop, planting);
  return tolerance === 'very_hardy' || tolerance === 'hardy';
}

/**
 * How much frost this plant survives where it is standing now.
 *
 * The stage figure wins over the crop-wide one, for the reason above, and it is
 * split out because two rules ask the same question of it: the warning asks
 * whether to tell the gardener to cover the plant tonight, and `end.ts` asks
 * whether the first autumn frost is the end of it. One reading rather than two.
 *
 * @param crop - The curated record behind the plant.
 * @param planting - The planting as it stands.
 * @returns The tolerance in force at its current stage.
 */
export function frostToleranceAtStage(crop: CropRecord, planting: Planting): FrostTolerance {
  const stage = stageFor(crop, planting.current_stage_key);
  return stage?.frost_tolerance_at_stage ?? crop.suitability.frost_tolerance;
}

/**
 * How many nights ahead a forecast day's frost falls.
 *
 * Counted between calendar days rather than between instants, because both the
 * lookahead and the phrase the frost interrupt uses are stated in days and the
 * forecast is keyed on the garden's own calendar dates. Measured from the
 * instant, a pass run at six in the evening put tomorrow night six hours away,
 * which `differenceInDays` truncates to nought: the gate then let a frost past
 * its band's lookahead through, and the push would have called tomorrow night
 * tonight. The card says no night at all, so nothing on it can be wrong this
 * way; the gate above it still can.
 *
 * Counted from `context.today` rather than from the UTC date of the instant, so
 * that this and `apps/engine/src/notify/interrupt.ts` count the same nights.
 * Both are the garden's own calendar day, and until 22 August 2026 this one was
 * not: a garden nine hours from UTC had the generator and the notifier naming
 * two different nights for one frost.
 *
 * @param context - The generation context, which carries the pass's own day.
 * @param day - The forecast day the frost falls on.
 * @returns Whole calendar days from the pass to that night.
 */
function nightsUntil(context: GenerationContext, day: ForecastDay): number {
  return daysAhead(context, day.date);
}

/**
 * How many whole days ahead of the pass a forecast date falls.
 *
 * The same reading `nightsUntil` takes about a frost night, said about a heat
 * run's own two dates, and it is one function rather than three because three
 * copies of one calendar reading is three places for them to disagree about the
 * same morning.
 *
 * Counted from `context.today`, which is the garden's own calendar day, and
 * never from `context.at`. A forecast day is keyed on the date where the bed is
 * standing, so the UTC date of the pass instant is a different date for half the
 * world at five in the morning. The three heat readers counted off the instant
 * until 29 August 2026: on a Chicago pass at five, `context.at` is 10:00 UTC, so
 * every forecast date west of UTC measured fourteen hours short and
 * `differenceInDays` truncated the reading down a whole day. A run two days out
 * then read as one, which is inside `HEAT_INTERRUPT_LEAD_DAYS`, so the card took
 * the imminent band that wakes a gardener where the approaching one is right; a
 * run four days out read as three and went out rather than being held; and
 * `shadeDays` lost the closing day of the spell.
 *
 * A replay is unaffected either way, because it steps at UTC midnight and hands
 * over the same day it built its instant from, so `context.at` and
 * `parseIsoDate(context.today)` are one instant there. Only a pass run at a real
 * time of day, which is `apps/engine`, could ever read the two apart.
 *
 * @param context - The generation context, which carries the pass's own day.
 * @param date - A forecast date, in the garden's own calendar.
 * @returns Whole calendar days from the pass to that date.
 */
function daysAhead(context: GenerationContext, date: string): number {
  return differenceInDays(passDay(context), parseIsoDate(date));
}

/**
 * There is no window left on the frosty day, so no card can be named for it.
 *
 * Only for a forecast row whose night is already behind the garden's own day,
 * which a forecast that opens on today cannot hold. It is kept because the
 * generator is handed whatever slice its caller sliced, and a card whose window
 * ended before it opened is worse than no card: it is born overdue, the expiry
 * sweep reaches it on the same pass, and `observe.confirm` then asks the
 * gardener about a night nothing ever told them about.
 *
 * **It used to mean something else, and that is the defect this closes.** The
 * window was measured from `context.at` against a day placed at UTC midnight,
 * so a `trellis/forecast.changed` pass in a Minneapolis evening, at 20:00 local
 * on the frosty day, which is 01:00 UTC on the day after it, asked for a window
 * that ended before it began and the card for that same night was held.
 * West of UTC that was every evening pass, and the gardener was told nothing
 * about a frost they still had the whole evening to cover for. The window opens
 * on the pass's own day now, so a night at or ahead of that day always has one.
 */
const NO_FROST_WINDOW_LEFT = null;

/**
 * The window a frost card carries, which closes with the night it warns about.
 *
 * The end of the frosty day, which is the shape `timeline-window-bar.html`
 * draws for a weather job and the shape `apps/app/src/day/window.ts` already
 * reads: the event is the window's final day and the hatch sits on it.
 *
 * **So this window is where the card states which night it is about**, and
 * `lastUsableDate` is the one reading of it. The card says no night in words,
 * `weather-supersession.ts` decides what a fresher warning replaces by reading
 * this, and since 29 August 2026 `apps/engine/src/notify/interrupt.ts` names
 * the night of its one push by reading it too. A second reading is what that
 * module used to make, walking the forecast for its first protective row, and
 * the two named different nights for one frost whenever the pass left a card
 * about a later night standing.
 *
 * **Both ends are calendar days at their own midnight, and deliberately not
 * instants.** Dusk is a time of day and nothing here holds one: a share of the
 * day is what `instantWithinDay` turns into a local time, so the hour a frost
 * window carried until 23 August 2026 was share 0.75, which is six in the
 * evening in every timezone and roughly two hours before dark. The day's own
 * end is the one instant that reads back as that day through `lastUsableDate`,
 * which is read in UTC, and it is the gardener's own midnight where the app
 * draws it.
 *
 * The start is the pass's own day rather than the pass's own instant, which is
 * `passDay` and is the frame every other window in this file now opens on. It
 * matters here more than anywhere else, because this is the one window whose
 * end is fixed by something outside the pass: a start taken from the instant
 * could overrun it, and did.
 *
 * The frosty day is a ceiling and never a length: `WINDOW_BOUNDS_BY_FAMILY`
 * carries enough slack for the widest window the lookahead can produce, so
 * nothing trims this to fit. It cannot be shorter than a whole day either, now
 * that both ends sit on one, so `clamped` is false for every frost card the
 * generator writes; the field is still filled in rather than dropped, because
 * the waiver belongs to the window and not to the family, and the validator
 * reads it the same way for every candidate.
 *
 * @param start - When the window opens, which is the pass's own day.
 * @param frostNight - The frosty night, at its own UTC midnight.
 * @returns The window, or null where that night is behind the pass's own day.
 */
function frostWindow(start: Date, frostNight: Date): BandedWindow | null {
  const end = addDays(frostNight, 1);
  const hours = (end.getTime() - start.getTime()) / MILLISECONDS_PER_HOUR;
  if (hours <= 0) return NO_FROST_WINDOW_LEFT;
  return { start, end, clamped: hours < WINDOW_BOUNDS_BY_FAMILY['frost.protect'].minHours };
}

function pushFrostProtect(
  builder: Builder,
  item: ResolvedPlanting,
  day: FrostAnsweredDay,
): boolean {
  const { context } = builder;
  const { crop, planting } = item;
  const band = day.frost_band === 'high' ? 'high' : 'elevated';
  const lookahead = FROST_BAND_LOOKAHEAD_DAYS[band];
  const frostNight = parseIsoDate(day.date);
  const nightsAway = nightsUntil(context, day);
  if (nightsAway > lookahead) {
    hold(
      builder,
      'frost.protect',
      item,
      `frost is ${String(Math.round(day.frost_probability * 100))} percent likely on ${day.date}, which is ${String(nightsAway)} days out and beyond the ${String(lookahead)} day lookahead for the ${band} band`,
      { aboutDay: day.date },
    );
    return false;
  }

  const bounds = frostWindow(passDay(context), frostNight);
  if (bounds === NO_FROST_WINDOW_LEFT) {
    hold(
      builder,
      'frost.protect',
      item,
      `frost is ${String(Math.round(day.frost_probability * 100))} percent likely on ${day.date}, which is behind ${context.today}, the day this pass is standing on, so that night is already over`,
      { aboutDay: day.date },
    );
    return false;
  }

  push(builder, {
    planting_id: planting.id,
    family: 'frost.protect',
    rule_id: 'frost.protect.cover',
    template_id: frostTemplateFor(context),
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      frost_probability_percent: Math.round(day.frost_probability * 100),
      temperature_min: day.temperature_min_c,
    },
    urgency: FROST_URGENCY_BY_BAND[band],
    weather_dependent: true,
    window_start: bounds.start,
    window_end: bounds.end,
    window_clamped_to_band: bounds.clamped,
    justification: {
      crop_fields: [`stages.${planting.current_stage_key}.frost_tolerance_at_stage`],
      crop_version: crop.version,
      weather_rows: [weatherRowKey(context, day.date)],
      observations: [],
      precondition: `frost probability on ${day.date} stays at or above the ${band} band`,
    },
  });
  return true;
}

/**
 * The crop's heat group where this plant is standing in the outdoor forecast at
 * a stage its own record puts at risk, and null otherwise.
 *
 * Three gates and each of them is a fact rather than a design choice. A crop
 * with no curated heat group is silent, which is most of the set. A crop at a
 * stage its own record does not name is silent too: a tomato seedling has no
 * flowers to drop and telling it otherwise is the noise that gets an interrupt
 * channel muted. And a greenhouse is excluded for the same reason the greenhouse
 * condition rule refuses to derive an interior number from the outdoor forecast:
 * a structure under a heat run is hotter than the air outside it by an amount
 * nothing here knows.
 */
function heatAtRisk(context: GenerationContext, item: ResolvedPlanting): CropHeat | null {
  if (!standsInTheForecast(context, item)) return null;
  const { heat } = item.crop;
  if (heat === null) return null;
  return heat.stages_at_risk.includes(item.planting.current_stage_key) ? heat : null;
}

/** The plant that speaks for a group under a heat run, and the record it speaks from. */
interface HeatSpeaker {
  readonly item: ResolvedPlanting;
  readonly heat: CropHeat;
}

/** The first plant of a group its own record puts at risk, or null where none is. */
function heatSpeakerIn(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): HeatSpeaker | null {
  for (const item of group) {
    const heat = heatAtRisk(context, item);
    if (heat !== null) return { item, heat };
  }
  return null;
}

/**
 * Heat protection: one card per crop in a container, for the whole spell.
 *
 * The frost rule's opposite number, and deliberately built on the same parts:
 * the same forecast, the same urgency ladder, the same interrupt level at the
 * top of it, and now the same grouping. Two things still differ and both are
 * facts about heat.
 *
 * The trigger is a run rather than a day, because one hot afternoon is not the
 * event. See `HEAT_RUN_DAYS`.
 *
 * And the card is one act over a stretch of days rather than one a morning.
 * Fleece comes off at dawn and goes back on at dusk, so a frost card is per
 * night; shade cloth goes up before the run and stays up until the heat breaks,
 * so a heat card is per spell. `HeatRun.lastHotDay` is where the spell ends and
 * the card's window runs to it. Before that the run was re-offered every morning
 * it was still forecast: eighteen of the twenty-three cards one radish batch was
 * ever handed were this one sentence, measured over the 2027 Minneapolis season
 * on 21 August 2026.
 */
function ruleHeatProtect(builder: Builder, items: readonly ResolvedPlanting[]): void {
  for (const group of groupedBy(items, cropInContainerKey)) {
    const speaker = heatSpeakerIn(builder.context, group);
    if (speaker !== null) heatRunOver(builder, speaker, group);
  }
}

/**
 * Why this group needs nothing said to it about the run it is facing, or null.
 *
 * The shade the gardener already put up, read across the whole group because the
 * cloth is one sheet over one bed. `shade_up_until` in the domain carries the
 * last day the card that asked for it reached, so this is exact rather than a
 * guess at how long a cloth stays out.
 */
function shadeAlreadyUp(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): HoldWords | null {
  const until = shadeStandingUntil(group.map((item) => item.planting));
  if (until === null) return null;
  if (until < context.today) return null;
  return {
    reason: `the shade over these plants is already up until ${until}`,
    // The day itself stays in the log. What a gardener is told is the fact
    // rather than the date, which is the same rule every other sentence in the
    // product keeps.
    said: 'the shade over these plants is already up',
  };
}

/** The run the group is facing, unless the shade for it is already standing. */
function heatRunOver(
  builder: Builder,
  speaker: HeatSpeaker,
  group: readonly ResolvedPlanting[],
): void {
  const run = firstHeatRun(builder.context.forecast.days, speaker.heat);
  if (run === null) return;

  const standing = shadeAlreadyUp(builder.context, group);
  if (standing !== null) {
    hold(builder, 'heat.protect', speaker.item, standing.reason, { said: standing.said });
    return;
  }
  offerHeatProtect(builder, speaker, run);
}

/** The task, or a hold where the run is still too far out to put shade up for. */
function offerHeatProtect(builder: Builder, speaker: HeatSpeaker, run: HeatRun): void {
  const { context } = builder;
  const { heat } = speaker;
  const daysAway = daysAhead(context, run.startsOn);
  if (daysAway > HEAT_RUN_LOOKAHEAD_DAYS) {
    hold(
      builder,
      'heat.protect',
      speaker.item,
      `a run of ${String(run.days)} days at or above ${stated(context, heat.day_max_temp_c.min, 'C')} starts on ${run.startsOn}, which is ${String(daysAway)} days out and beyond the ${String(HEAT_RUN_LOOKAHEAD_DAYS)} day lookahead`,
      // The hold a withdrawal of this family really lands on. A card raised for
      // a spell that has since moved further out is taken back, and without a
      // sentence of its own the book said only that the weather had changed,
      // which is true of every cancellation the product can make and therefore
      // tells the gardener nothing.
      {
        said: `a spell at or above ${stated(context, heat.day_max_temp_c.min, 'C')} is still too far off to put shade up for`,
      },
    );
    return;
  }
  pushHeatProtect(builder, speaker.item, heat, run);
}

/**
 * How many days the shade has to stay up for, counted from the pass's own day.
 *
 * To the end of the spell's last hot day rather than to the start of the run, so
 * one card stands for the whole spell instead of one being raised each morning
 * of it. The plus one is the whole of the closing day: a window that stopped at
 * the last hot day's own midnight would take that day away from the gardener.
 *
 * `WINDOW_BOUNDS_BY_FAMILY` clamps the result, and its ceiling is the forecast
 * horizon, so the window can never outlive the forecast behind it.
 *
 * Counted through `daysAhead`, so the garden's own calendar decides it. Read off
 * the instant instead, a pass west of UTC lost the closing day and the cloth was
 * asked to stand for one day fewer than the spell it covers.
 */
function shadeDays(context: GenerationContext, run: HeatRun): number {
  return Math.max(1, daysAhead(context, run.lastHotDay) + 1);
}

/** Emits the heat protection task for a run that is close enough to act on. */
function pushHeatProtect(
  builder: Builder,
  item: ResolvedPlanting,
  heat: CropHeat,
  run: HeatRun,
): void {
  const { context } = builder;
  const { crop, planting } = item;
  const daysAway = daysAhead(context, run.startsOn);
  const bounds = windowFor('heat.protect', passDay(context), shadeDays(context, run));

  push(builder, {
    planting_id: planting.id,
    family: 'heat.protect',
    rule_id: 'heat.protect.run',
    template_id: HEAT_TEMPLATE_BY_RESPONSE[heat.response],
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      run_days: run.days,
      peak_temperature: run.peakTemperatureC,
      onset_temperature: heat.day_max_temp_c.min,
      relief_steps: heatReliefSteps(heat.relief),
    },
    urgency:
      daysAway <= HEAT_INTERRUPT_LEAD_DAYS ? HEAT_URGENCY_IMMINENT : HEAT_URGENCY_APPROACHING,
    weather_dependent: true,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['heat.day_max_temp_c', 'heat.response', 'heat.relief'],
      crop_version: crop.version,
      weather_rows: runDays(context, run).map((date) => weatherRowKey(context, date)),
      observations: [],
      precondition: `the forecast still holds ${String(run.days)} days at or above ${stated(context, heat.day_max_temp_c.min, 'C')} from ${run.startsOn}`,
    },
  });
}

/** The forecast dates the run covers, which are the rows the task is justified by. */
function runDays(context: GenerationContext, run: HeatRun): readonly string[] {
  const start = context.forecast.days.findIndex((day) => day.date === run.startsOn);
  return start < 0
    ? []
    : context.forecast.days.slice(start, start + run.days).map((day) => day.date);
}

/**
 * Greenhouse conditions, which are read off the record and never inferred.
 *
 * Every number in the resulting task comes from a curated
 * `greenhouse.targets` row. There is no fallback, no offset applied to the
 * outdoor forecast, and no model-chosen sentence. A crop with no target row
 * for its stage produces silence, which is the safe outcome.
 */
function ruleGreenhouseCondition(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (planting.status !== 'active') return;
  if (context.space.exposure !== 'greenhouse') return;

  const profile = greenhouseProfileOf(context.space);
  if (profile === null) return;

  const target = greenhouseTargetFor(crop, planting.current_stage_key);
  if (target === undefined) {
    hold(
      builder,
      'greenhouse.condition',
      item,
      `no curated greenhouse target for the ${planting.current_stage_key} stage, so the engine has no number to state`,
    );
    return;
  }

  const stage = stageFor(crop, planting.current_stage_key);
  const stageDays = stage?.typical_duration_days?.max ?? 0;
  const bounds = windowFor('greenhouse.condition', passDay(context), stageDays);

  push(builder, {
    planting_id: planting.id,
    family: 'greenhouse.condition',
    rule_id: 'greenhouse.condition.hold_band',
    template_id: conditionTemplateFor(profile),
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      day_temp_min: target.air_temp_day_c.min,
      day_temp_max: target.air_temp_day_c.max,
      night_temp_min: target.air_temp_night_c.min,
      night_temp_max: target.air_temp_night_c.max,
      damage_temp_min: target.damage_temp_min_c,
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [`greenhouse.targets.${planting.current_stage_key}`],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: `the planting is still at the ${planting.current_stage_key} stage`,
    },
  });
}

/**
 * How long the picking window runs, and whether the record may be cited for it.
 *
 * Not every record can say. `harvest_window_days` is the curator's estimate on
 * every crop in the set, because no consulted source publishes a picking period
 * in days for a home garden: they all end the season at the first autumn frost
 * instead. Citing it would have the confidence gate reject the whole harvest
 * task, which is how the product came to tell nobody to pick anything.
 *
 * So a low-confidence figure is not used and not cited, and the window falls
 * back to the family's own floor. The gardener still gets told the crop is
 * ready and still gets the curated cues; what they do not get is a number
 * nobody published dressed up as a deadline.
 */
function harvestWindow(crop: CropRecord): { days: number; citable: boolean } {
  const citable = fieldConfidence(crop.harvest, 'harvest_window_days') !== 'low';
  const floorDays = WINDOW_BOUNDS_BY_FAMILY.harvest.minHours / HOURS_PER_DAY;
  return { days: citable ? crop.harvest.harvest_window_days.min : floorDays, citable };
}

/** Harvesting, and what a ready one looks like on this crop. */
function ruleHarvest(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (stageWanting(crop, planting, 'harvest') === null) return;

  const window = harvestWindow(crop);
  const bounds = windowFor('harvest', passDay(context), window.days);
  // A flowering annual is cut rather than picked, and the two are different
  // jobs in different words. Everything else about the rule is the same, which
  // is why the template varies and the rule does not fork.
  const template = HARVEST_TEMPLATE_BY_CATEGORY[crop.crop_category] ?? DEFAULT_HARVEST_TEMPLATE;
  push(builder, {
    planting_id: planting.id,
    family: 'harvest',
    rule_id: template,
    template_id: template,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      ripeness_detail: ripenessDetail(crop),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [
        'harvest.ripeness_cues',
        'harvest.harvest_method',
        ...(window.citable ? ['harvest.harvest_window_days'] : []),
      ],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the crop is at a usable size',
    },
  });
}

/**
 * What the item is called in a held reason, which is the one place the engine
 * names it outside a template.
 *
 * A support is named by its own enumerated value rather than by a word for it,
 * because the value is already the English word a gardener uses: a stake is a
 * stake. A fill is not, so that one is looked up.
 */
function supplyLabel(need: SupplyNeed): string {
  switch (need.supply) {
    case 'seed':
      return 'seed';
    case 'plant':
      return 'plants';
    case 'support':
      return need.supportKind;
    case 'growing_medium':
      return GROWING_MEDIUM_NAMES[need.medium];
    default:
      return assertNever(need, 'supply need');
  }
}

/** The template a need fills, its slots, and the crop fields it stands on. */
interface AcquisitionCopy {
  readonly templateId: string;
  readonly slots: Record<string, SlotValue>;
  readonly cropFields: readonly string[];
  readonly precondition: string;
}

/**
 * One need, turned into the parts a candidate needs.
 *
 * Every figure is either the garden's own, meaning a plant count or a container
 * volume the gardener stated, or a curated crop field. There is no third source
 * and there is deliberately nowhere for one to appear: a price or a supplier
 * would have to be invented here, and amendment A10 says the product does not
 * hold either.
 */
function acquisitionCopy(
  need: SupplyNeed,
  inHandBy: Date,
  whileTheJobStands: boolean,
): AcquisitionCopy {
  const plant_name = need.item.crop.common_name.toLowerCase();
  const needed_by = dayAndShortMonth(formatIsoDate(inHandBy));
  if (need.supply === 'seed') {
    return {
      templateId: whileTheJobStands ? 'acquire.seed.sowing_open' : 'acquire.seed',
      slots: { plant_name, plant_count: need.plantCount, needed_by },
      cropFields: ['sowing.propagation_methods', need.citedField],
      precondition: `the ${plant_name} is still planned rather than sown, and nobody has said the seed is already here`,
    };
  }
  if (need.supply === 'plant') {
    return {
      templateId: whileTheJobStands ? 'acquire.plant.run_open' : 'acquire.plant',
      slots: {
        plant_name,
        plant_count: need.plantCount,
        needed_by,
        hardening_days: need.hardeningDays,
      },
      cropFields: ['sowing.propagation_methods', need.citedField],
      precondition: `the ${plant_name} is still planned, and nobody has said the plants are already here`,
    };
  }
  if (need.supply === 'support') {
    return {
      templateId: 'acquire.support',
      slots: {
        plant_name,
        support_kind: need.supportKind,
        plant_count: need.plantCount,
        needed_by,
      },
      cropFields: ['suitability.support_required', need.citedField],
      precondition: `the ${plant_name} is not in the ground yet, and nobody has said the ${need.supportKind} is already here`,
    };
  }
  return {
    templateId: whileTheJobStands ? 'acquire.growing_medium.sowing_open' : 'acquire.growing_medium',
    slots: {
      plant_name,
      medium_name: supplyLabel(need),
      medium_volume: need.litres,
      container_label: need.containerLabel,
      needed_by,
    },
    cropFields: ['medium.media', need.citedField],
    precondition: `the ${need.containerLabel} still records no fill against it`,
  };
}

/**
 * Why the item is no longer worth getting, in the words of whichever deadline
 * has run out.
 *
 * Three sentences, because the deadlines mean three different things. Before the
 * job appeared, the deadline was a promise about lead time and missing it is a
 * missed delivery. Once the job stood on the list, the deadline was the last
 * day the job itself could be done, and missing it means the chance is gone, so
 * the sentence names that day rather than a delivery date weeks behind it.
 *
 * A bought plant is the third, and it needs its own words twice over. What ran
 * out is the season rather than a job with a window, so "the job the plants was
 * for" is both untrue and ungrammatical; and the day it names is the last day
 * the run outside could still have finished, which is a figure the sentence has
 * to explain rather than state.
 *
 * @param need - The need being dated, which says what ran out.
 * @param dates - The dates this need was worked out to.
 * @param label - What the item is called.
 * @returns The reason, in the shape every other held reason takes.
 */
function acquisitionIsOverReason(need: SupplyNeed, dates: AcquisitionDates, label: string): string {
  const by = formatIsoDate(dates.inHandBy);
  if (need.supply === 'plant' && dates.whileTheJobStands) {
    return `the ${label} had to be here by ${by} for the ${String(need.hardeningDays)} days outside to finish before the season ends`;
  }
  if (dates.whileTheJobStands) {
    return `the job the ${label} was for closed on ${by}, so there is nothing left this year for it to be spent on`;
  }
  return `the ${label} had to be here by ${by}, which has already passed`;
}

/**
 * Emits one acquisition task, or holds it with the date it opens.
 *
 * The dating is the whole rule. The task opens the whole lead time before the
 * job it feeds, which is four weeks. What closes it depends on where the season
 * has got to: while the job is still ahead it closes the day before that job
 * appears, and once the job is on the gardener's list it closes on the last day
 * that job can be taken. See `acquisitionDates` in `acquire.ts` for both, and
 * for why the second one exists at all; no figure here was chosen for this rule.
 */
function pushAcquire(builder: Builder, need: SupplyNeed): void {
  const { context } = builder;
  const dates = acquisitionDates(need, passDay(context));
  const { opens, inHandBy } = dates;
  const label = supplyLabel(need);

  if (differenceInDays(passDay(context), opens) > 0) {
    const reason = `the ${label} is not needed until ${formatIsoDate(need.neededOn)}, and the list for it opens ${String(ACQUISITION_LEAD_DAYS)} days before that on ${formatIsoDate(opens)}`;
    hold(builder, 'acquire', need.item, reason);
    return;
  }
  // The whole of the in-hand day, because `windowWithinBand` below clamps this
  // card to the end of that same day: a gate reading the midnight that starts it
  // would refuse the card on the one day the clamp was written to keep.
  if (lastDayHasPassed(inHandBy, passDay(context))) {
    hold(builder, 'acquire', need.item, acquisitionIsOverReason(need, dates, label));
    return;
  }

  const day = passDay(context);
  const start = day.getTime() > opens.getTime() ? day : opens;
  const copy = acquisitionCopy(need, inHandBy, dates.whileTheJobStands);
  const bounds = windowWithinBand(
    'acquire',
    start,
    Math.max(1, differenceInDays(start, inHandBy)),
    inHandBy,
  );

  push(
    builder,
    {
      planting_id: need.item.planting.id,
      family: 'acquire',
      rule_id: acquireRuleId(need.supply),
      template_id: copy.templateId,
      slot_values: copy.slots,
      weather_dependent: false,
      window_start: bounds.start,
      window_end: bounds.end,
      window_clamped_to_band: bounds.clamped,
      justification: {
        crop_fields: copy.cropFields,
        crop_version: need.item.crop.version,
        weather_rows: [],
        observations: [],
        precondition: copy.precondition,
      },
    },
    `.${need.supply}`,
  );
}

/**
 * Getting hold of what a coming job needs, before it is needed.
 *
 * A space rule rather than a planting rule, and that is the point of it. Every
 * other rule answers "what does this plant need today"; this one answers "what
 * does this garden have to have in it by a date", which is a question about the
 * whole space. The grouping follows the container readiness task the design
 * system draws: one job about a crop's seed however many sowings of it are
 * planned, one job about a container's fill however many plants sit in it, and
 * never one card per plant.
 */
function ruleAcquire(builder: Builder, items: readonly ResolvedPlanting[]): void {
  for (const need of collectSupplyNeeds(builder.context, items)) {
    pushAcquire(builder, need);
  }
}

/**
 * Watering under cover, which is its own family for two reasons.
 *
 * Rain never reaches these plants, so the whole shape of `water.outdoor`, where
 * the forecast can satisfy the job instead of the gardener, does not apply: the
 * only thing that waters a greenhouse is a person. And the interior is not a
 * room, so the flat indoor cadence does not apply either. What is left is the
 * crop record's own cadence and its own weekly need, with nothing in the
 * forecast able to cancel it.
 *
 * Before this existed a greenhouse space produced no watering task of any kind,
 * because `ruleWaterOutdoor` gates on an outdoor exposure and nothing else
 * covered the case.
 */
function ruleWaterGreenhouse(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (context.space.exposure !== 'greenhouse') return;
  const stage = stageWanting(crop, planting, 'water');
  if (stage === null) return;

  const facts = waterFacts(context, crop, stage);
  if (facts === null) return;

  const since = daysSinceWatering(context, planting);
  if (since !== null && since < facts.cadence) {
    // The same closed-vocabulary fact the outdoor rule carries, because it is
    // the same fact: the last watering still covers this crop. Nothing draws it,
    // and what it does is stop the day's rest reason claiming rain covered a
    // watering that a can covered.
    hold(
      builder,
      'water.greenhouse',
      item,
      `these plants were watered ${String(since)} days ago and this stage wants water every ${String(facts.cadence)} days`,
      { note: { kind: 'watered_recently', days_ago: since, cadence_days: facts.cadence } },
    );
    return;
  }
  pushWaterGreenhouse(builder, item, facts);
}

/** Emits the under-glass watering task, which states no interior figure. */
function pushWaterGreenhouse(builder: Builder, item: ResolvedPlanting, facts: WaterFacts): void {
  const { context } = builder;
  const { crop, planting } = item;
  const bounds = windowFor('water.greenhouse', passDay(context), 1);
  const depth = Number(facts.needOverCadence.toFixed(1));

  push(builder, {
    planting_id: planting.id,
    family: 'water.greenhouse',
    rule_id: 'water.greenhouse.under_cover',
    template_id: 'water.greenhouse.under_cover',
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      water_depth: depth,
      // The same figure again, which the template states as the volume it is.
      water_per_area: depth,
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [
        'water.water_mm_per_week',
        `stages.${planting.current_stage_key}.water_mm_per_week`,
      ],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: `nothing outside reaches this planting, so the ${stated(context, facts.needOverCadence, 'mm')} it wants over ${String(facts.cadence)} days has to be given`,
    },
  });
}

/** Every crop in the house that states a ceiling at the stage it is standing at. */
function ventCeilings(items: readonly ResolvedPlanting[]): VentCeiling[] {
  const ceilings: VentCeiling[] = [];
  for (const { crop, planting } of items) {
    if (planting.status !== 'active') continue;
    const target = greenhouseTargetFor(crop, planting.current_stage_key);
    if (target !== undefined) ceilings.push({ crop, target });
  }
  return ceilings;
}

/**
 * Why the house should not be opened today, or null when it should.
 *
 * Four answers and each is a different fact. Two of them are silences rather
 * than holds and the caller treats them as such: nothing published about the
 * sun is worth recording, and a dull day is simply not the event.
 */
function ventHold(
  context: GenerationContext,
  profile: GreenhouseProfile,
  day: ForecastDay,
  ceiling: number,
): string | null {
  const sun = brightness(day);
  if (sun === 'unknown')
    return `the forecast for ${day.date} does not say how much sun it will carry`;
  if (sun === 'dull')
    return `${day.date} is not forecast to carry enough sun to heat a closed house`;
  if (!reachesCeiling(day.temperature_max_c, assumedRiseC(profile), ceiling)) {
    // The rise itself is deliberately not stated. It is a difference between
    // two temperatures rather than a temperature, and the conversion layer
    // knows only how to write an absolute one: rendered through it, the 5.6 C
    // this rule reasons with came out as 42 F, which is the same arithmetic
    // that turns a three degree warming into a ninety degree afternoon. Both
    // figures below are real readings, and the gain stays a bound in words,
    // which is what plan section 6.5 asks for anyway.
    return `the outdoor high on ${day.date} is ${stated(context, day.temperature_max_c, 'C')}, and even a closed house under full sun is not assumed to carry that up to the ${stated(context, ceiling, 'C')} this crop is held under`;
  }
  return null;
}

/**
 * Opening the greenhouse, which is the one weather-driven greenhouse family.
 *
 * A space rule and not a planting rule, because there is one set of vents. It
 * speaks for the crop that suffers first, since opening for that one opens for
 * everything else in the house.
 *
 * Read what it can and cannot say. It states the outdoor maximum and the crop's
 * own curated ceiling, both of which are known. It never states an interior
 * number, because nobody has one: the trigger asks whether a published lower
 * bound on the rise has already carried the outside past the crop's ceiling,
 * which is a question about outdoor air and a curated field. Plan section 6.5.
 */
function ruleGreenhouseVent(builder: Builder, items: readonly ResolvedPlanting[]): void {
  const { context } = builder;
  const profile = greenhouseProfileOf(context.space);
  if (profile === null || !ventingIsManual(profile)) return;
  // The garden's own day rather than the first row the forecast happens to
  // carry. The two part wherever today's row is absent and a later one is not,
  // which a forecast host answering for tomorrow but not for this morning is
  // enough to do: the window this rule pushes is today's, so reading tomorrow's
  // outdoor high would ask somebody to open the vents for a day that is not the
  // one they are standing in.
  const today = todaysForecast(context);
  if (today === undefined) return;

  const lowest = firstToSuffer(ventCeilings(items));
  if (lowest === null) return;
  pushOrHoldVent(builder, items, profile, { day: today, lowest });
}

/** What one ventilation decision is made against. */
interface VentDecision {
  readonly day: ForecastDay;
  readonly lowest: VentCeiling;
}

/** Emits the ventilation task, or records why the house stays shut. */
function pushOrHoldVent(
  builder: Builder,
  items: readonly ResolvedPlanting[],
  profile: GreenhouseProfile,
  decision: VentDecision,
): void {
  const { context } = builder;
  const { day, lowest } = decision;
  const ceiling = lowest.target.ventilation_trigger_temp_c;
  const speaker = items.find((entry) => entry.crop.slug === lowest.crop.slug) ?? items[0];
  if (speaker === undefined) return;

  const reason = ventHold(context, profile, day, ceiling);
  if (reason !== null) {
    hold(builder, 'greenhouse.vent', speaker, reason);
    return;
  }

  const bounds = windowFor('greenhouse.vent', passDay(context), 1);
  push(builder, {
    planting_id: speaker.planting.id,
    family: 'greenhouse.vent',
    rule_id: 'greenhouse.vent.excursion_likely',
    template_id: 'greenhouse.vent.excursion_likely',
    slot_values: {
      plant_name: lowest.crop.common_name.toLowerCase(),
      outdoor_max: day.temperature_max_c,
      crop_ceiling: ceiling,
    },
    weather_dependent: true,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [`greenhouse.targets.${lowest.target.stage_key}`],
      crop_version: lowest.crop.version,
      weather_rows: [weatherRowKey(context, day.date)],
      observations: [],
      precondition: `${day.date} stays bright and its outdoor high stays at or above ${stated(context, day.temperature_max_c, 'C')}`,
    },
  });
}

/**
 * Asking for the one number the app cannot obtain any other way.
 *
 * A space rule, because a house has one thermometer however many plants stand
 * under it. It is never raised where there is nothing to read: plan section 6.5
 * is explicit that a recurring task about equipment the gardener has not bought
 * is a nag, and the no-thermometer case is answered by running conservatively
 * and saying so in the condition task instead.
 *
 * It is also never raised for an empty house, because the reason to ask is the
 * plants and there is no honest way to say why otherwise.
 */
function ruleGreenhouseRead(builder: Builder, items: readonly ResolvedPlanting[]): void {
  const { context } = builder;
  const profile = greenhouseProfileOf(context.space);
  if (profile === null || !hasReadableThermometer(profile)) return;

  const speaker = items.find((entry) => entry.planting.status === 'active');
  if (speaker === undefined) return;

  const readings = context.space.greenhouse_readings;
  if (!readingIsDue(readings, context.at)) {
    const age = readingAgeHours(readings, context.at) ?? 0;
    hold(
      builder,
      'greenhouse.read',
      speaker,
      `the greenhouse was read ${String(Math.round(age))} hours ago, which is recent enough to still be worth something`,
    );
    return;
  }
  pushGreenhouseRead(builder, speaker);
}

/** Emits the reading request, which asks for a number and never for a judgement. */
function pushGreenhouseRead(builder: Builder, speaker: ResolvedPlanting): void {
  const { context } = builder;
  const bounds = windowFor('greenhouse.read', passDay(context), 1);
  push(builder, {
    planting_id: speaker.planting.id,
    family: 'greenhouse.read',
    rule_id: 'greenhouse.read.min_max',
    template_id: 'greenhouse.read.min_max',
    slot_values: { plant_name: speaker.crop.common_name.toLowerCase() },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [],
      crop_version: speaker.crop.version,
      weather_rows: [],
      observations: [],
      precondition:
        'the greenhouse still holds no reading fresher than the window one stays useful for',
    },
  });
}

/**
 * How many days the question that asks whether a crop is finished stays open
 * for.
 *
 * A week, which is the family's own floor in `WINDOW_BOUNDS_BY_FAMILY` and what
 * `voice-is-it-finished.html` draws: the specimen is raised on a Friday and its
 * status line reads *By Sunday*, so the card carries a real window rather than a
 * confirmation's absence of one. "A crop that is finished is finished this week,
 * and one nobody looks at goes on being watered."
 */
const FINISHED_QUESTION_DAYS = 7;

/** The three shapes of the question, by which halves of the evidence fired. */
const FINISHED_TEMPLATE = {
  both: 'end_of_life.is_it_finished',
  nothing_to_pick: 'end_of_life.is_it_finished.nothing_to_pick',
  picking_time_over: 'end_of_life.is_it_finished.picking_time_over',
} as const;

/**
 * Which of the three the card is written from.
 *
 * The card draws only the half it really saw, so the template is chosen by what
 * fired rather than by an optional clause inside one sentence: a slot a
 * candidate cannot fill is a slot `fill` throws on.
 */
function finishedTemplateFor(triggers: FinishedTriggers): string {
  if (triggers.pickingRanOutOn === null) return FINISHED_TEMPLATE.nothing_to_pick;
  if (triggers.emptyHanded === null) return FINISHED_TEMPLATE.picking_time_over;
  return FINISHED_TEMPLATE.both;
}

/** The slots that shape of the question needs, and no others. */
function finishedSlotValues(
  crop: CropRecord,
  triggers: FinishedTriggers,
): Record<string, SlotValue> {
  const slots: Record<string, SlotValue> = { plant_name: crop.common_name.toLowerCase() };
  if (triggers.emptyHanded !== null) slots['empty_handed_count'] = triggers.emptyHanded;
  if (triggers.pickingRanOutOn !== null) {
    slots['picking_ran_out_on'] = dayAndShortMonth(triggers.pickingRanOutOn);
  }
  return slots;
}

/**
 * The question that asks the gardener whether a crop is finished.
 *
 * The third of the four endings, and the only one the product cannot reach on
 * its own. `finished.ts` holds the judgement and the reasoning behind both
 * triggers, and `end.ts` holds the two endings nobody is ever asked about.
 *
 * It states nothing the record does not stand behind. Where the picking period
 * is the reason, the figure it was read off is cited, so the validator refuses
 * the candidate the day any record marks that field low; where the empty-handed
 * run is the reason, the count is the gardener's own answers and no crop field is
 * cited at all.
 */
function ruleAskIfFinished(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  const triggers = askIfFinished(crop, planting, context.today);
  if (triggers === null) return;
  const bounds = windowFor('end_of_life', passDay(context), FINISHED_QUESTION_DAYS);
  push(builder, {
    planting_id: planting.id,
    family: 'end_of_life',
    rule_id: 'end_of_life.is_it_finished',
    template_id: finishedTemplateFor(triggers),
    slot_values: finishedSlotValues(crop, triggers),
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: triggers.pickingRanOutOn === null ? [] : ['harvest.harvest_window_days'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the plant is still standing where there is something to pick',
    },
  });
}

/**
 * The rules that reason over a container rather than over one planting.
 *
 * The two weather interrupts, because the cover is one sheet over one bed. They
 * run **before** the per-planting rules, which is where they have always sat in
 * the order: a frost tonight outranks everything, and rule order is what breaks
 * a tie when the cap binds. `SPACE_RULES` at the foot of this file is the other
 * end of the same list and runs last, for the opposite reason.
 */
const CONTAINER_RULES: readonly ((builder: Builder, items: readonly ResolvedPlanting[]) => void)[] =
  [ruleFrostProtect, ruleHeatProtect];

/** Every rule, in the order they run. Order decides which candidate the cap drops last. */
const RULES: readonly ((builder: Builder, item: ResolvedPlanting) => void)[] = [
  ruleSowDirect,
  ruleSowIndoor,
  ruleTransplant,
  ruleGreenhouseCondition,
  // Above the watering and the picking it exists to end. It shares urgency 2
  // with watering, thinning and the rest of the recoverable work, and rule order
  // is what breaks a tie when the cap binds. It is the one rule in this list
  // whose answer takes work away rather than adding it, so a garden crowded
  // enough for the cap to bind is exactly the garden that needs it kept: a crop
  // nothing can end spends a slot of that same cap every morning for the rest of
  // the season, and then every morning of the next one. That is the shape
  // `OBSERVATION_URGENCY` was raised for, and it is answered here by order rather
  // than by urgency because `voice-is-it-finished.html` draws the card at
  // `status.rest`: nothing is at risk and nothing is late.
  ruleAskIfFinished,
  ruleWaterOutdoor,
  ruleWaterGreenhouse,
  ruleThin,
  // Above hardening off and planting out, which is the order the plant's own
  // route runs in: a seedling moves into a bigger pot, then meets the weather,
  // then goes into the ground. Rule order is what breaks a tie when the cap
  // binds, and all three sit at urgency 2.
  rulePotOn,
  ruleSupport,
  rulePinch,
  rulePollinate,
  ruleHarvest,
  // The last two, in this order, on purpose. The validator drops candidates by
  // ascending urgency when the cap binds, and rule order is what breaks a tie
  // between two candidates that share one. Both of these sit at urgency 2
  // because both are recoverable: a day of hardening off and a succession sowing
  // each cost a day when they are missed, and nothing else. So they lose every
  // tie against anything with a deadline, which is what keeps a fortnight of
  // small daily jobs from crowding a frost or a closing window off the day. A
  // hardening day beats a succession sowing because it is one link of a chain
  // that has a fixed end and the sowing is not.
  ruleHardenOff,
  ruleSowSuccession,
];

/**
 * The question the engine asks about a job it heard nothing about.
 *
 * A space rule rather than a planting rule, because its input is the space's own
 * unanswered jobs rather than the plantings that are growing: a gap in the record
 * can outlive the planting's current stage and does not depend on it at all.
 *
 * It emits no figure of any kind, which is why its justification cites no crop
 * field and no weather row. The question is not derived from the record or from
 * the forecast; it is derived from the absence of an answer. That absence is the
 * precondition, so revalidation re-tests exactly the right thing: an answer
 * arriving by any other door closes the gap and the question stops being worth
 * asking.
 */
function ruleConfirm(builder: Builder): void {
  const { context } = builder;
  for (const request of confirmationsDue(context)) {
    pushConfirmation(builder, request);
  }
}

/** Emits one confirmation, dated from the day it is raised. */
function pushConfirmation(builder: Builder, request: ConfirmationRequest): void {
  const { context } = builder;
  const { missed, job } = request;
  const planting = context.space.plantings.find((row) => row.id === missed.planting_id);
  const crop = planting === undefined ? undefined : context.crops.get(planting.crop_slug);
  if (planting === undefined || crop === undefined) return;

  const bounds = windowFor('observe.confirm', passDay(context), request.windowDays);

  push(builder, {
    planting_id: planting.id,
    subject_task_id: missed.id,
    family: 'observe.confirm',
    rule_id: 'observe.confirm.missed_job',
    template_id: 'observe.confirm.missed_job',
    slot_values: {
      job,
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      // The day the missed job's window closed, not today. The design system is
      // explicit that a confirmation "is filed against the thing it asks about",
      // and a card that dated itself would be asking about the wrong day.
      //
      // The last day the job could still be done on, which is `lastUsableDate`
      // and not the end instant itself: a window closing at midnight on Sunday
      // leaves the whole of Saturday and none of Sunday, so naming the end
      // instant would tell the gardener they had a day they never had.
      //
      // Said the way a gardener writes a date, because this one goes in the
      // middle of a sentence the gardener reads.
      closed_on: dayAndShortMonth(lastUsableDate(missed)),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [],
      // The missed job's own, because the answer is filed against that job and a
      // diary entry has to resolve to the record the job was written from.
      crop_version: missed.crop_version ?? 0,
      weather_rows: [],
      observations: [],
      precondition: `nothing has been said about the ${missed.template_id} job whose window closed on ${lastUsableDate(missed)}`,
    },
  });
}

/**
 * Asking a gardener what their plant looks like, which is what moves it on.
 *
 * A space rule rather than a planting rule, and for the same reason `acquire` is
 * one: the question it answers is about the whole bed. Every plant standing on a
 * stage its record gates on a look is a question that could be asked this
 * morning, and the day is a short stack of four cards worked one at a time, so
 * asking about all of them would spend a morning on questions rather than on
 * work. One plant a morning, longest wait first, and the rest are asked on the
 * mornings after. `observe.ts` decides all of it and says why.
 *
 * It cites no crop field, because the figure behind it is not stated to the
 * gardener at all: the record's own band decides when the question is worth
 * asking and never appears on the card. The prompt itself is a cited field on
 * the entry condition rather than a field group `fieldConfidence` can silence,
 * and the precondition is the plant standing where it stands, so revalidation
 * re-tests exactly the right thing: a plant that has already moved on has
 * nothing left to be asked.
 */
function ruleObserveStage(builder: Builder, items: readonly ResolvedPlanting[]): void {
  const pass = observationsDue(builder.context, items);
  for (const skipped of pass.held) {
    builder.held.push({
      family: 'observe.confirm',
      crop_slug: skipped.planting.crop_slug,
      planting_id: skipped.planting.id,
      reason: skipped.reason,
      // Nothing from this family is in the closed vocabulary. Half of what it
      // writes is the product's own pacing, "one question about a plant is
      // enough for one morning", and the other half is how far a plant still
      // has to grow, whose gardener-facing sentence belongs to the long-gap
      // rest card the design system draws and this repository has not built.
      note: null,
      // Nothing for a gardener either, for the same reason, and this family is
      // not weather dependent so no card of it is ever taken back this way.
      said: null,
      // The question is about a plant standing where it stands rather than about
      // a day of the forecast, so there is no day to name.
      about_day: null,
    });
  }
  const first = pass.due[0];
  if (first !== undefined) pushObservation(builder, first);
}

/** Emits one question about one plant, dated from the day it is raised. */
function pushObservation(builder: Builder, request: ObservationRequest): void {
  const { context } = builder;
  const { planting, crop } = request;
  const bounds = windowFor('observe.confirm', passDay(context), request.windowDays);

  push(
    builder,
    {
      planting_id: planting.id,
      family: 'observe.confirm',
      urgency: OBSERVATION_URGENCY,
      rule_id: request.templateId,
      template_id: request.templateId,
      slot_values: {
        plant_name: crop.common_name.toLowerCase(),
        container_label: containerLabel(context, planting.container_id),
        // The record's own question, carried whole. It is curated prose, so a
        // measurement inside it is written `{{2.5 cm}}` and `synthesise`
        // renders it in the gardener's own units on the way out.
        observation: request.prompt,
      },
      weather_dependent: false,
      window_start: bounds.start,
      window_end: bounds.end,
      justification: {
        crop_fields: [],
        crop_version: crop.version,
        weather_rows: [],
        observations: [],
        precondition: `the ${crop.slug} is still standing on ${request.standingOnStage}`,
      },
    },
    // A variant, because this family has two rules in it and both can speak for
    // one plant on one day: a question about a missed job and a question about
    // the plant itself would otherwise mint the same identifier and the day
    // would show one of them.
    '.stage',
  );
}

/**
 * The rules that reason over the space rather than over one planting.
 *
 * They run after the per-planting rules, so the cap sees the day's plant care
 * first. A task about a job four weeks out should never displace one about a
 * frost tonight, and running last is what makes that true without the rule
 * having to know about the cap.
 */
const SPACE_RULES: readonly ((builder: Builder, items: readonly ResolvedPlanting[]) => void)[] = [
  // Ventilation first of the four, because it is the only one of them with a
  // deadline: the house heats this morning whether or not anything else on the
  // list gets done. The reading request runs last of all, at urgency 1, because
  // it asks for information rather than for work.
  ruleGreenhouseVent,
  ruleAcquire,
  // After the acquisition and before the two questions. It shares urgency 2
  // with the confirmation below it, and rule order is what breaks a tie when
  // the cap binds: a plant waiting on a look is holding up every stage after it
  // and a missed job is already over, so the look is the one to keep.
  ruleObserveStage,
  ruleGreenhouseRead,
  // Dead last, after every rule that asks for work. A confirmation asks about a
  // job that is already over, so it is the one thing on the list that can wait a
  // day at no cost, and the cap should drop it before anything a plant is still
  // waiting on. It runs on the space and takes no plantings, which is why it is
  // wrapped rather than named.
  (builder) => {
    ruleConfirm(builder);
  },
];

/**
 * Produces the candidate tasks a garden space should be offered on a given day.
 *
 * Pure: every input arrives in the context and the same context always produces
 * the same candidates, which is what makes a whole season replayable and what
 * makes the volume cap testable. It emits no language at all. A candidate is a
 * template identifier plus slot values plus a justification.
 *
 * @param context - Assembled garden state, crop records, climate and forecast.
 * @returns Candidates in generation order, before validation, plus the reason
 *          for every rule that declined to produce one.
 */
export function generateCandidates(context: GenerationContext): GenerationResult {
  // A bed the gardener has rested produces no candidate at all, rather than
  // producing candidates that are then filtered somewhere downstream. That is
  // what keeps it out of the weekly count without the count having to know
  // anything about resting: `releasedThisWeek` counts what was released, and a
  // space that proposes nothing has nothing released. `garden-paused-space.html`
  // states both halves as one sentence, "a resting space generates nothing and
  // spends none of the week", and the captain settled it on 24 August 2026.
  //
  // Nothing is held either. A held reason is the day accounting for a job it
  // considered and declined, and a resting bed was never considered: the band on
  // the bed says why it is silent, and a list of reasons under it would be the
  // product arguing with the answer the gardener just gave.
  if (isResting(context.space)) return { candidates: [], held: [] };
  const builder: Builder = { context, candidates: [], held: [] };
  const items = resolvePlantings(context);
  for (const rule of CONTAINER_RULES) rule(builder, items);
  for (const item of items) {
    for (const rule of RULES) rule(builder, item);
  }
  for (const rule of SPACE_RULES) rule(builder, items);
  return { candidates: builder.candidates, held: builder.held };
}
