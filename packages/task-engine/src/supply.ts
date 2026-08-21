import {
  SUPPLY_KIND_VALUES,
  readinessMarkFor,
  type GardenSpace,
  type Planting,
  type SupplyKind,
  type TaskCandidate,
  type TaskFamily,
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
 * Whether answering this job is what puts this plant in the garden.
 *
 * Exported because the move below is not the only reader: the device's own fold
 * skips a plant whose mark already stands, and it has to keep a plant that mark
 * has never started. Three facts, stated once: the job has to be about the
 * plants themselves, the plant has to be one nobody has started, and its
 * beginning has to be one a bought plant can have. `beginningWants` is the same
 * reader `wantsSupply` and `plantingsCoveredBy` use, rather than a second
 * spelling of what `plantings.source` means.
 *
 * The mark is deliberately not consulted, and that is what makes it safe for
 * both readers. The fold writes the mark and this move in one pass, so a reading
 * that refused a plant already marked would refuse it on the strength of the
 * answer being folded; and a garden that carries the mark with the plant still
 * chosen is one an older build wrote, which is exactly the garden this has to
 * rescue.
 *
 * @param planting - The plant.
 * @param supply - The kind of thing the answered job was about.
 * @returns Whether this answer starts it.
 */
export function acquiringStarts(planting: Planting, supply: SupplyKind): boolean {
  return supply === 'plant' && planting.status === 'planned' && beginningWants(planting, supply);
}

/**
 * One plant, in the garden on the day the job that fetched it says it arrived.
 *
 * The bought half of the event `plantingAfterSowing` handles for a seed.
 * `data/enums/planting_status.yaml` states the lifecycle in two halves: a
 * planting is `planned` while the gardener has chosen a crop and a space and
 * nothing is growing, and `active` once it is, which is the state sixteen of the
 * nineteen rules are gated on. A seed crosses when its sowing job is answered.
 * A plant somebody else raised is offered no sowing job at all, because both
 * sowing rules are gated on `source === 'seed'`, so nothing crossed it: a
 * gardener who went out and bought a courgette had bought a plant the product
 * would never mention again. Measured at 223 days of silence on
 * `data/fixtures/minneapolis-bought-plants.yaml`, with no card, no held reason
 * and no rejection anywhere in it.
 *
 * **Getting the plants is what starts them, and this family's own dates already
 * said so.** `plantNeeds` in `acquire.ts` dates the job against the day the
 * hardening-off run opens rather than the day the plant goes into the ground,
 * expressly so the gardener cannot buy a plant and set it straight out. And
 * `FAMILIES_FUNDED_BY_SUPPLY` says what a bought plant pays for: `harden_off`
 * and `transplant`, both of which are gated on `active`. So a plant standing in
 * the gardener's yard and still `planned` is a plant the whole family was dated
 * for and none of it can reach.
 *
 * **The stage is left exactly where it is**, which is where `startingStageFor`
 * parked it. Sowing and germination have already happened to a bought plant and
 * nothing in this product is going to ask the gardener to do them again, so what
 * crosses is the status and the two dates and never the spelling of the key.
 * `stage_entered_on` moves with `started_on` because the day the gardener chose
 * the crop says nothing about the plant that arrived weeks later, and every
 * `elapsed_days` gate down the rest of the spine counts from it.
 *
 * **It is derived rather than accumulated.** The status is the whole of the
 * idempotence, exactly as it is for `plantingAfterSowing`: a plant that has
 * already crossed is no longer `planned`, so replaying a whole answer log moves
 * nothing twice.
 *
 * Both the device and the season simulator fold an answer through this, because
 * two folds would be two answers to what bringing a plant home means.
 *
 * @param planting - The planting as it stands.
 * @param supply - The kind of thing the answered job was about.
 * @param on - The day the gardener says they got it, as `YYYY-MM-DD`.
 * @returns The planting, in the garden, or exactly as it was.
 */
export function plantingAfterAcquiring(
  planting: Planting,
  supply: SupplyKind,
  on: string,
): Planting {
  if (!acquiringStarts(planting, supply)) return planting;
  return { ...planting, status: 'active', started_on: on, stage_entered_on: on };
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

/**
 * The work each supply pays for.
 *
 * Stated as a table rather than left to rule order, because rule order is a
 * fact about this file's neighbours and this is a fact about gardening: a
 * sowing spends seed and it spends whatever the container is filled with, and
 * neither of those is something the gardener can be assumed to have. Reading
 * the relationship off generation sequence instead is how the day came to hold
 * three sowings and none of the three shopping trips that pay for them.
 *
 * Keyed on the supply, so adding one to `data/enums/supply_kind.yaml` fails to
 * typecheck until somebody has said what it is for. A family appears here only
 * where the job cannot honestly be done without the thing: a stake is not
 * needed to sow a tomato, so `support` funds the job that drives the stake in
 * and nothing else, and no acquisition funds a harvest.
 *
 * `container` names the same work its fill does, because a container is the
 * thing the fill goes in. No rule raises that supply yet; the row is what the
 * rule will read on the day one does.
 */
const FAMILIES_FUNDED_BY_SUPPLY: Readonly<Record<SupplyKind, readonly TaskFamily[]>> = {
  seed: ['sow.direct', 'sow.indoor', 'sow.succession'],
  plant: ['harden_off', 'transplant'],
  growing_medium: ['sow.direct', 'sow.indoor', 'sow.succession', 'pot_on', 'transplant'],
  container: ['sow.direct', 'sow.indoor', 'sow.succession', 'pot_on', 'transplant'],
  support: ['support'],
};

/** An acquisition read back as what it is about and the plant it names. */
interface Acquisition {
  readonly supply: SupplyKind;
  readonly plantingId: string;
}

/**
 * One candidate read back as an acquisition, or null where it is not one.
 *
 * @param candidate - A candidate or a written task.
 * @returns What it is about and the plant it names, or null.
 */
function acquisitionIn(
  candidate: Pick<TaskCandidate, 'rule_id' | 'planting_id'>,
): Acquisition | null {
  const supply = supplyAcquiredBy(candidate);
  if (supply === null) return null;
  if (candidate.planting_id === null) return null;
  return { supply, plantingId: candidate.planting_id };
}

/**
 * Whether one job pays for another.
 *
 * True when the first is an acquisition, the second is work that acquisition's
 * table above says the thing is needed for, and the second is about a plant the
 * first speaks for. The last of those three is `plantingsCoveredBy`, which is
 * already the one spelling of which plants one job settles, so the job that
 * funds a sowing and the job a gardener closes to settle it cannot be different
 * jobs.
 *
 * Only an acquisition funds anything, and nothing funds an acquisition. That is
 * what makes the ordering it drives a line rather than a knot: two jobs can
 * never each be waiting on the other.
 *
 * @param space - The space both jobs belong to.
 * @param funder - The job that might be paying.
 * @param job - The job that might be paid for.
 * @returns Whether the first has to be released no later than the second.
 */
export function fundsJob(
  space: GardenSpace,
  funder: Pick<TaskCandidate, 'rule_id' | 'planting_id'>,
  job: Pick<TaskCandidate, 'planting_id' | 'family'>,
): boolean {
  const acquisition = acquisitionIn(funder);
  if (acquisition === null) return false;
  if (!FAMILIES_FUNDED_BY_SUPPLY[acquisition.supply].includes(job.family)) return false;
  return plantingsCoveredBy(space, acquisition.plantingId, acquisition.supply).some(
    (one) => one.id === job.planting_id,
  );
}
