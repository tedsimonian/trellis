import { fieldConfidence, type CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  formatIsoDate,
  parseIsoDate,
  withEmptyHandedRun,
  withMorePickingToCome,
  type Lifecycle,
  type Planting,
  type PlantingStatus,
} from '@trellis/domain';

/**
 * When the product asks a gardener whether a crop is finished.
 *
 * `voice-is-it-finished.html` and the captain's decision of 24 August 2026 are
 * the authority, and the shape is four crops with four endings of which only two
 * are ever asked about. `end.ts` beside this holds the two that are never asked:
 * one picking ends the plants a picking takes, and the first autumn frost ends a
 * tender crop still standing. This holds the third, which is the crop nothing
 * can end on its own.
 *
 * **It exists because a hardy crop nobody picked has no ending at all.** Two
 * radish sowings started in April 2027 were still `active` in April 2028, still
 * standing at their harvest stage and still being handed watering, ready-check
 * and heat-protection cards every morning of both seasons: a radish is
 * `lift_whole`, so its ending is an answer the gardener never gave, and it is
 * `hardy` at every stage, so the frost that ends a tomato never reaches it.
 * Nothing else in the product could stop it. `end.test.ts` walks that garden.
 *
 * **The fourth ending is not built and must not be inferred.** A crop picked
 * across more than one season is never ended by a date or by a frost, because
 * going over is what it is supposed to do, and the only ending it has is the
 * spring it does not come back. The card draws that question and calls it
 * dormant: nothing in the curated catalogue comes back across seasons today, so
 * it could never fire, and inventing it now would be building a surface against
 * no data. What this module does for such a crop is keep both endings off it,
 * which is `carriesOverBetweenSeasons` below.
 *
 * Pure, and the engine's rather than the app's for the reason every other fold
 * here is: the season simulator and the phone both replay the same answers, and
 * two readings of one rule drift the first time either is edited.
 */

/**
 * How many picking jobs in a row answered *I did not* before the product asks.
 *
 * **Captain's decision, 24 August 2026: three, counted by the gardener's own
 * answers rather than by elapsed time.** Nothing in this system publishes how
 * many empty-handed trips make an ending, so the number was raised rather than
 * read off anything, and `voice-is-it-finished.html` says so in as many words.
 * What the card settles and what holds whatever number is chosen is the measure:
 * one would fire on a bad week, and a count of quiet days would fire on a crop
 * between flushes, because a crop nobody was asked to pick has not stopped
 * producing.
 */
export const EMPTY_HANDED_PICKINGS_BEFORE_ASKING = 3;

/**
 * Which end of the published picking window is the day it has run out.
 *
 * The far end, because the field is a range for how long a crop goes on being
 * picked for and the question is whether there is anything left. Reading the
 * near end would ask a bush-bean gardener whether their beans were finished a
 * week before the record says the picking stops. `harvestWindow` in
 * `generate.ts` reads `.min` off the same field and is answering the opposite
 * question, which is how long a single picking job should stay open for.
 */
const PICKING_PERIOD_END = 'max' as const;

/**
 * Whether a crop is one that carries over from one season into the next.
 *
 * Exhaustive over `Lifecycle`, so a value added to `data/enums/lifecycle.yaml`
 * fails to compile here rather than quietly inheriting an ending that is wrong
 * for it. Every row is that value's own rationale in the catalogue and nothing
 * else.
 *
 * **The question is whether the harvest crosses a winter, not whether the plant
 * could.** `annual` is "sown, grown, harvested and finished inside one season",
 * so it carries over nothing. `biennial` reads as though it should and does not:
 * the catalogue defines it as "vegetative in year one, flowers and sets seed in
 * year two", so the crop is the year-one growth and a carrot, a turnip or a kale
 * is lifted or cut in the season it was sown. Eight of the thirty-five curated
 * records are biennial and every one of them is a root or a leaf taken in year
 * one; a gardener who leaves one in to bolt has left a plant standing rather
 * than started a second season of picking. `tender_perennial` is the row that
 * reads the other way round from its own name: it is "perennial where it is warm
 * enough, grown as an annual where it is not", and the catalogue says outright
 * that "the engine must still run the annual calendar for it in a cold zone", so
 * the frost really is its ending.
 *
 * The three that carry over are the three that name a permanent part of the
 * plant, because that part is what the next season comes out of: a crown, a
 * woody frame or a storage organ. None of them is curated yet, which is why the
 * spring question `voice-is-it-finished.html` draws for them is dormant, and it
 * is why this table changes the ending of no crop in the catalogue today.
 *
 * @param crop - The curated record behind the plant.
 * @returns True where the plant is meant to still be there next spring.
 */
const CARRIES_OVER_BY_LIFECYCLE: Readonly<Record<Lifecycle, boolean>> = {
  annual: false,
  biennial: false,
  tender_perennial: false,
  herbaceous_perennial: true,
  woody_perennial: true,
  bulb: true,
};

/**
 * Whether this crop is one of the two the frost is never the end of.
 *
 * The single reader of `lifecycle` in the task engine, and the one predicate
 * both of the endings a date can reach are gated on: `plantingAfterAutumn` will
 * not let the first autumn frost end such a plant, and the question below is
 * never asked of one either. They are one predicate rather than two because they
 * are one fact about the plant, and two readings of it would let the product end
 * a rhubarb in October and then ask whether it was finished in the same breath.
 *
 * @param crop - The curated record behind the plant.
 * @returns True where the plant is supposed to go over.
 */
export function carriesOverBetweenSeasons(crop: CropRecord): boolean {
  return CARRIES_OVER_BY_LIFECYCLE[crop.lifecycle];
}

/** Whether the plant is standing where there is something to pick. */
function standingAtItsPicking(crop: CropRecord, planting: Planting): boolean {
  const stage = crop.stages.find((one) => one.stage_key === planting.current_stage_key);
  return stage?.actions.includes('harvest') === true;
}

/**
 * The day this crop's published picking period runs out, or null where the
 * record does not stand behind one.
 *
 * **The anchor is the day the plant reached its picking stage, and that is a
 * deliberate departure from the card.** `voice-is-it-finished.html` counts the
 * period "from the day the first picking was answered", and the card's own
 * worked example is a radish nobody ever picked: a gardener who never answers is
 * exactly the gardener this question exists for, so an anchor that needs an
 * answer would leave the case that produced the decision untouched. The day the
 * plant entered the stage that carries the `harvest` action is when the picking
 * period genuinely opens, it is on every planting already, and it is the same
 * reading `ruleHarvest` uses to decide there is anything to pick at all. It is
 * staged in `docs/design-requests/2026-08-24-when-a-crop-is-finished.md`.
 *
 * **Null where the record marks the figure low, and that is most of the
 * catalogue.** Thirty-two of the thirty-five curated records mark
 * `harvest.harvest_window_days` low, radish among them, and radish's own
 * conflict note says why: no consulted source publishes a picking window in days
 * and "the number in this field is the curator's estimate, so it is marked low
 * and no harvest task will be generated from it until a source is found". A date
 * derived from it and then stated to a gardener is the one thing the confidence
 * gate exists to refuse. So this trigger is available on bush bean, pea and
 * sweetcorn, which are the three the catalogue publishes at high confidence and
 * all three of them `successive_pick`, and every other crop reaches the question
 * through the empty-handed run alone.
 *
 * @param crop - The curated record behind the plant.
 * @param planting - The planting as it stands.
 * @returns The day, as `YYYY-MM-DD`, or null where nothing publishes one.
 */
export function pickingPeriodEndsOn(crop: CropRecord, planting: Planting): string | null {
  if (fieldConfidence(crop.harvest, 'harvest_window_days') === 'low') return null;
  const days = crop.harvest.harvest_window_days[PICKING_PERIOD_END];
  return formatIsoDate(addDays(parseIsoDate(planting.stage_entered_on), days));
}

/**
 * What the product saw that made it ask.
 *
 * Both halves are read off the record rather than described, which is what lets
 * the card show the gardener the reasoning it is asking from. Where only one of
 * them fired, only that half is drawn.
 */
export interface FinishedTriggers {
  /**
   * How many picking jobs in a row the gardener answered *I did not*, or null
   * where the run has not reached the threshold.
   */
  readonly emptyHanded: number | null;
  /**
   * The day the published picking period ran out, as `YYYY-MM-DD`, or null where
   * it has not run out or the record publishes none.
   */
  readonly pickingRanOutOn: string | null;
}

/**
 * Whether to ask this gardener whether this crop is finished, and why.
 *
 * The two triggers are read independently and either one on its own is enough,
 * which is what the card means by only drawing the half that fired.
 *
 * The plant has to be standing where there is something to pick. A crop that
 * never got that far is not finished, it failed, and the frost and the diary's
 * own second voice already have that case; asking a gardener whether a seedling
 * that never came up is finished would be the product asking them to file a
 * failure it can see for itself.
 *
 * @param crop - The curated record behind the plant.
 * @param planting - The planting as it stands.
 * @param on - The day being asked about, as `YYYY-MM-DD`.
 * @returns What fired, or null where nothing did.
 */
export function askIfFinished(
  crop: CropRecord,
  planting: Planting,
  on: string,
): FinishedTriggers | null {
  if (planting.status !== 'active') return null;
  if (carriesOverBetweenSeasons(crop)) return null;
  if (!standingAtItsPicking(crop, planting)) return null;
  const ranOut = pickingPeriodEndsOn(crop, planting);
  const triggers: FinishedTriggers = {
    emptyHanded:
      planting.empty_handed_pickings >= EMPTY_HANDED_PICKINGS_BEFORE_ASKING
        ? planting.empty_handed_pickings
        : null,
    // A gardener who has already said there is more to come has answered the
    // calendar, and the calendar has nothing further to say. See
    // `still_picking_said_on` in the domain: it is one date moving one way, and
    // this is the whole of what it does.
    pickingRanOutOn:
      ranOut !== null && ranOut <= on && planting.still_picking_said_on === undefined
        ? ranOut
        : null,
  };
  if (triggers.emptyHanded === null && triggers.pickingRanOutOn === null) return null;
  return triggers;
}

/**
 * Whether this plant ever reached the point of being picked.
 *
 * The same reading `end.ts` takes to decide which terminal status a season's own
 * end writes, and it is deliberately the record's own spine rather than anything
 * the gardener said: a stage carrying the `harvest` action is the record saying
 * that a plant standing there is a plant there is something to take from.
 */
function reachedItsPicking(crop: CropRecord, planting: Planting): boolean {
  const standing = crop.stages.findIndex((stage) => stage.stage_key === planting.current_stage_key);
  const picking = crop.stages.findIndex((stage) => stage.actions.includes('harvest'));
  return standing >= 0 && picking >= 0 && standing >= picking;
}

/**
 * The planting after the gardener answered that the crop is finished.
 *
 * **The ending is a status and never a removal.** `voice-is-it-finished.html` is
 * explicit that the two are different questions and that a gardener really does
 * answer them differently: somebody who leaves a bolted crop standing for the
 * seed, or a spent sunflower standing for the birds, says yes to *is it
 * finished* and no to *shall I take it out*, and both answers are correct. So
 * this stops the product planning for the plant and leaves it exactly where it
 * is, and taking it out is the confirmation screen's own act afterwards.
 *
 * The status is the one the frost already writes, for the same reason it writes
 * it: a plant that reached its picking stage is `harvested`, which the catalogue
 * calls "finished and taken", and one that never did is `failed`, which it calls
 * "died or never produced". Neither is `removed`, which is "pulled out
 * deliberately" and is what the confirmation writes if the gardener goes on to
 * take it out.
 *
 * The guard is the planting's own status, which is the whole of the idempotence
 * every fold in this package keeps: a replayed answer log ends nothing twice.
 *
 * @param crop - The curated record behind the plant.
 * @param planting - The planting as it stands.
 * @returns The planting, ended, or exactly as it was.
 */
export function plantingAfterFinished(crop: CropRecord, planting: Planting): Planting {
  if (planting.status !== 'active') return planting;
  const status: PlantingStatus = reachedItsPicking(crop, planting) ? 'harvested' : 'failed';
  return { ...planting, status };
}

/**
 * The planting after the gardener answered that there is more to come.
 *
 * Kept rather than pressed and forgotten, because it is what stops the question
 * coming back off the same two triggers next week: "a gardener who says a crop
 * is still going and is asked again three days later has been told the product
 * was not listening."
 *
 * @param planting - The planting as it stands.
 * @param on - The day the gardener said it, as a calendar date.
 * @returns The planting, or exactly as it was.
 */
export function plantingAfterMorePickingToCome(planting: Planting, on: string): Planting {
  if (planting.status !== 'active') return planting;
  return withMorePickingToCome(planting, on);
}

/**
 * The planting after however many trips out in a row found nothing to pick.
 *
 * *I did not* on a picking job means the gardener went out and there was nothing
 * there, which is the answer this product already collects and already gives
 * that meaning to, so nothing new is measured. What is stored is the run,
 * because the rules are asked on a server and `GenerationContext` carries no
 * answer log at all.
 *
 * The settled figure travels rather than each press; see `withEmptyHandedRun`.
 *
 * @param planting - The planting the jobs named.
 * @param run - How many in a row found nothing, as the answer log states it.
 * @returns The planting, or exactly as it was.
 */
export function plantingAfterPickings(planting: Planting, run: number): Planting {
  if (planting.status !== 'active') return planting;
  return withEmptyHandedRun(planting, run);
}
