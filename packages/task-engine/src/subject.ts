import {
  JOB_SUBJECT_BY_FAMILY,
  type GardenSpace,
  type Planting,
  type TaskFamily,
} from '@trellis/domain';

/**
 * What one job is about, read from both ends.
 *
 * Most work is about one plant, and the generator raises it per planting. The
 * two weather interrupts are not: a sheet of shade cloth over a bed shades every
 * radish standing in it, and a fleece thrown over the same bed covers the lot.
 * `JOB_SUBJECT_BY_FAMILY` in the domain is the one declaration of which families
 * are which, and this is the grouping that declaration implies.
 *
 * Written once here and read from both directions, exactly as `supply.ts` is for
 * the acquisition family. The generator reads it forward, to raise one card for
 * a group rather than one per plant. The validator reads it backward, to tell
 * whether a card it is judging is the same job as one already open even when the
 * two name different plants of the same crop in the same bed. Two spellings of
 * one grouping rule is how the job the gardener closed and the job the engine
 * raises again come to be different jobs.
 *
 * Pure, and it reads nothing but the planting and the space it stands in.
 */

/**
 * The key plantings sharing one weather-cover job share.
 *
 * The container and the crop. The container because the cover is one sheet over
 * one bed, and the crop because every figure the card states is read off that
 * crop's own curated record: the onset temperature it fires at, what the heat
 * does to it, and what to do about it. See `JobSubject` in the domain.
 *
 * @param planting - The plant.
 * @returns The key plantings under one cover share.
 */
export function coverGroupKey(planting: Planting): string {
  return `${planting.container_id}|${planting.crop_slug}`;
}

/**
 * What one job is about, as a key two jobs of one template can be compared on.
 *
 * The plant for most families, and the crop in the container for the two the
 * cover is one sheet for. A job with no plant behind it belongs to the space,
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
  return named === undefined ? plantingId : coverGroupKey(named);
}

/**
 * Every plant one weather-cover job speaks for.
 *
 * The job names one plant, which is the one whose stage the card was justified
 * against. What it is about is the crop in the container, so the plants it
 * settles are every plant in the space sharing that key. Answering only the
 * named one is what would leave the plant beside it keeping the job alive on its
 * own, which is the shape `plantingsCoveredBy` already fixed for acquisitions.
 *
 * Every planting of the group and not only the active ones, because the answer
 * is a fact about a bed rather than about a plant: the cloth went over the whole
 * of it, and a batch that is later sown under the same cloth is a new plant that
 * the cloth was not up for.
 *
 * @param space - The space the job belongs to.
 * @param plantingId - The plant the job names.
 * @returns The plants, which is at least the named one where the space holds it.
 */
export function plantingsUnderOneCover(
  space: GardenSpace,
  plantingId: string,
): readonly Planting[] {
  const named = space.plantings.find((one) => one.id === plantingId);
  if (named === undefined) return [];
  const key = coverGroupKey(named);
  return space.plantings.filter((one) => coverGroupKey(one) === key);
}
