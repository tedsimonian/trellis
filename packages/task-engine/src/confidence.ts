import type { Confidence } from '@trellis/domain';
import { fieldConfidence, type CropRecord } from '@trellis/crop-schema/pure';

/**
 * What a justification's citation means, resolved against the record it cites.
 *
 * Plan section 7.6 states the rule in one line: a task built from a figure the
 * curator marked `low` is not built at all. Silence is safe and invention is
 * not, so an incomplete record ships without generating anything from the
 * incomplete part.
 *
 * This module is the one place that rule is expressed. `validate.ts` reads it to
 * refuse a candidate, and `sowing-confidence.ts` reads it to answer whether a
 * sowing task could ever be built for a crop, which is what stops onboarding
 * offering a crop the validator would then refuse to let anybody act on. Two
 * copies of this judgement is exactly the gap that bug walked in through, and it
 * is why the resolution lives here rather than beside either reader.
 */

/** A field group as this check reads it, which is its confidence and its overrides. */
type CitedGroup = Parameters<typeof fieldConfidence>[0];

/**
 * The field groups a justification may cite directly, by the name it cites them
 * under.
 *
 * A table rather than a switch, because every entry does the same thing with a
 * different group and a case ladder grew a branch per field group until the
 * complexity gate caught it. `greenhouse` and `stages` stay out of it: neither
 * carries its own provenance, so each needs its own resolution below.
 *
 * A lookup returning null is a group the record does not carry, which is `heat`
 * and `training`. That is a different answer from a name the table has never
 * heard of, and the two must not collapse: the first means the candidate cited
 * a group that is not there and `rejectForHeatProvenance` refuses it, and the
 * second means the path is not a field group at all. A pinch task cannot reach
 * that state, because the generator gates on the group and `training-path` in
 * the crop linter refuses a record that pinches without one.
 */
const CITED_GROUPS: Readonly<Record<string, (crop: CropRecord) => CitedGroup | null>> = {
  suitability: (crop) => crop.suitability,
  sowing: (crop) => crop.sowing,
  medium: (crop) => crop.medium,
  water: (crop) => crop.water,
  harvest: (crop) => crop.harvest,
  training: (crop) => crop.training,
  heat: (crop) => crop.heat,
};

/**
 * Resolves the field group a dotted justification path points at.
 *
 * @param crop - The curated record the path is read against.
 * @param path - The dotted path a justification cites.
 * @returns The group's effective confidence for that field, or null when the
 *          path names something the record does not have.
 */
function confidenceOfField(crop: CropRecord, path: string): Confidence | null {
  const [group = '', ...rest] = path.split('.');
  const field = rest.join('.');

  const cited = CITED_GROUPS[group]?.(crop);
  if (cited !== undefined) return cited === null ? null : fieldConfidence(cited, field);
  if (group === 'greenhouse') return greenhouseTargetConfidence(crop, rest);
  if (group === 'stages') return stageFieldConfidence(crop, field);
  return null;
}

/** The confidence of the greenhouse target row a dotted path's last segment names. */
function greenhouseTargetConfidence(crop: CropRecord, rest: readonly string[]): Confidence | null {
  const stageKey = rest[rest.length - 1];
  const target = crop.greenhouse.targets.find((row) => row.stage_key === stageKey);
  return target?.confidence ?? null;
}

/**
 * The confidence governing one stage field.
 *
 * A stage field inherits the confidence of the group that governs it.
 * `water_mm_per_week` on a stage is a water figure and is gated by the water
 * group, and a stage frost tolerance is gated by suitability.
 */
function stageFieldConfidence(crop: CropRecord, field: string): Confidence | null {
  if (field.endsWith('water_mm_per_week')) return fieldConfidence(crop.water, 'water_mm_per_week');
  if (field.endsWith('frost_tolerance_at_stage'))
    return fieldConfidence(crop.suitability, 'frost_tolerance');
  return crop.suitability.confidence;
}

/**
 * The first cited field this record has asked the product to stay silent about.
 *
 * The whole of the confidence gate, in the one shape both readers need. A
 * candidate carries the paths it actually rested on, so what comes back is the
 * field that silences it rather than a bibliography entry.
 *
 * @param crop - The curated record the paths are read against.
 * @param paths - The dotted paths a task would cite.
 * @returns The first path the record marks `low`, or null where none is.
 */
export function silencingField(crop: CropRecord, paths: readonly string[]): string | null {
  return paths.find((path) => confidenceOfField(crop, path) === 'low') ?? null;
}
