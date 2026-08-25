import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  formatIsoDate,
  parseIsoDate,
  type ClimateCell,
  type FrostTolerance,
  type GardenSpace,
  type HarvestMethod,
  type Planting,
  type PlantingStatus,
} from '@trellis/domain';

import { carriesOverBetweenSeasons } from './finished.js';
import { endOfTheGrowingSeason } from './frost-anchor.js';
import { frostToleranceAtStage, isUnderCover } from './generate.js';
import { greenhouseProfileOf } from './greenhouse.js';
import { advancedPlanting } from './stage.js';

/**
 * How a planting stops.
 *
 * `data/enums/planting_status.yaml` has declared `harvested`, `failed` and
 * `removed` terminal since the catalogue was written, and until 20 August 2026
 * nothing in the product wrote any of them. Onboarding wrote `planned` and
 * `season/sown.ts` wrote `active`, and there the lifecycle stopped: a radish
 * that reached its harvest stage on 17 May was still being asked for on 12
 * August, seventeen harvest cards and thirty-two heat-protection cards later,
 * for a crop whose own shortlist row says "ready in 25 to 45 days". Two of the
 * four highest-volume families in every measured season existed only because
 * nothing could end.
 *
 * The captain settled the shape on 20 August 2026 and it is three parts with no
 * new drawn surface between them.
 *
 * **One picking ends the plants a picking takes.** Read off the crop's own
 * `harvest.harvest_method`, which `data/enums/harvest_method.yaml` wrote for
 * exactly this: its summary says the value "decides whether `harvest` is one
 * task or a repeating one and therefore how the task volume for the crop
 * behaves". A radish is `lift_whole` and is pulled up once; a cherry tomato is
 * `successive_pick` and is picked all summer. There is no list of crops here and
 * there must never be one.
 *
 * **The gardener ends the rest.** A crop that is picked again and again is over
 * when they say it is, which is an answer on the harvest card they are already
 * looking at; see `apps/app/src/day/last-of-it.ts`.
 *
 * **The first autumn frost ends a tender crop.** The engine already knows that
 * date and already plans against it, so this reads the same anchor the sowing
 * rules read rather than a second one.
 *
 * Pure, and it is the engine's rather than the app's for the reason
 * `plantingAfterCompletedTask` is: the season simulator folds the same answers,
 * and two readings of one rule drift the first time either is edited.
 */

/**
 * Whether taking the harvest takes the whole plant, by the method the record
 * publishes.
 *
 * Exhaustive over `HarvestMethod`, so a value added to
 * `data/enums/harvest_method.yaml` fails to compile here rather than quietly
 * deciding that the plant carries on. Every row is that value's own rationale in
 * the catalogue and nothing else: `single_cut` is "cut once and the plant is
 * finished", `lift_whole` is "the whole plant is pulled and the planting ends",
 * and `dig` is the same act with a tool in it. `cut_and_come_again` says the
 * plant "regrows for several more cuts" and `successive_pick` says fruits "ripen
 * over weeks and are picked as they do", so neither ends at one.
 */
const HARVEST_TAKES_THE_WHOLE_PLANT: Readonly<Record<HarvestMethod, boolean>> = {
  single_cut: true,
  lift_whole: true,
  dig: true,
  cut_and_come_again: false,
  successive_pick: false,
};

/**
 * Whether one completed harvest is the whole of this crop's harvest.
 *
 * The single reader of `harvest.harvest_method` outside the generator, and what
 * both the automatic ending below and the app's decision to offer the gardener
 * the answer at all are built on: the answer is worth asking for exactly where
 * this is false.
 *
 * @param crop - The curated record behind the plant.
 * @returns True where picking it once finishes it.
 */
export function harvestTakesTheWholePlant(crop: CropRecord): boolean {
  return HARVEST_TAKES_THE_WHOLE_PLANT[crop.harvest.harvest_method];
}

/**
 * What the gardener said about a harvest beyond the fact that they took one.
 *
 * `the_usual` is the ordinary answer and says nothing about whether more is
 * coming, which leaves the crop record to decide. `that_was_the_last_of_it` is
 * the gardener stating that the plant is finished, and it is the only thing that
 * can end a crop picked again and again: no figure in any record can say when a
 * particular cherry tomato has stopped.
 */
export type HarvestAnswer = 'the_usual' | 'that_was_the_last_of_it';

/**
 * The planting after a harvest job the gardener answered Done.
 *
 * **The guard is the planting's own status, and it is the whole of the
 * idempotence**, which is the rule `plantingAfterCompletedTask` and
 * `plantingAfterObservation` both keep: replaying a whole answer log ends
 * nothing twice, and a stale list worked out from an earlier render ends nothing
 * again.
 *
 * Only the status moves. The stage stays where it was, because the plant really
 * is standing at its harvest stage and rewriting `stage_entered_on` would claim
 * it arrived there on the day it finished.
 *
 * @param crop - The curated record behind the plant.
 * @param planting - The planting as it stands.
 * @param answer - What the gardener said beyond Done.
 * @returns The planting, harvested, or exactly as it was.
 */
export function plantingAfterHarvest(
  crop: CropRecord,
  planting: Planting,
  answer: HarvestAnswer,
): Planting {
  if (planting.status !== 'active') return planting;
  if (answer === 'the_usual' && !harvestTakesTheWholePlant(crop)) return planting;
  return { ...planting, status: 'harvested' };
}

/**
 * The tolerances the first autumn frost is the end of.
 *
 * The same two values `frost-anchor.ts` will not let a sowing be planned past,
 * and for the same reason `data/enums/frost_tolerance.yaml` gives them: both are
 * "damaged at or slightly above 0 C", which is a killing rather than a checking.
 * `half_hardy` is deliberately not one of them, because its own rationale says
 * it "survives a light air frost", and a plant that survives is not over.
 *
 * Exported for the tripwire `seasonYearOf` rests on: `end.test.ts` reads the
 * real catalogue and asks whether any autumn-sown crop carries one of these,
 * and restating the two values there would be a second list to keep in step.
 */
export const KILLED_BY_THE_FIRST_AUTUMN_FROST: readonly FrostTolerance[] = [
  'tender',
  'very_tender',
];

/**
 * Whether the outdoor night is the night this plant will actually spend.
 *
 * The same question `facesTheNight` asks of the forecast, asked of the calendar,
 * with one deliberate narrowing. A heated house is where the gardener's answer
 * to the first frost already is, and nothing here knows what its heater held on
 * the night in question, so a plant under one is left standing and keeps being
 * asked about. An unheated house is not a shelter from a frost at all:
 * `data/enums/greenhouse_heating.yaml` says an unheated structure "loses heat to
 * a clear sky all night and by dawn sits close to outside air", which is why the
 * frost rule gives it no offset whatsoever, and the same physics ends the plant.
 *
 * A tray still under cover is excluded for the reason it is excluded from the
 * frost warning: the space is where it is going rather than where it is.
 */
function facesTheAutumn(space: GardenSpace, crop: CropRecord, planting: Planting): boolean {
  if (isUnderCover(crop, planting)) return false;
  return space.exposure === 'outdoor' || greenhouseProfileOf(space)?.heating === 'none';
}

/**
 * Whether this plant is one the first autumn frost is the end of, standing
 * where that frost reaches it.
 *
 * The tolerance is the stage's own where the record states one, which is the
 * same reading the frost warning takes: a seedling of a hardy crop is not yet
 * hardy, and the plant that is standing in October is not the plant that was
 * sown in April.
 */
function isStandingTender(space: GardenSpace, crop: CropRecord, planting: Planting): boolean {
  if (planting.status !== 'active') return false;
  // A crop that carries over between seasons is never ended by a frost, because
  // going over is what it is supposed to do; see `carriesOverBetweenSeasons`.
  // The tolerance would already spare most of them and that is not the same
  // thing: it would spare a rhubarb because rhubarb is hardy rather than because
  // rhubarb comes back, and a `very_tender` crown curated later would be ended
  // in its first October with nothing in the code to say otherwise.
  if (carriesOverBetweenSeasons(crop)) return false;
  if (!KILLED_BY_THE_FIRST_AUTUMN_FROST.includes(frostToleranceAtStage(crop, planting)))
    return false;
  return facesTheAutumn(space, crop, planting);
}

/**
 * Whether this plant ever reached the point of being picked.
 *
 * What the status the ending writes turns on, and it is read off the record's
 * own spine rather than from anything the gardener said: a stage carrying the
 * `harvest` action is the record saying that a plant standing there is a plant
 * there is something to take from.
 */
function reachedItsHarvest(crop: CropRecord, planting: Planting): boolean {
  const standing = crop.stages.findIndex((stage) => stage.stage_key === planting.current_stage_key);
  const picking = crop.stages.findIndex((stage) => stage.actions.includes('harvest'));
  return standing >= 0 && picking >= 0 && standing >= picking;
}

/**
 * Which terminal status the season's own end writes.
 *
 * Both are the catalogue's own words. A plant that reached its harvest stage is
 * `harvested`, which `data/enums/planting_status.yaml` calls "finished and
 * taken. Terminal for an annual", and taken is what a season of picking is. A
 * plant the frost caught before it ever produced is `failed`, which the same
 * file calls "died or never produced", and that is exactly what happened.
 *
 * Neither is `removed`. That value is "pulled out deliberately", and a frost is
 * nobody's decision.
 *
 * The planting handed over is the one standing on the frost day, which is what
 * makes the answer a fact about that night rather than about the morning
 * somebody asked; `plantingAfterAutumn` is where that is arranged.
 */
function statusAtTheEndOfTheSeason(crop: CropRecord, planting: Planting): PlantingStatus {
  return reachedItsHarvest(crop, planting) ? 'harvested' : 'failed';
}

/**
 * The calendar year of the season this planting belongs to.
 *
 * The day the gardener started it, because a plant belongs to the season it was
 * started into and to no other. Reading the year off the day being asked about
 * instead is what made a dead plant come back every 1 January: a basil ended by
 * the frost of 2027 was asked about on 15 June 2028, the 2028 frost had not
 * happened yet, and the plant stood up again. The ending is recomputed from
 * scratch on every device day rather than stored, so the gardener met it every
 * morning of the spring they came back in.
 *
 * `stage_entered_on` where nothing says when it started, which is the day the
 * same plant was last seen to move and is therefore a day inside its own life.
 * Every planting carries one, and an `active` planting the app or the engine
 * wrote carries `started_on` as well.
 *
 * The product reads frost dates as a day of the year in the northern
 * hemisphere, which `MIDSUMMER_DAY_OF_YEAR` in `packages/climate` states
 * outright, so a season and a calendar year are the same span here.
 *
 * **What holds that premise up is the catalogue rather than the code, and it is
 * not an invariant.** A plan really can cross 1 January: `planningDays` in
 * `replay.ts` walks to the later of the season end and the forecast end, so a
 * garden set up on 2027-12-29 is planned through into 2028. What keeps a
 * `started_on` out of the calendar year before its own season is a fact about
 * the curated data: `sowing.late_sowing_habit` is
 * `overwinters_from_autumn_sowing` on exactly one record,
 * `data/crops/sweet-pea.yaml`, and that record is `half_hardy` at every stage,
 * so `KILLED_BY_THE_FIRST_AUTUMN_FROST` never reaches it. Every other late
 * sowing in the catalogue is `counted_back_from_frost`, which lands before the
 * same year's frost by construction.
 *
 * So this holds only until somebody curates a `tender` or `very_tender` crop
 * with an autumn sowing, at which point the year-crossing fault returns with
 * nothing in the code to catch it. `end.test.ts` is the tripwire for that, over
 * the real records rather than a fixture. The committed Seville cell at
 * `data/climate/37.39_-5.98.yaml` is the other shape where it would stop
 * holding, because a frost that late leaves an indoor sowing falling in the
 * previous December.
 *
 * **The diary dates an ending this way too, and it is exported for that.**
 * `endingOf` in `apps/app/src/diary/book.ts` read the year off
 * `season.days[0].date` until 24 August 2026, which agreed with this only while
 * the plan kept every day it had ever held. It stopped agreeing twice over: on
 * the restore path, which plans from a fresh forecast, and on the trim, which
 * keeps only the current season's plan days. Both move the plan's first day into
 * a later year, and the book then dated a plant that died in 2027 by the 2028
 * frost and filed nothing at all for the year in between. One reading rather
 * than two is what stops the book and the plan disagreeing about when a plant
 * stopped.
 *
 * @param planting - The planting as it stands.
 * @returns The year whose first autumn frost is the end of this plant.
 */
export function seasonYearOf(planting: Planting): number {
  return parseIsoDate(planting.started_on ?? planting.stage_entered_on).getUTCFullYear();
}

/**
 * The planting as the first autumn frost leaves it.
 *
 * **The year is the planting's own and never the day's.** See `seasonYearOf`:
 * once that frost has passed the plant is ended, and it stays ended however far
 * ahead the day being asked about is.
 *
 * **The ending is read at the frost day and never at the day being asked
 * about.** An ending is a fact about a day: a plant killed by the first autumn
 * frost died at the stage it had reached that night, and walking it on past its
 * own death to decide what it died as is incoherent. So the plant is walked as
 * far as its own last day and no further, and everything the ending turns on is
 * read there: the tolerance the frost is measured against, whether the plant was
 * still under cover, and which of the two terminal statuses is written.
 *
 * Until 25 August 2026 this was wrong twice over, in opposite directions, and
 * each half showed on a different plant. `settledSpace` walked the plant to the
 * day being asked about before handing it here, so the ending was read off a
 * stage the plant reached after it was already dead; and this function on its
 * own walked it nowhere at all, so the ending was read off whatever stage the
 * caller happened to be storing, which for a garden read back months later is
 * the stage it held when the phone last looked. Basil gates `harvest` on 42
 * elapsed days from `vegetative`, so a plant that entered vegetative on 15
 * September 2027 crossed into harvest on 27 October, thirteen days after the 14
 * October frost that had already ended it: through the fold it was `failed` on
 * 15 October and `harvested` on 20 April 2028, and a second basil that really
 * had been picked from since 12 September was the same pair the other way about.
 * On 14 November 2027 the rule and the fold around it answered `failed` at
 * `vegetative` and `harvested` at `harvest` about one plant on one day.
 *
 * `endingsOf` in `apps/app/src/diary/book.ts` files its "nothing came of it"
 * entry off that status, and the ending is recomputed on every device day rather
 * than stored, so the entry a gardener read in October was silently gone by the
 * spring. A record that can appear and disappear depending on when it is opened
 * is not a record.
 *
 * **The frost day is derived from the planting as the caller holds it**, before
 * anything walks it, because `advancedPlanting` rewrites `stage_entered_on` and
 * that is the field `seasonYearOf` falls back to where nothing says when the
 * plant was started.
 *
 * **The date is the engine's own and never a second one.**
 * `endOfTheGrowingSeason` is the median first autumn frost, which is the day
 * `replaySeason` already walks its plan to and the day the season sheet already
 * counts its weeks to, read off the cell the terrain guard already moved. So a
 * mountain garden's season ends 34 days sooner without this function knowing
 * anything about terrain, and a second spelling of that date here would be the
 * product holding two answers to when a season stops.
 *
 * @param space - The space the plant stands in, which decides whether the night
 *        reaches it.
 * @param crop - The curated record behind the plant.
 * @param planting - The planting as it stands.
 * @param climate - The cell being planned against, guard already applied.
 * @param on - The day being asked about, as `YYYY-MM-DD`.
 * @returns The planting, ended, or exactly as it was.
 */
export function plantingAfterAutumn(
  space: GardenSpace,
  crop: CropRecord,
  planting: Planting,
  climate: ClimateCell,
  on: string,
): Planting {
  const frostDay = formatIsoDate(endOfTheGrowingSeason(climate, seasonYearOf(planting)));
  if (on < frostDay) return planting;
  const atTheFrost = advancedPlanting(crop, planting, frostDay);
  if (!isStandingTender(space, crop, atTheFrost)) return planting;
  return { ...atTheFrost, status: statusAtTheEndOfTheSeason(crop, atTheFrost) };
}

/**
 * One plant, as far into the day as its own life reaches.
 *
 * The ending is asked first and the growing second, which is the whole of the
 * order: `plantingAfterAutumn` needs the plant as the caller holds it so that it
 * can walk it to the frost day, and a plant walked to the day being asked about
 * first can never be walked back. `standingOn` only ever goes forward.
 *
 * A plant the autumn did not end is then grown to the day in the ordinary way, so
 * a hardy crop and a plant in a heated house carry on exactly as before. Which of
 * the two happened is read off identity, because `plantingAfterAutumn` hands the
 * same object back on every path that does not end the plant, and that contract
 * is what `settledSpace` below already reads to decide whether the space moved.
 */
function settledPlanting(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  planting: Planting,
  when: { readonly climate: ClimateCell; readonly on: string },
): Planting {
  const crop = crops.get(planting.crop_slug);
  if (crop === undefined) return planting;
  const ended = plantingAfterAutumn(space, crop, planting, when.climate, when.on);
  return ended === planting ? advancedPlanting(crop, planting, when.on) : ended;
}

/**
 * One space with each of its plants where the day has left it.
 *
 * The day does two things to a garden and they are both properties of the
 * calendar rather than of anything the gardener did: a plant crosses a stage
 * because the days for it have passed, and a tender plant is over because the
 * first autumn frost has come. This is both, so that the three callers that walk
 * days - the plan, the season simulator and the phone - all reach one garden
 * rather than three.
 *
 * **The two are per plant rather than per space**, which is what parted this
 * from the one fold it used to open with. A space used to be walked whole to the
 * day being asked about and then ended, and a plant the autumn ended does not
 * reach that day: it stops on the night that ended it. So each plant is settled
 * on its own last day, and the space is what the plants come back as.
 *
 * The same object back where nothing moved, which is the ordinary day.
 *
 * @param space - The space as the caller holds it.
 * @param crops - The curated record behind every crop it plants, keyed by slug.
 * @param climate - The cell being planned against, guard already applied.
 * @param on - The day being asked about, as `YYYY-MM-DD`.
 * @returns The space, as the day leaves it.
 */
export function settledSpace(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  climate: ClimateCell,
  on: string,
): GardenSpace {
  const plantings = space.plantings.map((planting) =>
    settledPlanting(space, crops, planting, { climate, on }),
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}
