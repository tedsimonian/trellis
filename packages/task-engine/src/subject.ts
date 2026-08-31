import {
  JOB_SUBJECT_BY_FAMILY,
  type GardenSpace,
  type JobSubject,
  type Planting,
  type TaskFamily,
} from '@trellis/domain';

import { familyOf, workGroupOf } from './templates.js';

/**
 * What one job is about, read from both ends.
 *
 * Most work is about one plant, and the generator raises it per planting. Five
 * families are not: a sheet of shade cloth over a bed shades every radish
 * standing in it, a fleece thrown over the same bed covers the lot, and a
 * watering can of water over that bed wets every seedling in it.
 * `JOB_SUBJECT_BY_FAMILY` in the domain is the one declaration of which families
 * are which, and this is the grouping that declaration implies.
 *
 * Three grains rather than two, from 21 August 2026. Shade and water stop at the
 * crop because the card states that crop's own figures; fleece does not, because
 * a frost card states the night's own figures and nothing curated about the crop
 * at all. See `the_container` in the domain.
 *
 * Written once here and read from both directions, exactly as `supply.ts` is for
 * the acquisition family. The generator reads it forward, to hold a card back
 * while the bed is already covered or already wet. The validator reads it
 * backward, to tell whether a card it is judging is the same job as one already
 * open even when the two name different plants of the same crop in the same bed.
 * Two spellings of one grouping rule is how the job the gardener closed and the
 * job the engine raises again come to be different jobs.
 *
 * Pure, and it reads nothing but the planting and the space it stands in.
 */

/**
 * The key plantings sharing one job over a container share.
 *
 * The container and the crop. The container because the act is one sheet over
 * one bed or one soaking of it, and the crop because every figure the card
 * states is read off that crop's own curated record: the onset temperature a
 * cover card fires at, what the weather does to it, and how much water it wants
 * at the stage it is standing on. See `JobSubject` in the domain.
 *
 * @param planting - The plant.
 * @returns The key plantings sharing one act over a container share.
 */
export function cropInContainerKey(planting: Planting): string {
  return `${planting.container_id}|${planting.crop_slug}`;
}

/**
 * The key plantings sharing one job over a whole container share.
 *
 * The container alone, which is the frost interrupt and nothing else. The sheet
 * of fleece lands on everything standing in the bed and keeps the frost off the
 * lot of it, and the card that asks for it states the night's own probability
 * and low rather than any figure read off a crop. See `JobSubject` in the
 * domain, where the boundary between this and `cropInContainerKey` is argued.
 *
 * @param planting - The plant.
 * @returns The key plantings sharing one act over a container share.
 */
export function containerKey(planting: Planting): string {
  return planting.container_id;
}

/**
 * The key each grain reads off the plant a job names.
 *
 * A table rather than a chain of comparisons, so a value added to `JobSubject`
 * fails to typecheck here until somebody has said what key it folds on. That is
 * the same argument the domain's own tables make about the family vocabulary.
 */
const KEY_BY_SUBJECT: Readonly<Record<JobSubject, (planting: Planting) => string>> = {
  the_planting: (planting) => planting.id,
  the_crop_in_the_container: cropInContainerKey,
  the_container: containerKey,
};

/**
 * What one job is about, as a key two jobs of one template can be compared on.
 *
 * The plant for most families, the crop in the container for the three watering
 * families and the heat interrupt, and the container itself for the frost
 * interrupt. A job with no plant behind it belongs to the space, which is the
 * same fallback the app's own `jobKey` takes; a job naming a plant this space
 * does not hold answers with that plant, because there is no group to read.
 *
 * @param space - The space the job belongs to.
 * @param plantingId - The plant the job names, or null where it names none.
 * @param family - The family the job belongs to, which decides the grain.
 * @returns The key, which two jobs about the same work share.
 */
export function jobSubjectKey(
  space: GardenSpace,
  plantingId: string | null,
  family: TaskFamily,
): string {
  if (plantingId === null) return space.id;
  const named = space.plantings.find((one) => one.id === plantingId);
  if (named === undefined) return plantingId;
  return KEY_BY_SUBJECT[JOB_SUBJECT_BY_FAMILY[family]](named);
}

/**
 * What a task and a candidate are both known by, when the question is whether
 * they are the same job.
 *
 * The template rather than the family, because `acquire` writes two templates
 * about one planting on one day and they are two different jobs. What the
 * template is read for is its work group, which is the catalogue's own statement
 * of which of them are one job; see `WorkGroup`. The planting rather than the
 * subject key, because the key is what this module works out from it and a
 * caller holding one already would be holding the answer.
 */
export interface JobIdentity {
  readonly planting_id: string | null;
  readonly template_id: string;
}

/**
 * Whether two jobs are the same job, at the grain their own family works on.
 *
 * One call, so nothing pairs a card with the card that replaces it by a
 * different rule from the one `rejectForDuplicate` pairs them by. Keying on the
 * planting alone is what the module note above warns of: `frost.protect` groups
 * on `the_container`, and the plant a frost card names is the least
 * frost-tolerant one in that container read at the stage it is standing on, so
 * it moves from night to night as stages advance. A supersession that missed
 * that move left the stale card standing and let the duplicate rule refuse its
 * replacement, and the pass filed a cancellation beside a live warning about the
 * same bed.
 *
 * **The work group and not the template**, because a template moves under one
 * piece of work while the work stands still: an acquisition takes
 * `acquire.seed.sowing_open` the morning its sowing arrives, a hardening-off run
 * walks four of them over a fortnight, and an outdoor watering flips to
 * `keep_it_even` the day the plant reaches a stage its record names a fault at.
 * The catalogue states which templates are one job and this reads that statement;
 * `WorkGroup` holds the whole argument, including why `familyOf` is too coarse to
 * stand in for it.
 *
 * The family is read off the template rather than taken, because a work group
 * belongs to one family and `one-job-written-two-ways.test.ts` refuses one that does not.
 *
 * @param space - The space both jobs belong to.
 * @param one - One job, open or proposed.
 * @param other - The other.
 * @returns True where the two are one job.
 */
export function isTheSameJob(space: GardenSpace, one: JobIdentity, other: JobIdentity): boolean {
  if (workGroupOf(one.template_id) !== workGroupOf(other.template_id)) return false;
  const family = familyOf(one.template_id);
  return (
    jobSubjectKey(space, one.planting_id, family) ===
    jobSubjectKey(space, other.planting_id, family)
  );
}

/**
 * Every plant one job over a container speaks for.
 *
 * The job names one plant, which is the one whose stage the card was justified
 * against. What it is about is the crop in the container, so the plants it
 * settles are every plant in the space sharing that key. Answering only the
 * named one is what would leave the plant beside it keeping the job alive on its
 * own, which is the shape `plantingsCoveredBy` already fixed for acquisitions.
 *
 * Every planting of the group and not only the active ones, because the answer
 * is a fact about a bed rather than about a plant: the cloth went over the whole
 * of it and the water went into the whole of it. A plant that has no answer of
 * its own contributes none, so a batch sown later simply reads whatever the bed
 * already carries.
 *
 * @param space - The space the job belongs to.
 * @param plantingId - The plant the job names.
 * @returns The plants, which is at least the named one where the space holds it.
 */
export function plantingsOfTheCropInTheContainer(
  space: GardenSpace,
  plantingId: string,
): readonly Planting[] {
  const named = space.plantings.find((one) => one.id === plantingId);
  if (named === undefined) return [];
  const key = cropInContainerKey(named);
  return space.plantings.filter((one) => cropInContainerKey(one) === key);
}
