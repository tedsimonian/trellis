import { tokens } from '@trellis/design-tokens';

import type {
  FrostBand,
  FrostProbabilityResolution,
  TaskFamily,
  Urgency,
  WeeklyTimeBudget,
} from './generated/enums.js';

/*
 * Every tunable number in the engine lives here.
 *
 * The rule from the coding standards is that a non-obvious literal becomes a
 * named constant with a one-line comment saying what it tunes and where it came
 * from. In this product the rule earns its keep twice over: these are exactly
 * the numbers the season simulator exists to change, and they are the numbers
 * that decide how much the product asks of a person.
 *
 * Citations are to the build plan (`data/trellis-plan-r2/report.md`) and, where
 * the plan itself cites a measurement, to the measurement.
 */

// ---------------------------------------------------------------------------
// Forecast horizon
// ---------------------------------------------------------------------------

/**
 * How many days of forecast the engine is allowed to see.
 *
 * Open-Meteo returns 16 days. Ensemble spread measured across six sites doubles
 * by day 3, doubles again by day 7, and then sits flat at about 1.9 C from day
 * 8 onward. A flat spread curve means the forecast has converged on
 * climatology, so days 8 to 16 add horizon without adding information. Plan
 * section 5.4, from [data section 5.5.2].
 *
 * The truncation is hard and happens in the weather client, so no caller can
 * reason over a fact-shaped object that is not a fact.
 */
export const FORECAST_HORIZON_DAYS = 7;

/**
 * How many decimal places coordinates are rounded to before they become a
 * weather cache key. Two places is roughly 1 km, which costs nothing against a
 * 9 to 11 km reanalysis grid and makes distinct locations rather than distinct
 * users the billing unit. Plan section 3.2, from [data section 5.4].
 */
export const WEATHER_CELL_COORDINATE_PRECISION = 2;

// ---------------------------------------------------------------------------
// Frost
// ---------------------------------------------------------------------------

/** The air temperature at which frost is counted, in degrees Celsius. */
export const FROST_THRESHOLD_C = 0;

/**
 * Frost probability band thresholds, as the lowest probability that reaches
 * each band, per resolution.
 *
 * Both frost providers produce a probability and the band is derived from it in
 * exactly one place, which is what makes moving to the paid ensemble a
 * configuration change rather than a rewrite.
 *
 * `ensemble` reproduces the thresholds in plan section 5.6: 60 percent and
 * above acts now, 30 to 60 percent issues a task without interrupting, and 10
 * to 30 percent silently narrows a sowing window.
 *
 * `multi_model` is the free-tier fallback. Four national models quantise the
 * share below freezing to 0, 25, 50, 75 and 100 percent, so a `watch` band is
 * arithmetically unreachable and the product ships three bands rather than
 * four. That is the documented cost of the free tier, recorded in the weather
 * tier decision of 2026-08-07, and it is why the thresholds are a table indexed
 * by resolution rather than four literals in a comparison chain.
 */
export const FROST_BAND_THRESHOLDS: Readonly<
  Record<FrostProbabilityResolution, Readonly<Record<Exclude<FrostBand, 'none'>, number>>>
> = {
  ensemble: { watch: 0.1, elevated: 0.3, high: 0.6 },
  // 0.25 is one model of four. 0.75 is three of four. Nothing sits between 0
  // and 0.25, so `watch` can never be reached on this resolution.
  multi_model: { watch: 0.1, elevated: 0.25, high: 0.75 },
  // A reanalysis archive is one realisation of a day that has already
  // happened, so the probability is 0 or 1. Every threshold sits at 1, which
  // maps an observed frost straight to `high` and everything else to `none`.
  observed: { watch: 1, elevated: 1, high: 1 },
};

/**
 * How far ahead each frost band is looked for, in days.
 *
 * A high band only matters inside the act-now horizon; a watch band is a
 * week-scale signal that narrows a sowing window and never produces a task.
 * Plan section 5.6.
 */
export const FROST_BAND_LOOKAHEAD_DAYS: Readonly<Record<Exclude<FrostBand, 'none'>, number>> = {
  high: 2,
  elevated: 3,
  watch: FORECAST_HORIZON_DAYS,
};

/**
 * The furthest ahead a frost the product protects against is ever acted on, in
 * days.
 *
 * `PROTECTIVE_FROST_BANDS` in the task engine walks the forecast for the
 * elevated and high bands alone, so those two are what this reads; the watch
 * band narrows a sowing window and never produces a task. Derived from the
 * table above rather than restated, so widening a band's lookahead widens the
 * frost window bound with it.
 */
const FURTHEST_PROTECTIVE_FROST_DAYS = Math.max(
  FROST_BAND_LOOKAHEAD_DAYS.elevated,
  FROST_BAND_LOOKAHEAD_DAYS.high,
);

/**
 * How many whole days a frost window may hold beyond the lookahead itself.
 *
 * Two, and each of them is a day a real window covers. The window closes at the
 * end of the frosty day rather than at its start, which is one; and it is
 * measured in UTC while the nights are counted on the garden's own calendar,
 * which is the other, because a garden's own day and the UTC day the window is
 * measured in are at most a whole day apart.
 *
 * It is slack on the ceiling and never a length anything asks for. What a frost
 * card carries is the frosty day's own end, exactly; this is only what stops
 * `WINDOW_BOUNDS_BY_FAMILY` refusing the widest one of those the lookahead can
 * produce, which is a garden fourteen hours east of UTC warned three nights
 * out.
 */
const FROST_WINDOW_SLACK_DAYS = 2;

/**
 * The temperature offset applied to an unheated greenhouse's night minimum, in
 * degrees Celsius.
 *
 * Zero, deliberately. An unheated structure loses heat to a clear sky all night
 * and by dawn its air temperature is close to outside. An offset that is right
 * most nights and wrong on the calm clear night that actually produces the
 * frost is worse than no offset, because the night it is wrong is the only
 * night it mattered. Plan section 6.6.
 */
export const UNHEATED_GREENHOUSE_FROST_OFFSET_C = 0;

// ---------------------------------------------------------------------------
// Greenhouse
// ---------------------------------------------------------------------------

/*
 * What the outdoor forecast is competent to say about a closed structure.
 *
 * The ventilation rule has to decide, from outside numbers alone, whether the
 * inside is about to run past the band the crop record states. Nobody publishes
 * how hot a closed hobby greenhouse gets, and plan section 6.4 is explicit that
 * the product must never claim to know: it states the outdoor figure, states
 * the crop's own threshold, and says a closed house "can get much hotter",
 * which is a bound rather than a number.
 *
 * So the trigger is derived from the one published figure that bounds the
 * problem from below. John Bartok, writing for the extension Farm Energy
 * programme, gives the rise a greenhouse runs at *while it is being
 * ventilated*: "During periods of extreme heat the temperature inside the
 * greenhouse could exceed that outside by 10 to 20 degrees F. even with a
 * well-designed fan ventilation system."
 * https://farm-energy.extension.org/greenhouse-ventilation/
 *
 * A closed house is strictly hotter than a ventilated one under the same sun,
 * so both ends of that band are lower bounds on the rise this rule is trying to
 * get ahead of. Neither end is a claim about the interior; each is the smallest
 * rise the product is willing to assume before it speaks.
 */

/**
 * The rise assumed for a greenhouse whose thermometer can be read, in degrees
 * Celsius.
 *
 * The bottom of the published band, 10 degrees Fahrenheit. Where the gardener
 * has an instrument, the engine can be told what actually happened and correct
 * itself, so it takes the cautious end and speaks later.
 */
export const VENTED_GREENHOUSE_MINIMUM_RISE_C = 5.6;

/**
 * The rise assumed for a greenhouse with no thermometer, in degrees Celsius.
 *
 * The top of the same band, 20 degrees Fahrenheit. Plan section 6.5: with no
 * reading the engine "runs conservatively and says so", and ventilation advice
 * "is issued earlier than it would be with a reading". This is that sentence as
 * a number, and it is still read off the published band rather than chosen: the
 * thermometer field decides which end of one citation applies, and nothing here
 * invents a third figure.
 */
export const UNREAD_GREENHOUSE_MINIMUM_RISE_C = 11.1;

/**
 * The share of a day's daylight that must carry direct sun before the
 * ventilation rule will speak, 0 to 1.
 *
 * Half. The published rise above is quoted for "bright, sunny days" and
 * "periods of extreme heat", so the gate has to select days that are genuinely
 * bright: a warm overcast day does not drive an excursion and a rule without
 * this gate fires on every mild afternoon in June.
 *
 * No source states a fraction, so this is the plainest reading of "sunny" that
 * a measurement can carry: the sun was out for more of the daylight than it was
 * not. It is the one figure in the greenhouse rules that is a judgement rather
 * than a citation, and it is the figure `pnpm simulate:season` exists to tune,
 * because how often this fires across a spring is the only honest test of it.
 */
export const GREENHOUSE_SUNNY_DAY_FRACTION = 0.5;

// ---------------------------------------------------------------------------
// Heat
// ---------------------------------------------------------------------------

/**
 * How many days at or above a crop's heat onset make an event worth acting on.
 *
 * Two, and this is where the heat interrupt stops being a copy of the frost
 * one. Frost fires on a single night because a single night is what kills.
 * Heat is cumulative: one hot afternoon followed by a cool night is not the
 * same event as two days of it, and a rule that fired on the afternoon would
 * spend the interrupt channel on weather that does nothing.
 *
 * Two is derived rather than chosen. It is the shortest period any consulted
 * source names: University of Minnesota Extension, "How excessive heat affects
 * the vegetable garden", puts a round of tomato flowers dropping at 50-hour
 * periods of hot days and hot nights, and two consecutive forecast days plus
 * the night between them is the closest the daily series comes to that. The
 * University of Maryland reports the same failure over a week. So two is the
 * floor of the published range, and the floor is the right end for the same
 * reason the frost anchor takes the late percentile: warning early costs a
 * shade cloth and warning late costs the crop.
 */
export const HEAT_RUN_DAYS = 2;

/**
 * How far ahead the run may start before the task is held rather than offered.
 *
 * Three days, which is what the `elevated` frost band uses, and for the same
 * reason: past it the forecast is not worth putting shade up for, and a task
 * offered this far out can still fill its own window. It also has to be at
 * least one day, because shade that goes up on the first hot morning has
 * already missed the point.
 */
export const HEAT_RUN_LOOKAHEAD_DAYS = 3;

// ---------------------------------------------------------------------------
// Frost climatology derivation
// ---------------------------------------------------------------------------

/**
 * The temperature crossing that marks the last spring frost, in degrees Celsius.
 *
 * Zero. Re-measured 2026-08-09 against the published NOAA NCEI 1991-2020
 * freeze normals at five lowland US stations, a 0 C crossing in the ERA5-Land
 * archive lands -4 to +5 days from the published 32 F date, mean +0.6. That is
 * comfortably inside the seven day agreement tolerance and the crossing needs
 * no correction. See docs/climate-validation.md.
 *
 * The sign is not uniformly early, so nothing downstream may assume it is:
 * Minneapolis and Denver derive early, Boston and Portland derive late.
 */
export const SPRING_FROST_DERIVATION_THRESHOLD_C = 0;

/**
 * The temperature crossing that marks the first autumn frost, in degrees Celsius.
 *
 * A grid cell reports air temperature at two metres and a clear still night is
 * colder at ground level than at the thermometer, so a reading of 1.5 C at two
 * metres is a frost on the ground. In autumn the cost of missing one is a whole
 * crop rather than a delayed sowing.
 *
 * This is a definition of frost, not a correction of a reanalysis bias, and the
 * distinction was not clear before. Re-measured 2026-08-09 against the
 * published NOAA NCEI 1991-2020 normals, the raw 0 C crossing sits +1 to +6
 * days from the published 32 F date at five lowland stations, mean +2.2, so
 * there is no large late bias for a raised threshold to remove.
 *
 * What the threshold and the margin below produce together is the published
 * ground-frost date: NOAA's `ANN-TMIN-PRBFST-T36FP50`, the first autumn
 * occurrence at 2.2 C. The derived date sits within a week of it at every
 * lowland station tested, mean +0.6 days. That is the number to compare a new
 * value against.
 *
 * The cost in days is not constant, so changing this by a degree does not move
 * every location alike: it shifts the crossing 2 days at Denver and 12 at
 * Portland, because a fixed temperature offset buys more days where the autumn
 * cools slowly. See docs/climate-validation.md.
 */
export const AUTUMN_FROST_DERIVATION_THRESHOLD_C = 1.5;

/**
 * Extra days subtracted from the derived first-autumn-frost date.
 *
 * A further safety margin of about a week on top of the raised threshold, per
 * the recommendation in [data section 4.2]. Applied because the cost of being
 * late is a lost crop and the cost of being early is a week.
 *
 * The two together land the derived date on NOAA's published ground-frost
 * normal and on the safe side of its air-freeze normal, at every lowland
 * station tested. Read the note on the threshold above before changing either.
 */
export const AUTUMN_FROST_SAFETY_MARGIN_DAYS = 7;

/**
 * The climatological window used to derive frost bands and hardiness, in years.
 *
 * Thirty years is the standard climate-normal period and is what NOAA and ECCC
 * publish against, so a derived value can be compared with an official one.
 */
export const CLIMATE_NORMAL_PERIOD_YEARS = 30;

/**
 * Which soil depth the germination gate reads, in centimetres.
 *
 * Seeds in this crop set are sown between 5 and 25 mm deep. Open-Meteo's
 * shallowest published soil layer is 6 cm, which is the closest available
 * measurement to seed depth and is the standard depth extension services quote
 * soil-temperature sowing guidance at.
 */
export const SOIL_TEMPERATURE_DEPTH_CM = 6;

/**
 * The soil temperature a warm-soil crop waits for, in Celsius.
 *
 * Ten degrees at the reference depth above, which is the figure extension
 * services publish germination guidance against and the gate
 * `soil_temp_10c_day_of_year` on a climate cell is named after. It is here
 * rather than beside the derivation because the phone states the same figure
 * back to the gardener, and two copies of a threshold drift.
 */
export const SOIL_TEMPERATURE_GATE_C = 10;

// ---------------------------------------------------------------------------
// Hardening off
// ---------------------------------------------------------------------------

/*
 * The shape of the hardening-off schedule, as five figures read off published
 * extension guidance.
 *
 * A plant raised under glass, or bought off a garden-centre bench, has soft
 * tissue and no wind conditioning. Set straight outside it scorches, wind-burns
 * or checks so badly it never recovers, and the gardener reads that as a frost
 * and plants later next year instead of hardening off. Illinois Extension
 * describes unhardened leaves going thin and papery; Michigan State says an
 * indoor-grown plant thrust into full sun "may wilt or have tissue browning on
 * the leaves".
 *
 * *How long* the process runs is a curated crop field,
 * `sowing.hardening_off_days`, with its own three citations. What is here is
 * *the shape*: where the exposure starts, how fast it lengthens, where it stops,
 * and how the run ends. Two sources publish the whole arc and they agree on
 * every joint of it, which is why the schedule below is derived rather than
 * chosen. Read on a 14 day record, they produce the same fortnight.
 *
 * Sources, read 2026-08-09:
 *
 * - Michigan State University Extension, "Hardening off vegetable transplants
 *   is easy". https://www.canr.msu.edu/news/hardening-off-vegetable-transplants-is-easy
 * - University of Illinois Extension, Good Growing, "Starting a Garden:
 *   Hardening Off Indoor Seedlings".
 *   https://extension.illinois.edu/blogs/good-growing/2020-04-06-starting-garden-hardening-indoor-seedlings
 * - NC State Extension Gardener Handbook, chapter 13, which is the source the
 *   crop records already cite for the length.
 *   https://content.ces.ncsu.edu/extension-gardener-handbook/13-propagation
 * - Iowa State University Extension, "Selecting, Hardening, and Planting Bedding
 *   Plants". https://yardandgarden.extension.iastate.edu/how-to/selecting-hardening-and-planting-bedding-plants
 */

/**
 * How long the plants stay outside on the first day, in hours.
 *
 * Michigan State: "Start by placing your transplants outdoors for an hour in
 * this protected spot before returning them indoors."
 */
export const HARDENING_FIRST_DAY_HOURS = 1;

/**
 * The rates the sources publish for lengthening that first hour, in whole hours
 * per day, shortest first.
 *
 * Michigan State: "Each day, increase the amount of light and the total time
 * spent outside by 1-2 hours." An array rather than one number because the rate
 * is not free: it is whichever published rate gets the plants from the first
 * hour to a full day inside the days the crop record allows, and where neither
 * does, the record is stating a period no published rate can fill and the
 * product says so rather than inventing a steeper ramp.
 */
export const HARDENING_STEP_HOURS: readonly number[] = [1, 2];

/**
 * A full day outside, in hours: the band the ramp climbs into and stops at.
 *
 * Illinois: "After working the plants up to being outside for 10-12 hours a day
 * for a few days, leave the plants outside for 24 hours for a couple days."
 *
 * Both ends of the band do a job. The bottom is where the plants come out of
 * shelter, because Michigan State's shaded spot exists for the short early
 * sessions and its instruction is to "gradually increase the light until the
 * plants spend the entire day in the sun". The top is where the ramp stops
 * climbing.
 *
 * On a 14 day record at one hour a day the two sources land on each other
 * exactly: day one is Michigan State's single hour, days two and three are
 * Illinois's "2-3 hours", days 10 to 12 are Illinois's "10-12 hours a day for a
 * few days", and days 13 and 14 are its couple of nights out.
 */
export const HARDENING_FULL_DAY_HOURS = { min: 10, max: 12 } as const;

/**
 * How many days at the end of the run the plants stay out overnight.
 *
 * Illinois's "a couple days", which is the only figure either source puts on it;
 * Michigan State says "several days and nights" and gives no count.
 */
export const HARDENING_OVERNIGHT_DAYS = 2;

/**
 * The temperature below which a soft plant does not go outside at all, in
 * degrees Celsius.
 *
 * NC State chapter 13 and the University of Maryland both publish the same
 * sentence: "Do not put tender seedlings outdoors on windy days or when
 * temperatures are below 45°F." 45 F is 7.2 C. Wind is the other half of that
 * instruction and there is nothing to enforce it with: the forecast this product
 * reads carries no wind speed, so the day it does, this gate gains a second half.
 */
export const HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C = 7.2;

// ---------------------------------------------------------------------------
// Windows
// ---------------------------------------------------------------------------

/**
 * Hours in one day, so window tables can be written in the unit each family is
 * stated in, and so a reader of those tables can state its own answer in days.
 */
export const HOURS_PER_DAY = 24;

/**
 * How far ahead a sowing window may open before a task is offered for it.
 *
 * Without this the engine would offer a May sowing task in February, which is
 * technically inside the window and useless. Two weeks is the longest window
 * any sowing family permits below, so a task offered this far out can still
 * fill its own window.
 *
 * It is also the horizon the acquisition family is dated against: from the day
 * a sowing task is offered the gardener may act on it, so anything that sowing
 * consumes has to be in hand by then.
 */
export const SOWING_LOOKAHEAD_DAYS = 14;

/**
 * How long before a window closes a task starts reading as `approaching`.
 *
 * Twenty-four hours. This is the threshold at which a task becomes worth
 * putting in a digest, and it is the same number the derived window state uses
 * in SQL, so the two cannot drift. Plan section 4.8.
 */
export const APPROACHING_WINDOW_HOURS = 24;

/** The permitted window length for one task family, in hours. */
export interface WindowBounds {
  readonly minHours: number;
  readonly maxHours: number;
}

/**
 * Permitted window length per task family, in hours.
 *
 * Two rules produce this table, and they are the reason immutability and
 * weather-awareness do not fight each other. Window length comes from
 * climatology; window validity comes from the seven-day forecast. So a
 * weather-dependent task gets a window short enough that it expires naturally
 * before the forecast can make it wrong, and a weather-independent task gets
 * the fortnight the vision asks for. Plan section 5.4.
 *
 * The validator rejects any candidate whose window falls outside its family's
 * bounds, which is what makes this a guarantee rather than a convention.
 */
export const WINDOW_BOUNDS_BY_FAMILY: Readonly<Record<TaskFamily, WindowBounds>> = {
  // The frost event itself. The window ends with the night the frost falls on,
  // which is what `timeline-window-bar.html` draws for a weather job: the event
  // is the window's own final day and the closing hatch sits on it.
  //
  // Measured from the pass instead, the window was eighteen hours whatever
  // night the frost was on, so the hatch was drawn on today for a frost three
  // nights out and the card told the gardener to cover the plants tonight.
  //
  // The ceiling is the furthest ahead a protective band is ever acted on, plus
  // the slack above, so a window can reach the far side of the elevated band's
  // third night and no further. It is a bound the generator is held to rather
  // than a length it asks for: `frostWindow` names the frosty day's own end and
  // never trims it to fit. The floor is unchanged and still says what it said:
  // long enough to act this evening.
  'frost.protect': {
    minHours: 6,
    maxHours: (FURTHEST_PROTECTIVE_FROST_DAYS + FROST_WINDOW_SLACK_DAYS) * HOURS_PER_DAY,
  },
  // The heat spell, which is the longest window any weather-dependent family
  // gets, and for the reason the trigger is a run rather than a night: the job
  // is one sheet of shade cloth over a bed, put up before the run starts and
  // left up until the heat breaks. So the window is the spell rather than the
  // moment, and one card stands for the whole of it.
  //
  // The ceiling is the forecast horizon, which is the same guarantee the old
  // three-day ceiling gave in different words: the window cannot outlive the
  // forecast behind it, because the forecast is the furthest the spell can be
  // seen. A window of one day per hot morning is what raised eighteen of the
  // twenty-three cards one radish batch was ever handed, measured on the 2027
  // Minneapolis season on 21 August 2026.
  'heat.protect': { minHours: 12, maxHours: FORECAST_HORIZON_DAYS * HOURS_PER_DAY },
  // Crop water need at stage, and days since the last watering.
  'water.outdoor': { minHours: 24, maxHours: 36 },
  // Rain never lands on the plants, so only interior temperature shortens it.
  'water.greenhouse': { minHours: 24, maxHours: 24 },
  // Room conditions change slowly and there is no weather to invalidate it.
  'water.indoor': { minHours: 48, maxHours: 48 },
  // One day, because one card is one day of the hardening-off run rather than
  // the run itself. The whole fortnight used to be a single task with a window
  // as long as the process, which meant a card that could be marked done on day
  // one and a product that then believed a soft plant was ready. A day-shaped
  // window is what makes a missed day visible: the window closes, the day was
  // not done, and the chain counts from what was confirmed rather than from the
  // plan. Crop `hardening_off_days` decides how many of these there are, not how
  // long one of them lasts.
  harden_off: { minHours: HOURS_PER_DAY, maxHours: HOURS_PER_DAY },
  // Soil-temperature climatology plus the last-frost band.
  transplant: { minHours: 5 * HOURS_PER_DAY, maxHours: 10 * HOURS_PER_DAY },
  // Joining a scion to a rootstock. The same window planting out gets, because
  // it is the same kind of job: a move with a few days of leeway either side and
  // nothing that makes one morning better than the next.
  graft: { minHours: 5 * HOURS_PER_DAY, maxHours: 10 * HOURS_PER_DAY },
  // The vision's own example: sow these seeds any time in the next two weeks.
  // Three weeks is the ceiling because the frost band itself is that wide.
  'sow.direct': { minHours: 7 * HOURS_PER_DAY, maxHours: 21 * HOURS_PER_DAY },
  // Weeks before last frost, from the crop record. Nothing weather-related invalidates it.
  'sow.indoor': { minHours: 10 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  // The crop's own succession interval, which is what the generator requests.
  // The ceiling is deliberately below `sow.direct`'s three weeks: a succession
  // window longer than the gap it repeats on would still be open when the next
  // sowing falls due, and duplicate suppression would then swallow that sowing
  // and stall the chain. The floor is short because the shortest interval any
  // consulted source publishes is Maryland's five days for radish.
  'sow.succession': { minHours: 3 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  // Getting hold of something. The ceiling is the same fortnight every other
  // planned, weather-proof job gets, and it is what sets the lead time: the
  // window closes on the day the item has to be in hand, so it opens a
  // fortnight before that. The floor is three days rather than a week, because
  // a need discovered late still deserves the task it can still be acted on.
  acquire: { minHours: 3 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  // Stage-model jobs. A fortnight is comfortable and nothing makes them urgent.
  thin: { minHours: 7 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  pot_on: { minHours: 7 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  support: { minHours: 7 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  'prune.pinch': { minHours: 7 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  // What has to reach the flowers. Nothing about it changes inside a fortnight
  // and there is nothing to do about it on a given day, so it gets the same
  // patient window every other stage-model job gets.
  pollinate: { minHours: 7 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  // Daylength arithmetic from latitude, date and aspect. Changes slowly.
  'light.adjust': { minHours: 3 * HOURS_PER_DAY, maxHours: 7 * HOURS_PER_DAY },
  // Stage duration, or a fortnight, whichever is shorter. A stage change
  // supersedes it, so the ceiling only bounds a long stage.
  'greenhouse.condition': { minHours: HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
  // The daylight period of the excursion.
  'greenhouse.vent': { minHours: 6, maxHours: 12 },
  // How stale a reading may be before it stops being useful.
  'greenhouse.read': { minHours: 48, maxHours: 48 },
  // Bounded by the crop's own `harvest_window_days`, which is why the ceiling
  // here is generous: the record supplies the real number.
  harvest: { minHours: 3 * HOURS_PER_DAY, maxHours: 28 * HOURS_PER_DAY },
  // The grace period the ignored-task path allows before it assumes anything.
  'observe.confirm': { minHours: HOURS_PER_DAY, maxHours: 7 * HOURS_PER_DAY },
  end_of_life: { minHours: 7 * HOURS_PER_DAY, maxHours: 14 * HOURS_PER_DAY },
};

/**
 * The floor a window that has been cut short by its own calendar band is held
 * to instead, in hours.
 *
 * Five families take their window from a band something outside them closes:
 * the two sowing windows, the succession chain, the day a bought thing has to
 * be in hand by, and the frost warning, whose band is the frosty day itself. A
 * job offered near the close of one of those bands used to be given the
 * family's own floor regardless, so the product could put a due date on a
 * sowing after the day it had itself decided was too late, and could leave a
 * frost card standing on a day after the night it names. The window is now
 * clamped to the band, and this is what the floor becomes when the two
 * disagree.
 *
 * Zero, meaning the clamp wins outright: the job is offered with whatever is
 * left of the band rather than withheld. Withholding was the other honest
 * option and it costs far more than it looks. `sow.direct` has a seven-day
 * floor, so withholding would take the last week of every outdoor sowing band
 * away from every crop, `sow.indoor` the last ten days, `sow.succession` the
 * last three and `acquire` the last three. A gardener with two days left to sow
 * radish would rather be told that than be told nothing, and a season that
 * silently stops offering a sowing a week before the season says it may still
 * be sown is the product hiding a job that could still be done.
 *
 * The counter-argument, that a one-day window reads as pressure rather than
 * help, is answered by where the date comes from rather than by hiding the job.
 * The window ends when the crop record's own band ends, and the task already
 * states that band as its precondition, so a short window reads as the season
 * closing rather than as the product hurrying anybody.
 *
 * Zero rather than absent, because the number is the decision. Raising it is a
 * decision to let crops lose sowings they could still make, and it should have
 * to look like one.
 */
export const MIN_BAND_CLAMPED_WINDOW_HOURS = 0;

// ---------------------------------------------------------------------------
// Volume
// ---------------------------------------------------------------------------

/**
 * The caps that make "the number of tasks being assigned is reasonable" a
 * guarantee rather than a model judgement.
 *
 * This is the vision's own requirement and the one genuinely unclaimed
 * position in the category, so it is enforced by the blocking validator rather
 * than left to the review pass. Plan sections 5.3 and 2.4.
 *
 * The captain's post-release-cancellation decision sets the shape of these
 * numbers: the cap must be conservative enough that cancelling an already
 * assigned task stays rare, because every cancellation spends user trust.
 */
export const TASK_VOLUME_CAPS = {
  /** New tasks released into one space on one day. */
  maxReleasedPerSpacePerDay: 3,
  /** Tasks left open in one space at once, across all days. */
  maxOpenPerSpace: 8,
  /** Candidates promoted out of a single generation pass. */
  maxCandidatesPerPass: 4,
} as const;

/**
 * What the volume cap costs the garden when it withholds a job of this family.
 *
 * The cap is one number for every kind of work, and until 20 August 2026 that
 * number decided which plants a gardener kept. Measured on nine crops in one
 * outdoor bed with every card answered: one fourteen-day hardening run took
 * eighty-six days, and under glass three of the nine stood at `planned` after
 * two hundred and forty-five days because only three indoor sowing cards were
 * ever released for the seven crops that needed one. Each of those three grows
 * and crops perfectly when it is the only plant in the bed, so it was contention
 * and not the crops.
 *
 * So every family answers one question here, and `validateCandidates` reads the
 * answer rather than carrying a list of exceptions: **what does the garden lose
 * when this job is withheld for volume?**
 *
 * Keyed on the family, so a value added to `data/enums/task_family.yaml` fails
 * to typecheck until somebody has said what withholding it costs. That is the
 * same shape `FAMILIES_FUNDED_BY_SUPPLY` uses in the task engine and for the
 * same reason: a table a new family must answer cannot be a table a new family
 * forgets to join.
 *
 * It is not the urgency ladder and does not replace it.
 * `BASE_URGENCY_BY_FAMILY` decides which job a gardener is handed first; this
 * decides which jobs may be dropped at all. A hardening-off day is low urgency
 * and unwithholdable at the same time, and both are true for the same reason: it
 * is a small job that has to happen today.
 */
export type WithholdingCost =
  /**
   * A day, and the cap may take it.
   *
   * The job comes back tomorrow, it is the same job, and what the plant has lost
   * is a day of watering or a day of standing untied. That is the cost the
   * weekly time budget was designed to trade against.
   */
  | 'a_day'
  /**
   * The plant, and the cap may not take it.
   *
   * Either the job is the one gate a plant's whole season stands behind, or the
   * day it withholds is a day that is never given back. The promise onboarding
   * step 6 makes is about how much the product asks of a gardener, not about how
   * many plants they are allowed to keep.
   */
  | 'the_plant'
  /**
   * The plant, and the cap takes it anyway, because exempting it costs the rest
   * of the garden a week.
   *
   * The honest answer for the two weather interrupts, and the reason for it has
   * changed twice. It was written on 20 August 2026 about a family that raised
   * one card per plant for a single act: a frost night in a nine-plant polytunnel
   * is one job, and the engine raised nine cards for it. Exempting that was
   * measured the same day: frost cards went from 58 to 281 over one season, the
   * questions that move a plant along its spine fell from 11 to 1, and a garden
   * that had picked from six of nine plants picked from none and lost two.
   *
   * **That was a grouping defect and not a cap decision**, and the note said so:
   * a job about a structure belongs above the plant rather than to each plant
   * under it, and on the day one frost night was one card this would become
   * `the_plant` and nothing else would change.
   *
   * Half of that arrived on 21 August 2026. `JOB_SUBJECT_BY_FAMILY` below made
   * both weather interrupts one card per crop per container, so nine sowings of
   * one crop in one bed became one job. The note written that day said nine
   * *crops* sharing one structure were still nine, "because the card states the
   * crop's own onset, what the weather does to it and what to do about it, and
   * no curated record stands behind a single sentence covering all nine".
   *
   * **That was true of heat and it was never true of frost**, and the rest of
   * 21 August 2026 is the answer to it. A heat card states the crop's own onset
   * temperature, the disorder that crop gets and the relief steps for it, so it
   * cannot speak for a second crop. A frost card states the crop's name, the
   * container's label, the night's frost probability and the night's low, and
   * the last three are the same figures for everything under the sheet. Nothing
   * curated about frost reaches its prose at all: the record is the trigger, not
   * the sentence. So `frost.protect` moved to `the_container` and the card is
   * now written in the words of the least frost-tolerant plant in the container
   * that needs covering that night. No sentence is merged; one existing curated
   * card is chosen over the others, and it is the plant that would be lost
   * first. `the_container` in `JobSubject` carries the argument in full,
   * including why the container and not the structure over it.
   *
   * **So one frost night really is one card now, and this value still stays.**
   * The old note promised the flip would follow the grouping and change nothing
   * else. It was re-measured on the new grouping rather than carried over on the
   * older figure, over a whole 2027 Minneapolis season with a diligent gardener
   * at thirty minutes a week, and it changes plenty. Every figure in the four
   * bullets is that day's reading, 21 August 2026:
   *
   * - `minneapolis-greenhouse`: frost 19 to 41, watering 8 to 0, venting 26 to
   *   20, condition 37 to 25.
   * - `minneapolis-nine-crop-greenhouse`: frost 11 to 43, watering 30 to 14.
   * - `minneapolis-direct-sown`: frost 15 to 44, picking 130 to 113.
   * - Uncapped: nothing moves anywhere, on any fixture.
   *
   * **Two of those baseline figures have moved since, so the bullets they sit in
   * are no longer one reading and must not be quoted as a pair.** The capped
   * half of each was re-taken on 29 August 2026 over the same recording and
   * profile; the exempt half beside it is still the measurement of 21 August
   * 2026, eight days behind it, because the exempt arm cannot be taken without
   * flipping this table again. What the re-take found:
   * `minneapolis-greenhouse` reads 18 frost cards rather than 19, which is the
   * slot the `pot_on` family spent on the day it arrived, and
   * `minneapolis-nine-crop-greenhouse` reads 16 waterings rather than 30, which
   * is `c86f16a` giving the kale its insisted sowing so that its harvests
   * displace twelve waterings, and then the same `pot_on` arrival taking two
   * more.
   *
   * **The captain declined the re-stake on 29 August 2026**, so the two halves
   * stay eight days apart and the decision stands as taken. It stands because
   * the argument below turns on a direction rather than on a number: uncapped
   * moving nothing is the point, and a season of covering with no watering in it
   * is not a season whether the capped season handed over 19 frost cards or 18.
   * Nothing since has moved that direction the other way. The frost gap on
   * `minneapolis-greenhouse` is wider at 18 than it was at 19, and
   * `heat.protect` supersession has raised heat releases substantially on two
   * fixtures since, so exempting the two interrupts would displace more work now
   * than it did in August rather than less. Re-open it only if the reasoning
   * ever comes to rest on a figure, and re-stake the pair before relying on it
   * if it does.
   *
   * Uncapped moving nothing is the point: the whole of the effect is the cap
   * handing a week to one family, and a season of covering with no watering in
   * it is not a season. So the name is not a condition waiting to arrive. The
   * condition arrived, the flip was measured, and it was declined: what is left
   * is an ordinary judgement about a week of a gardener's time, which is a
   * smaller reason than the old one and a better one. Do not re-open it on the
   * grouping alone; the grouping is already in these figures.
   *
   * `heat.protect` holds this value for the older reason too: it is still one
   * card per crop per container, and `the_crop_in_the_container` says why it has
   * to be.
   */
  | 'the_plant_but_the_week_costs_more';

export const WITHHOLDING_COST_BY_FAMILY: Readonly<Record<TaskFamily, WithholdingCost>> = {
  // A seed that goes in three weeks late is a crop that does not finish, and
  // past the sowing window it is no crop at all. Nothing downstream of it can
  // fire either: most of the engine's rules generate from a planting that is
  // growing, so a withheld sowing withholds the whole season with it.
  'sow.indoor': 'the_plant',
  'sow.direct': 'the_plant',
  // The run is a chain of confirmed days, so a day withheld is a day added to
  // the run and a day the plants go out later. It is never made up, and a run
  // the cap keeps starving does not finish: eighty-six days for a fortnight,
  // measured. `BASE_URGENCY_BY_FAMILY` says a missed day costs a day, and that
  // is true of a day the gardener declined, which is one day and their own
  // choice. This is the other case.
  harden_off: 'the_plant',
  // One forecast night is what kills a tender plant and there is no second
  // chance the next morning, so the cost really is the plant. It is one card a
  // night for the whole container now rather than one per plant, and the cap
  // still takes it: the third answer above holds the measurement that settled
  // that, taken on the new grouping rather than before it.
  'frost.protect': 'the_plant_but_the_week_costs_more',
  // The other end of the same temperature range. Shading a run of hot days is
  // one act over a whole bed too, but the card states that crop's own figures,
  // so it groups one grain finer and keeps this value for the older reason.
  'heat.protect': 'the_plant_but_the_week_costs_more',
  // Everything below comes back tomorrow as the same job.
  //
  // A watering missed is a dry day; the cadence is a rate and the next card
  // carries the same figure. This is the family the caps were designed around
  // and it is deliberately still capped.
  'water.outdoor': 'a_day',
  'water.indoor': 'a_day',
  'water.greenhouse': 'a_day',
  // Thinning, staking, pinching and pollinating all have windows measured in
  // weeks, so a day off the front of one costs a day of it.
  thin: 'a_day',
  support: 'a_day',
  'prune.pinch': 'a_day',
  pollinate: 'a_day',
  'light.adjust': 'a_day',
  // Planting out and potting on are both a move the plant is ready for rather
  // than a day it cannot miss. Planting out runs from the frost-anchored date to
  // the end of the season, the card comes back tomorrow carrying the same job,
  // and the frost anchor is what stops the move happening too early. Potting on
  // runs for as long as the stage that asks for it, and a plant left in a small
  // pot a week longer is a plant with a week less root. Both cost days.
  transplant: 'a_day',
  pot_on: 'a_day',
  graft: 'a_day',
  // A picking put off is a picking. Some crops go over, which is a day of
  // quality rather than a plant.
  harvest: 'a_day',
  // The design system settles this one in the urgency ladder's own words:
  // sowing the next batch three days late costs three days and nothing else.
  // It is also the job the cap is meant to drop first.
  'sow.succession': 'a_day',
  // An acquisition is dated backwards from the job it funds and opens one whole
  // acquisition window before it, so a day off the front of that lead time is a
  // day. It reaches the unwithholdable jobs the other way, through funding: see
  // `unwithholdableIn` in the task engine, where a funder inherits what it pays
  // for rather than claiming an answer of its own.
  acquire: 'a_day',
  // Statements and questions. Missing one leaves the record open, which is
  // exactly what the confirmation card already tells the gardener it costs.
  'greenhouse.condition': 'a_day',
  'greenhouse.vent': 'a_day',
  'greenhouse.read': 'a_day',
  'observe.confirm': 'a_day',
  // The plant is already finished. Clearing it a day later costs the bed a day.
  end_of_life: 'a_day',
};

/**
 * What one job of a family is about, which is what decides how many cards it
 * raises for one event.
 *
 * The third thing a family says about itself, beside what withholding it costs
 * and how often it may be asked for. Those two are about one job over time; this
 * is about one job across a garden, and it is the answer to the question
 * `WITHHOLDING_COST_BY_FAMILY` names below as a grouping defect: a bed under a
 * hot spell is one act, and the engine raised one card per plant standing in it.
 *
 * Keyed on the family so that adding a value to `data/enums/task_family.yaml`
 * fails to typecheck until somebody has said what a job of it is about. That is
 * the same argument the two tables around it make.
 */
export type JobSubject =
  /**
   * One plant, which is most work.
   *
   * A plant is thinned, staked, pinched and picked on its own account, and two
   * plants of one crop in one bed can each want a different one of those on the
   * same morning. Grouping any of them would be the product deciding for the
   * gardener that two jobs are one.
   *
   * Picking is the one that has to be argued rather than assumed, because a
   * harvest card names a container the way a watering card does. It is not the
   * same naming. `harvest.pick` says "the bush bean in the one raised bed is
   * ready", where the bed is an address for the plant; the watering card says
   * "about 1/2 in of water over the one raised bed", where the bed is what the
   * water goes on. And a harvest answer can end a plant: "that was the last of
   * it" is a claim about one sowing, and a card speaking for two would end a
   * sowing the gardener never mentioned. Nothing a cover or a watering job
   * writes has that shape.
   */
  | 'the_planting'
  /**
   * Every plant of one crop standing in one container.
   *
   * The two weather interrupts, because the cover is one sheet. Shade cloth over
   * a bed shades every radish in it whether the gardener sowed them in one
   * morning or in five, and fleece thrown over the same bed covers the lot.
   *
   * The three watering families for the same reason, from 21 August 2026. A
   * watering card states a depth of water and names the container it goes over:
   * "about 1/2 in of water over the one raised bed", and the instruction under
   * it is "give the bed about 1/2 in of water. That is 1/2 gal per sq ft of
   * bed." The figure is scoped to the container, so two cards for one bed are
   * not merely one card twice, they ask for twice the water the record says the
   * crop wants. Two sowings of radish in one raised bed were handed two cards
   * identical in headline and body on three mornings of a thirty-minute season
   * and seven of an hour-plus one, measured on the 2027 Minneapolis walk.
   *
   * The crop and not the container alone, and that is a fact about the curated
   * data rather than a compromise. The onset temperature, what the heat does and
   * what to do about it are all read off the crop's own record: radish bolts at
   * 26.7 C, a courgette sets no fruit at 32.2 C and a bush bean drops its
   * flowers at 35 C. One card for a bed holding all three would have to state
   * one onset, one consequence and one set of relief steps, and no curated
   * record stands behind any of the three it would have to pick. Watering is the
   * same shape one field along: the depth comes from the crop's own
   * `water_mm_per_week` at the stage it is standing on, and a bed of radish and
   * courgette has two answers to that and no third.
   *
   * Frost was one of these two until 21 August 2026, and the paragraph above is
   * exactly why it no longer is. See `the_container` below.
   */
  | 'the_crop_in_the_container'
  /**
   * Every plant standing in one container, whatever crop it is.
   *
   * The frost interrupt, and it is one grain coarser than the two above because
   * the sheet is coarser: fleece thrown over a bed lands on the radish and the
   * basil alike, and it does not ask what is under it before it keeps the frost
   * off. Both frost templates already say so in the words the gardener reads:
   * the outdoor card body is "Cover the {container_label}", and the greenhouse
   * instructions are "cover the plants in the {container_label} with fleece
   * before dusk". So the act the card asks for was always scoped to the
   * container while the card it was asked on was scoped to the crop.
   *
   * **The container and not the structure over it**, which is the choice this
   * value records. A greenhouse is not a cover: plan section 6.6 says a
   * greenhouse never suppresses a frost warning, and
   * `frost.protect.cover_greenhouse` tells the gardener outright that the glass
   * counts for very little on the night it matters and to fleece the container
   * or bring the plants in. So a polytunnel over three beds is three sheets and
   * three cards, and a cloche over one bed is one sheet and one card. The
   * boundary follows the fleece rather than the roof, which is also the only
   * boundary `container_label` can be filled from honestly: a card speaking for
   * three beds would have to name them in one slot, and no template does.
   *
   * **Why the argument against `the_crop_in_the_container` does not reach here.**
   * A heat card states the crop's own onset, what the heat does to that crop and
   * the relief steps for it, and a watering card states that crop's own depth of
   * water, so neither can speak for a second crop without a sentence no record
   * stands behind. A frost card states none of those. Its four slots are the
   * crop's name, the container's label, the night's frost probability and the
   * night's low, and the last three are the same figures for everything under
   * the sheet. The crop's record is the *trigger* rather than the sentence:
   * `frost_tolerance_at_stage` decides whether this plant has to be covered at
   * all, and nothing curated about frost reaches the card's prose.
   *
   * So the card is written in the words of the least frost-tolerant plant in the
   * container that needs covering that night, and it is that crop's own existing
   * card rather than a merged one. Nothing is averaged, blended or invented: one
   * curated record is chosen instead of all of them being sent, and it is the
   * plant that would be lost first.
   */
  | 'the_container';

export const JOB_SUBJECT_BY_FAMILY: Readonly<Record<TaskFamily, JobSubject>> = {
  // The two weather interrupts, and the two reasons the type above gives. They
  // are not the same reason and so they are not the same grain: the fleece lands
  // on everything in the bed and the card says nothing curated about the crop,
  // and the shade cloth lands on everything in the bed but the card states that
  // crop's own onset, consequence and relief steps.
  'frost.protect': 'the_container',
  'heat.protect': 'the_crop_in_the_container',
  // The three waterings, and the same reason: the card states a depth over a
  // container, so one act over the bed is what it asks for however many sowings
  // of that crop are standing in it. `water.indoor` has no rule and no template
  // yet and is answered here from the act rather than from a sentence: a tray on
  // a sill is watered the way a bed is, and the two families that do have
  // templates both write the figure as a depth over the container. The day the
  // indoor card is written, it is written to that.
  'water.outdoor': 'the_crop_in_the_container',
  'water.indoor': 'the_crop_in_the_container',
  'water.greenhouse': 'the_crop_in_the_container',
  // Everything else is about one plant. A sowing, a move, a thinning, a stake,
  // a pinch and a picking all happen to one planting and are asked for about it;
  // so does every question the product puts to the gardener, and an acquisition
  // names one plant and speaks for its own group through `plantingsCoveredBy`
  // rather than through this table.
  'sow.indoor': 'the_planting',
  'sow.direct': 'the_planting',
  'sow.succession': 'the_planting',
  harden_off: 'the_planting',
  transplant: 'the_planting',
  graft: 'the_planting',
  pot_on: 'the_planting',
  thin: 'the_planting',
  support: 'the_planting',
  'prune.pinch': 'the_planting',
  pollinate: 'the_planting',
  'light.adjust': 'the_planting',
  harvest: 'the_planting',
  acquire: 'the_planting',
  'greenhouse.condition': 'the_planting',
  'greenhouse.vent': 'the_planting',
  'greenhouse.read': 'the_planting',
  'observe.confirm': 'the_planting',
  end_of_life: 'the_planting',
};

/**
 * How often one job of a family may honestly be asked for about one plant.
 *
 * The second thing a family says about itself, beside what withholding it costs,
 * and the two are different questions: that one is about a job the gardener did
 * not get to, and this one is about a job they did.
 *
 * A rule stops firing only when answering it changes the garden in a way the
 * rule itself reads. Sowing writes a status, observing writes a stage, hardening
 * off counts a day, an acquisition writes a supply mark, and planting out moves
 * the plant along its spine, so all five settle on their own. Staking writes
 * nothing at all, so it never settled: a cherry tomato walked alone through one
 * season was told to put a stake in twenty-six times and answered Done
 * twenty-six times, measured 21 August 2026. Thinning has the same shape and was
 * measured at fourteen cards over three thinnings in a nine-crop bed.
 *
 * Keyed on the family so that adding a value to `data/enums/task_family.yaml`
 * fails to typecheck until somebody has said which of the three it is. That is
 * what makes the next one-time family correct by construction rather than by
 * somebody remembering to gate its rule.
 */
export type JobRepeat =
  /**
   * One physical act, and nothing else in the garden records that it happened.
   *
   * The stake is in, the row is thinned, the bed is cleared. So the day the
   * gardener says the work happened is written on the planting itself, in
   * `jobs_done`, and the validator refuses every later candidate of that family
   * for that plant. This is the only value the record is read for.
   */
  | 'once_per_planting'
  /**
   * One physical act, and the garden already carries a fact that says so.
   *
   * A sowing writes `plantings.status`, planting out and potting on move the
   * plant along its own spine, and an acquisition writes a supply mark. Each of
   * those rules reads its own fact and stops, so a second record of the same
   * thing would be a second answer to one question.
   *
   * The acquisition family is the clearest case for why this value exists rather
   * than being folded into the one above. One plant can want a seed and a fill
   * on the same morning, which is two jobs under one family, so the family is
   * the wrong grain to settle it at; `supply_marks` settles it at the right one,
   * a mark per kind of supply.
   *
   * Planting out is the case to watch. It is one act in the world and it is here
   * rather than above because the card is offered from the frost-anchored date,
   * which can fall before the plant's own stage gate has opened: an answer given
   * then settles nothing, and the card coming back is what eventually moves the
   * plant. Measured 21 August 2026 on a nine-crop polytunnel, where recording it
   * as done stranded a cabbage at `seedling` for the rest of the season and lost
   * its picking. The card being offered before the plant can use it is the defect
   * underneath that, and it is not this change.
   */
  | 'once_and_already_settled'
  /**
   * A job the plant asks for again as often as its rule fires, which is most of
   * them.
   *
   * A watering, a picking, a hot morning's venting and a frost night are each a
   * new job every time the condition comes back, and a run of hardening-off days
   * is a chain of them by design. Nothing here is settled by having been done.
   */
  | 'as_often_as_it_applies';

export const REPEAT_BY_FAMILY: Readonly<Record<TaskFamily, JobRepeat>> = {
  // The stake goes in once. This is the family the defect was found on.
  support: 'once_per_planting',
  // Surplus seedlings are pulled once and the bed is thinned. The card's own
  // success criterion is a bed with room on every side, which is a state rather
  // than a chore.
  thin: 'once_per_planting',
  // Asking whether the crop is finished. It genuinely can apply again: a
  // gardener who answers *There is more to come* is telling the product the
  // plant is still producing, and a bed that then stops producing a fortnight
  // later has to be asked again. What stops it repeating is the two triggers in
  // `askIfFinished`, which are a fresh run of empty-handed pickings and a
  // picking window nobody has answered about, rather than a fact about the
  // plant that a job being done once would settle.
  end_of_life: 'as_often_as_it_applies',
  // A seed goes in once, and a sown planting is no longer `planned`, which is
  // what the two sowing rules read.
  'sow.indoor': 'once_and_already_settled',
  'sow.direct': 'once_and_already_settled',
  // The move into a final position, which enters the stage the record gates on
  // it: twenty-one of the thirty-five records carry
  // `{ kind: task_completed, family: transplant }` on a stage, so answering the
  // card is what moves the plant past it and the rule stops firing.
  transplant: 'once_and_already_settled',
  // Grafting settles itself the same way planting out does, and by the same
  // reading: the answer moves the plant into the container the rootstock stands
  // in, and `MOVES_THE_PLANT_BY_FAMILY` is what makes that a fact a rule reads.
  graft: 'once_and_already_settled',
  // Potting on is one-time and settles nothing by itself, which is where it
  // parts from the two above it. It read `once_and_already_settled` until
  // 25 August 2026, under the same comment `transplant` carries, and the claim
  // was false: swept over the catalogue on that day, not one record gates any
  // stage on `{ kind: task_completed, family: pot_on }`, so answering the card
  // moved the plant nowhere and nothing anywhere read the answer. Aubergine's
  // `seedling` stage runs 21 to 35 days and its `germinated` stage another 14
  // to 21, and the card would have come back on every morning of both. So it
  // goes on the `planting_jobs_done` road the staking job already takes, which
  // needs no code of its own: `rejectForSettled` reads this table.
  pot_on: 'once_per_planting',
  // Getting hold of something, settled per kind of supply by `supply_marks`.
  acquire: 'once_and_already_settled',
  // Everything below is a new job every time its rule fires.
  //
  // The chain sows a fresh batch each time, anchored on the day the gardener
  // last sowed, so settling it once would end the chain at its first link.
  'sow.succession': 'as_often_as_it_applies',
  // A graduated fortnight, one card a day by design. `hardening_off_days_done`
  // is what counts it and what ends it.
  harden_off: 'as_often_as_it_applies',
  'water.outdoor': 'as_often_as_it_applies',
  'water.indoor': 'as_often_as_it_applies',
  'water.greenhouse': 'as_often_as_it_applies',
  // Weather comes back. One frost night settles nothing about the next one.
  'frost.protect': 'as_often_as_it_applies',
  'heat.protect': 'as_often_as_it_applies',
  // Side shoots keep coming and a pinched tip is replaced by the next one.
  'prune.pinch': 'as_often_as_it_applies',
  // Every flush of female flowers is its own job.
  pollinate: 'as_often_as_it_applies',
  'light.adjust': 'as_often_as_it_applies',
  // Statements and questions about a house, which are as good as the day they
  // are made. Venting is a daily job by design: fifty-six hot mornings in one
  // polytunnel is fifty-six openings and closings, not one act repeated.
  'greenhouse.condition': 'as_often_as_it_applies',
  'greenhouse.vent': 'as_often_as_it_applies',
  'greenhouse.read': 'as_often_as_it_applies',
  // Picking repeats wherever the crop's own harvest method repeats.
  harvest: 'as_often_as_it_applies',
  // One question per gap in the record, so a second gap is a second question.
  'observe.confirm': 'as_often_as_it_applies',
};

/**
 * Which families mean the plant got water, which is the one declaration of it.
 *
 * Three of them today, and the number is the reason this is a table over the
 * whole vocabulary rather than a list of three strings. `water.outdoor` waters a
 * bed the rain can also reach, `water.greenhouse` waters what is under glass
 * where rain never lands, and `water.indoor` waters a tray on a sill. Each one
 * exists because the thing that can satisfy it is different, and a fourth will
 * arrive for the same kind of reason.
 *
 * Two readers, and that is what this exists for. `plantingAfterWatering` in the
 * engine writes `last_watered_on`, which is what `waterOutdoorHold` and
 * `ruleWaterGreenhouse` read before they raise another card; and
 * `season/watered.ts` in the app reads it to decide which answered card is worth
 * walking the garden for. Until 21 August 2026 the server carried its own set of
 * three strings and the app carried nothing at all, so a fourth watering family
 * would have been added to the enumeration, given a rule and a template, and
 * silently left out of both.
 *
 * A total record and not a set, so it is the compile that refuses to forget one:
 * a value added to `data/enums/task_family.yaml` has to state whether it waters
 * a plant before `pnpm typecheck` passes. That is the same argument
 * `REPEAT_BY_FAMILY` above makes, and it is the only argument that holds: a set
 * of the three that do is a set nobody is forced to revisit.
 */
export const WATERS_THE_PLANT_BY_FAMILY: Readonly<Record<TaskFamily, boolean>> = {
  'water.outdoor': true,
  'water.indoor': true,
  'water.greenhouse': true,
  // Everything else. A few of them involve a watering can in practice, and none
  // of them is the job of watering: a gardener settling a transplant in has
  // watered it, and answering that card is a statement about the move rather
  // than about the plant's next drink. Reading it as one would let the plant go
  // a whole cadence dry on the strength of a splash.
  'sow.indoor': false,
  'sow.direct': false,
  'sow.succession': false,
  pot_on: false,
  harden_off: false,
  transplant: false,
  graft: false,
  'frost.protect': false,
  'heat.protect': false,
  thin: false,
  support: false,
  'prune.pinch': false,
  pollinate: false,
  'light.adjust': false,
  'greenhouse.condition': false,
  'greenhouse.vent': false,
  'greenhouse.read': false,
  harvest: false,
  acquire: false,
  'observe.confirm': false,
  end_of_life: false,
};

/**
 * Whether finishing a job of this family means the plant was watered.
 *
 * The reader beside the table, so nothing outside this file indexes it by hand.
 *
 * @param family - The family of the job that was answered.
 * @returns True where the answer is the plant getting water.
 */
export function watersThePlant(family: TaskFamily): boolean {
  return WATERS_THE_PLANT_BY_FAMILY[family];
}

/**
 * Whether finishing a job of this family means shade went up over the bed.
 *
 * One family, and the table is over the whole vocabulary for the reason
 * `WATERS_THE_PLANT_BY_FAMILY` above is: a value added to
 * `data/enums/task_family.yaml` has to say whether it puts shade up before
 * `pnpm typecheck` passes, and a set would let the next one be forgotten.
 *
 * Two readers, and that is what this exists for. `plantingAfterShading` in the
 * task engine writes `shade_up_until`, which `ruleHeatProtect` reads before it
 * raises another card, and `season/shaded.ts` in the app reads it to decide
 * which answered card put a cloth over a bed. It is the same shape
 * `WATERS_THE_PLANT_BY_FAMILY` above has and for the same reason.
 *
 * **`frost.protect` answers false, and that is the interesting row.** Both
 * families put a sheet over a bed, but fleece comes off at dawn so the plants
 * get light and goes back on at dusk, so a frost card is one card per night and
 * nothing stands between two of them. Shade cloth goes up before a hot run and
 * stays up until the heat breaks, which is why only this one settles anything.
 */
export const PUTS_SHADE_UP_BY_FAMILY: Readonly<Record<TaskFamily, boolean>> = {
  'heat.protect': true,
  // Everything else. The frost interrupt is the row the comment above is about;
  // the rest never ask anybody to shade anything.
  'frost.protect': false,
  'sow.indoor': false,
  'sow.direct': false,
  'sow.succession': false,
  harden_off: false,
  transplant: false,
  graft: false,
  pot_on: false,
  thin: false,
  support: false,
  'prune.pinch': false,
  pollinate: false,
  'light.adjust': false,
  'water.outdoor': false,
  'water.indoor': false,
  'water.greenhouse': false,
  'greenhouse.condition': false,
  'greenhouse.vent': false,
  'greenhouse.read': false,
  harvest: false,
  acquire: false,
  'observe.confirm': false,
  end_of_life: false,
};

/**
 * Whether finishing a job of this family means shade went up.
 *
 * The reader beside the table, so nothing outside this file indexes it by hand.
 *
 * @param family - The family of the job that was answered.
 * @returns True where the answer is a sheet of shade cloth going over the bed.
 */
export function putsShadeUp(family: TaskFamily): boolean {
  return PUTS_SHADE_UP_BY_FAMILY[family];
}

/**
 * Which families call for the plant to be moved into another container.
 *
 * The captain settled it on 24 August 2026: "for a garden a user can swap
 * containers if a task asks for it, such as transplanting or grafting". So the
 * card that calls for the move is what offers it, and this is the one
 * declaration of which cards those are.
 *
 * **Three of them, and each one moves the plant for a different reason.**
 * Planting out takes a plant raised under cover and puts it in the ground it
 * will grow in. Potting on takes a seedling that has outgrown what it is in and
 * puts it in something larger, still under cover. A graft joins a scion to a
 * rootstock, after which the one plant lives where the rootstock already is,
 * which is why the destination on that card is a container something is already
 * standing in rather than an empty one.
 *
 * **Everything else answers false, and the interesting rows are the two that
 * look like moves and are not.** `harden_off` carries a plant outside for a few
 * hours and carries it back in, so the plant sleeps where it slept; a run of
 * fourteen of those that each asked where the plant now lives would be the
 * product asking a question it already knows the answer to. `frost.protect` and
 * `heat.protect` say "cover, move or otherwise protect", and the move they mean
 * is a pot carried under a porch for one night rather than a plant given a new
 * home; the card's own answer is a sheet over the bed, and `PUTS_SHADE_UP_BY_FAMILY`
 * is where the fact it settles is declared.
 *
 * A total record and not a set, so it is the compile that refuses to forget one:
 * a value added to `data/enums/task_family.yaml` has to state whether it moves
 * the plant before `pnpm typecheck` passes. That is the same argument
 * `WATERS_THE_PLANT_BY_FAMILY` and `PUTS_SHADE_UP_BY_FAMILY` above make, and it
 * is the only one that holds: a set of the three that do is a set nobody is
 * forced to revisit.
 */
export const MOVES_THE_PLANT_BY_FAMILY: Readonly<Record<TaskFamily, boolean>> = {
  transplant: true,
  pot_on: true,
  graft: true,
  // Everything else. See the note above for the two that read like moves.
  harden_off: false,
  'frost.protect': false,
  'heat.protect': false,
  'sow.indoor': false,
  'sow.direct': false,
  'sow.succession': false,
  thin: false,
  support: false,
  'prune.pinch': false,
  pollinate: false,
  'light.adjust': false,
  'water.outdoor': false,
  'water.indoor': false,
  'water.greenhouse': false,
  'greenhouse.condition': false,
  'greenhouse.vent': false,
  'greenhouse.read': false,
  harvest: false,
  acquire: false,
  'observe.confirm': false,
  end_of_life: false,
};

/**
 * Whether a job of this family calls for the plant to be moved.
 *
 * The reader beside the table, so nothing outside this file indexes it by hand.
 *
 * @param family - The family of the job on the surface.
 * @returns True where the card offers the gardener somewhere to move the plant to.
 */
export function movesThePlant(family: TaskFamily): boolean {
  return MOVES_THE_PLANT_BY_FAMILY[family];
}

/**
 * How long "a week" is, for the budget below.
 *
 * A trailing seven days ending at the instant the pass runs, and not a calendar
 * week. A calendar week would need a week-start convention and a timezone to
 * anchor it in, and it would let a gardener spend a whole budget on Sunday
 * evening and a second one on Monday morning. A trailing window needs neither
 * and cannot do that.
 */
export const WEEKLY_RELEASE_WINDOW_DAYS = 7;

// ---------------------------------------------------------------------------
// The confirmation, which is what the engine does instead of assuming
// ---------------------------------------------------------------------------

/**
 * How long after a window closes the product waits before asking whether the
 * job was done, per family, or null where it never asks.
 *
 * Plan section 5.10 is the shape and gives both anchors: "after a grace period
 * sized to the family (24 hours for watering, 3 days for a sowing window)". The
 * grace exists because a window closing is not evidence of anything. Three days
 * late is normal gardening, and a product that asked the moment a deadline
 * passed would be a product that nags; one that never asked would be a product
 * that quietly records an assumption as a fact, which is what the vision says
 * must not happen.
 *
 * The two figures scale with how long the window itself was, which is why the
 * shorter of them belongs to the families whose windows are measured in hours
 * and the longer to the ones measured in weeks.
 *
 * Null means the family is never asked about, and there are exactly two.
 * `observe.confirm` is a question, and a question about a question is a loop.
 * `greenhouse.read` is also a question: its whole design is that an unanswered
 * one degrades the feature honestly, so asking whether it was answered adds
 * nothing that asking again would not.
 */
export const CONFIRMATION_GRACE_DAYS_BY_FAMILY: Readonly<Record<TaskFamily, number | null>> = {
  // The plan's own 24 hours, for every family whose window is measured in hours
  // and whose answer feeds an interval the engine has to keep counting.
  'water.outdoor': 1,
  'water.indoor': 1,
  'water.greenhouse': 1,
  'frost.protect': 1,
  'heat.protect': 1,
  'greenhouse.vent': 1,
  // One day, and it is the family where the answer matters most: the hardening
  // run counts from the days the gardener confirmed, so an unanswered day
  // stalls the chain rather than costing a task.
  harden_off: 1,
  // The plan's own 3 days, for every family whose window is measured in weeks.
  // A sowing window that closed three days ago is a genuine gap in the record;
  // one that closed this morning is a gardener who has not got to it yet.
  'sow.direct': 3,
  'sow.indoor': 3,
  'sow.succession': 3,
  transplant: 3,
  graft: 3,
  pot_on: 3,
  thin: 3,
  support: 3,
  'prune.pinch': 3,
  pollinate: 3,
  'light.adjust': 3,
  'greenhouse.condition': 3,
  harvest: 3,
  acquire: 3,
  end_of_life: 3,
  'observe.confirm': null,
  'greenhouse.read': null,
};

/**
 * How long the gardener has to answer a confirmation, in days.
 *
 * The plan's longer grace figure, because this window is the same kind of thing:
 * how long to wait before concluding that silence is the answer. The design
 * system's confirmation card states what missing it costs, which is nothing
 * except that "the record stays open", so a window shorter than the gap between
 * two visits to the garden would close on somebody who was simply not there.
 *
 * `WINDOW_BOUNDS_BY_FAMILY['observe.confirm']` clamps it, as it clamps every
 * other family's request.
 */
export const CONFIRMATION_WINDOW_DAYS = 3;

/**
 * How many tasks one gardener may be handed in a week, per band.
 *
 * Onboarding step 6 asks for the band and tells the gardener exactly what it
 * buys: "This sets how many jobs I hand you in a week. It does not decide what
 * you can grow." These numbers are that promise, and they are the only place the
 * promise is written as a number.
 *
 * Where they come from. The design system's own week of notifications runs one
 * gardener with two raised beds through seven days and five of those days carry
 * work, so that gardener is `thirty_minutes`. The lowest band follows from the
 * bands' own stated minutes, 10 : 30, and the top band is the ceiling the
 * product will hand anybody. Nothing here is a measurement of how long a job
 * takes, because no task, template or crop record carries a duration; they are
 * a stated volume, and retuning them is retuning this table.
 *
 * **The two middle bands are the captain's decision of 5 September 2026.** It
 * was three bands until that day and the step from `thirty_minutes` to the top
 * doubled the work handed out, which was the coarsest step in the product: a
 * gardener with an hour and a gardener with a whole afternoon were told the same
 * thing and handed the same ten jobs. The run is 2 : 5 : 7 : 9 : 10 now, which
 * decelerates on purpose. The first step is the largest because a gardener at
 * ten minutes has almost no week to spend and the one at thirty has a real one;
 * the last is the smallest because ten a week is the most this product will hand
 * anybody, which is why the top band is open at the top rather than banded
 * further.
 *
 * **Every one of the five is the cap a gardener really meets**, which is
 * measured rather than assumed:
 * `packages/task-engine/src/every-weekly-band-binds.test.ts` walks a real week
 * at each band and each releases exactly its own number, where the same bed with
 * nobody asked releases far more. So moving a figure here moves a gardener's
 * week, and none of the five is a number that binds on nothing.
 *
 * Per profile and not per space. It is the gardener's time, a bed does not have
 * any, and somebody with three beds does not have three times as much.
 */
export const WEEKLY_RELEASE_CAP_BY_TIME_BUDGET: Readonly<Record<WeeklyTimeBudget, number>> = {
  ten_minutes: 2,
  thirty_minutes: 5,
  one_hour: 7,
  two_hours: 9,
  hour_plus: 10,
};

/**
 * The share of released tasks the engine may cancel before the generator is
 * considered wrong.
 *
 * Five percent. Above it the fix is the generator or the validator, never more
 * use of the cancel path. Plan section 5.7.
 */
export const ENGINE_CANCEL_RATE_THRESHOLD = 0.05;

// ---------------------------------------------------------------------------
// Notification
// ---------------------------------------------------------------------------

/**
 * The whole anti-fatigue design, as four numbers.
 *
 * Sixty-four percent of users abandon an app that sends more than five pushes a
 * week, so the budget is one digest a day plus a frost interrupt class and
 * nothing else. Plan section 2.4.
 */
export const NOTIFICATION_POLICY = {
  /** The lowest urgency that appears in the daily digest at all. */
  minimumDigestUrgency: 3,
  /** The urgency at which a task is allowed to bypass the daily cap. */
  interruptUrgency: 5,
  /**
   * Digest pushes per profile per day.
   *
   * Read from the design tokens rather than restated here. The design system
   * carries the same number as `renderRule.digestPerDay`, and it owns anything
   * a gardener sees; a second copy under a second name is a value that can
   * change on one side without anything noticing.
   */
  maxDigestsPerDay: tokens.renderRule.digestPerDay,
  /** Quiet hours in the profile timezone, never the device timezone. */
  quietHoursStartLocal: 21,
  quietHoursEndLocal: 7,
} as const;

/**
 * Urgency per task family, before the crop's own frost tolerance modifies it.
 *
 * Note where the greenhouse families land: a condition statement at 2 and a
 * thermometer reading at 1, so neither ever notifies. A greenhouse generates
 * more condition-shaped tasks than an outdoor bed does, and letting them push
 * would blow the whole budget. Plan sections 5.5 and 2.4.
 */
export const BASE_URGENCY_BY_FAMILY: Readonly<Record<TaskFamily, Urgency>> = {
  'frost.protect': 5,
  // Four rather than five, and the rule raises it to five when the run starts
  // inside a day. A heat run three days out is a loss inside 72 hours, which
  // is the digest, and only the run that starts tomorrow has earned the
  // interrupt channel.
  'heat.protect': 4,
  'sow.direct': 3,
  'sow.indoor': 3,
  transplant: 3,
  // The same rung planting out sits on, because it is the same shape of job:
  // a move with a comfortable window that costs a day of the season when it
  // slips and nothing when it is done a morning later.
  graft: 3,
  harvest: 3,
  // The design system draws the acquisition card at urgency 3, which is where
  // a closing window sits. That is what this is: the window closes on the day
  // the item has to be in hand, and after it the job it feeds cannot happen.
  acquire: 3,
  // A rung below `sow.direct`, and below `minimumDigestUrgency`, so a
  // succession sowing never notifies and the volume cap drops it before it
  // drops anything time-critical. The design system draws urgency 2 as routine
  // care in a comfortable window, which is exactly what this is: sowing the
  // next batch three days late costs three days and nothing else.
  'sow.succession': 2,
  // A rung below `transplant`, and below `minimumDigestUrgency`, for the same
  // reason a succession sowing sits there. One day of hardening off that the
  // gardener declined is one day: the chain counts from the last day they
  // confirmed, so the run finishes a day later and nothing is lost but the day.
  // It also keeps a fortnight of small daily jobs out of the digest entirely,
  // which matters: the whole notification budget is one push a day, and a run
  // of these would spend it.
  //
  // Being low here is not permission to drop it. Ordering is what this table
  // decides; what may be dropped at all is `WITHHOLDING_COST_BY_FAMILY`, which
  // answers `the_plant` for this family, because a day the cap withholds is a
  // day nobody chose and a run the cap keeps starving does not finish.
  harden_off: 2,
  'water.outdoor': 2,
  'water.indoor': 2,
  'water.greenhouse': 2,
  thin: 2,
  pot_on: 2,
  support: 2,
  'prune.pinch': 2,
  // Low, and deliberately so. It tells the gardener what is already happening
  // rather than asking for anything, and a task that interrupts to say "leave
  // this alone" is the kind that gets notifications switched off.
  pollinate: 1,
  'light.adjust': 2,
  'greenhouse.condition': 2,
  'greenhouse.vent': 3,
  'observe.confirm': 2,
  end_of_life: 1,
  'greenhouse.read': 1,
};

// ---------------------------------------------------------------------------
// Entitlements
// ---------------------------------------------------------------------------

/**
 * What an account is allowed to do.
 *
 * Pricing, billing and metering are all deferred. These constants exist anyway
 * because retrofitting them is the expensive part: every cap the engine
 * enforces reads from here, so adding entitlements later is one implementation
 * swap rather than a hunt through the codebase. Plan section 13.
 *
 * The MVP sets them generously. The point is that the numbers already have
 * names and already have a single home.
 */
export const ENTITLEMENT_LIMITS = {
  maxGardenSpaces: Number.POSITIVE_INFINITY,
  maxPlantingsPerSpace: Number.POSITIVE_INFINITY,
  maxOpenTasksPerSpace: TASK_VOLUME_CAPS.maxOpenPerSpace,
  maxReviewCyclesPerMonth: Number.POSITIVE_INFINITY,
} as const;
