/**
 * Whether a container holds enough soil for a crop, on one comparison.
 *
 * Every place that asks it reads this one comparison: the shortlist's own
 * refusal, and the container the flow that adds a plant chooses. A gardener who
 * is told a bed is deep enough on one screen and shallow on the next is being
 * told the product cannot count. The read-back line under the size questions was
 * the third of them until the captain's playtest of 5 September 2026 took the
 * read-back out of setting up.
 *
 * The comparison is made in centimetres, which is the unit both sides are held
 * in: `containers.depth_cm` on the space and `container_depth_min_cm` on the
 * curated record.
 */

/**
 * How far a container may fall short of a crop's stated minimum and still be
 * that depth.
 *
 * Not a tolerance on the garden, and not a margin for error. It is the width of
 * the two roundings that stand between the source and this comparison, and
 * without it the product refuses a bed for being the depth it was asked for.
 *
 * Every curated `container_depth_min_cm` is a whole inch from an extension
 * source, held in centimetres to one decimal place: NC State's twelve inches is
 * 30.48 and the record says 30.5, and its twenty-four inches is 60.96 and the
 * record says 61. Every depth it is checked against comes from `depthBands`,
 * which restates those same boundaries twice, as whole inches in one table and
 * as figures a gardener can judge by eye in the other, so the same twelve inches
 * is 30.48 in one table and 30 in the other, and the same twenty-four inches is
 * 60.96 in one and 60 in the other.
 *
 * The gap is therefore the widest of those roundings, which is the metric
 * table's sixty against the record's 61 and is one centimetre. Below it the two
 * numbers are one decision point written twice; above it the bed really is the
 * shallower thing. It was half a centimetre while twelve inches was the deepest
 * boundary either table carried, and a metric gardener describing a sixty
 * centimetre bed was refused the two crops that want twenty-four inches while an
 * imperial gardener describing the same bed was not.
 *
 * Across the whole curated catalogue and every figure the band tables can plan
 * with, widening it from half a centimetre to one changes exactly that one
 * comparison and no other; `depth.test.ts` holds that.
 */
export const DEPTH_ROUNDING_CM = 1;

/**
 * Whether soil this deep answers what the crop asked for.
 *
 * Equal passes, and always has: a crop that wants 30 cm and a bed that is 30 cm
 * is the bed that crop asked for. What is new is that a bed short of the minimum
 * by less than the rounding passes too, because that shortfall is an artefact of
 * how the two figures were written down rather than anything about the bed.
 *
 * @param minimumCm - The crop's `container_depth_min_cm`, or undefined where the
 *   record states none, which is the record declining to gate on depth at all.
 * @param depthCm - The container's usable rooting depth.
 * @returns True where the crop can be grown in soil that deep.
 */
export function depthSuffices(minimumCm: number | undefined, depthCm: number): boolean {
  return minimumCm === undefined || depthCm >= minimumCm - DEPTH_ROUNDING_CM;
}
