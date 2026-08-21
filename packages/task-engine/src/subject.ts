import {
  JOB_SUBJECT_BY_FAMILY,
  type GardenSpace,
  type Planting,
  type TaskFamily,
} from '@trellis/domain';

/**
 * What one job is about, read from both ends.
 *
 * Most work is about one plant, and the generator raises it per planting. Four
 * families are not: a sheet of shade cloth over a bed shades every radish
 * standing in it, a fleece thrown over the same bed covers the lot, and a
 * watering can of water over that bed wets every seedling in it.
 * `JOB_SUBJECT_BY_FAMILY` in the domain is the one declaration of which families
 * are which, and this is the grouping that declaration implies.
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
 * What one job is about, as a key two jobs of one template can be compared on.
 *
 * The plant for most families, and the crop in the container for the four whose
 * act is one act over a bed. A job with no plant behind it belongs to the space,
 * which is the same fallback the app's own `jobKey` takes.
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
  if (JOB_SUBJECT_BY_FAMILY[family] === 'the_planting') return plantingId;
  const named = space.plantings.find((one) => one.id === plantingId);
  return named === undefined ? plantingId : cropInContainerKey(named);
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
