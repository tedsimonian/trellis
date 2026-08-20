import {
  SUPPLY_KIND_VALUES,
  readinessMarkFor,
  type GardenSpace,
  type Planting,
  type SupplyKind,
  type TaskCandidate,
} from '@trellis/domain';

/**
 * What one acquisition job is about, and which plants it speaks for.
 *
 * The acquisition family raises one job per crop's seed and one per container's
 * fill rather than one per plant, which is the grouping the design system's
 * container readiness card draws. That grouping was stated only inside the rule
 * that builds the needs, so nothing outside the engine could answer the question
 * the other way round: given a job the gardener has just dealt with, which
 * plants did it cover. Without that answer, marking the plant the job happened
 * to name left every other plant of the same crop still asking, and the job came
 * straight back.
 *
 * So the key is written once here and read twice: by `acquire.ts`, which groups
 * the needs, and by the app, which marks what a completed job settled. Two
 * spellings of one grouping rule is how the job the gardener closed and the job
 * the engine raises again come to be different jobs.
 *
 * Pure, and it reads nothing but the planting and the space it stands in.
 */

/** The stem every acquisition rule identifier is built on. */
const ACQUIRE_RULE_STEM = 'acquire';

/**
 * The rule identifier the acquisition family emits one supply under.
 *
 * @param supply - The kind of thing being got hold of.
 * @returns The identifier, which is what the candidate carries.
 */
export function acquireRuleId(supply: SupplyKind): string {
  return `${ACQUIRE_RULE_STEM}.${supply}`;
}

/**
 * Every acquisition rule identifier, against the supply that produced it.
 *
 * Built from `acquireRuleId` rather than written out, so the reader below cannot
 * drift from the writer above: adding a supply to `data/enums/supply_kind.yaml`
 * adds its identifier here on the same pass. That is what makes reading the
 * supply back off a candidate a lookup rather than a parse, and a parse is what
 * stops working the day the identifier changes shape.
 */
const SUPPLY_BY_RULE_ID: Readonly<Record<string, SupplyKind>> = Object.fromEntries(
  SUPPLY_KIND_VALUES.map((supply) => [acquireRuleId(supply), supply]),
);

/**
 * The supply one job is about, or null where the job is not an acquisition.
 *
 * @param candidate - A candidate or a written task.
 * @returns The supply, or null.
 */
export function supplyAcquiredBy(candidate: Pick<TaskCandidate, 'rule_id'>): SupplyKind | null {
  return SUPPLY_BY_RULE_ID[candidate.rule_id] ?? null;
}

/**
 * What one acquisition job is about: the container for a fill, the crop for
 * everything else.
 *
 * A gardener buys a crop's seed once however many sowings of it are planned, and
 * fills a bed once however many crops stand in it. Both halves of that are here,
 * because they are one question asked of two different columns.
 *
 * @param planting - The plant.
 * @param supply - The kind of thing being got hold of.
 * @returns The key plantings sharing one job share.
 */
export function supplyGroupKey(planting: Planting, supply: SupplyKind): string {
  return supply === 'growing_medium' ? planting.container_id : planting.crop_slug;
}

/**
 * Whether a plant that begins this way could want this supply at all.
 *
 * A plant somebody else raised needs no seed, and a plant grown from seed is not
 * a plant anybody buys. `plantings.source` is what says which, and it is the one
 * gate that is a property of the beginning rather than of the crop or of the
 * garden.
 *
 * @param planting - The plant.
 * @param supply - The kind of thing being got hold of.
 * @returns Whether the beginning admits it.
 */
function beginningWants(planting: Planting, supply: SupplyKind): boolean {
  if (supply === 'seed') return planting.source === 'seed';
  if (supply === 'plant') return planting.source === 'seedling';
  return true;
}

/**
 * A plant that still has to be started, and whose gardener has not said they are
 * stocked.
 *
 * The whole gate the acquisition rule applies per plant, in one place, so the
 * rule that raises a job and the reader that works out what a job covered agree
 * about which plants are in it.
 *
 * @param planting - The plant.
 * @param supply - The kind of thing being got hold of.
 * @returns Whether a job for it is still outstanding.
 */
export function wantsSupply(planting: Planting, supply: SupplyKind): boolean {
  return (
    planting.status === 'planned' &&
    beginningWants(planting, supply) &&
    readinessMarkFor(planting, supply) !== 'have_it'
  );
}

/**
 * Every plant one acquisition job speaks for.
 *
 * The job names one plant, which is the one whose date it was worked out
 * against. What it is about is the crop's seed or the container's fill, so the
 * plants it settles are every plant in the space sharing that key. Marking only
 * the named one is what left a job the gardener had satisfied raising itself
 * again the next morning on behalf of the plant beside it.
 *
 * Plants already in the ground are left out, for the reason `wantsSupply` leaves
 * them out: the job was never about them.
 *
 * @param space - The space the job belongs to.
 * @param plantingId - The plant the job names.
 * @param supply - The kind of thing being got hold of.
 * @returns The plants, which is at least the named one where it is still planned.
 */
export function plantingsCoveredBy(
  space: GardenSpace,
  plantingId: string,
  supply: SupplyKind,
): readonly Planting[] {
  const named = space.plantings.find((one) => one.id === plantingId);
  if (named === undefined) return [];
  const key = supplyGroupKey(named, supply);
  return space.plantings.filter(
    (one) =>
      one.status === 'planned' &&
      beginningWants(one, supply) &&
      supplyGroupKey(one, supply) === key,
  );
}
