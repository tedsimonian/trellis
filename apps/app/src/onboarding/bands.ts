import { formatMeasurement, type UnitPreferences } from '@trellis/domain';

/**
 * The banded answers the size questions offer, and the figure each band means.
 *
 * **The vocabulary and the derivation live in `@trellis/domain`**, in
 * `container-size.ts`, and this module is the door onboarding and the Garden tab
 * reach them through. They moved there on 12 September 2026, when a container
 * started keeping the band it was answered as beside the figure that band means:
 * a figure is derived from an answer, so anything holding a container has to be
 * able to derive it again, and a table the app owned alone would put that beyond
 * every other reader. `bedVolumeLitres` has been re-exported here on that same
 * reasoning since the day it moved.
 *
 * **There is deliberately no way to read a band back off a figure.** It was
 * `bandHolding`, and the container's own settings screen used it to mark the
 * answer that stood. Recognising a band by the number it produces is guessing
 * provenance from a value: it is right only while the derivation never changes,
 * and the derivation changed on 12 September 2026. The band is stored now, so
 * the answer is read rather than recovered.
 */

export {
  bandById,
  bandLabel,
  bandNamed,
  bandsFor,
  depthBands,
  figureInUnit,
  figureOf,
  lengthBands,
  middleOf,
  sizeAnswerFor,
  unitOfAnswer,
  type Band,
  type SizeAnswer,
  type SizeDimension,
} from '@trellis/domain';

/** How deep a bed is stated in, which is the unit the schema holds. */
const CENTIMETRES = 'cm' as const;

/**
 * A length in centimetres, in the gardener's own units.
 *
 * Here rather than beside the sentence that reads it, because the module it was
 * written in is gone: it lived in `read-back.ts` until the captain's playtest of
 * 5 September 2026 cut the read-back out of setting up, and what keeps it shared
 * rather than local to `facts.ts` is that the readers outside setting up outlive
 * that module too. `navigation.tsx`, `garden/add-planting.ts` and
 * `garden/chosen-anyway.ts` each wrap it into the `depthOf` writer the shortlist
 * takes, which is what setting up's own calls build with it as well.
 *
 * @param centimetres - The figure, as the schema and the catalogue hold it.
 * @param units - The gardener's two settings.
 * @returns The length, with its unit.
 */
export function lengthIn(centimetres: number, units: UnitPreferences): string {
  return formatMeasurement({ value: centimetres, unit: CENTIMETRES }, units);
}

/**
 * How much a bed of these three dimensions holds, in litres.
 *
 * The multiplication lives in `@trellis/domain` beside its own inverse,
 * `bedGrowingAreaCm2`, which is what the derived plant count reads. Two halves
 * of one relation in two packages would drift, and the drift would surface as a
 * bed offered seed for the wrong number of plants rather than as anything either
 * file could see. It is re-exported here because this is the module onboarding
 * reads its figures from.
 */
export { bedVolumeLitres } from '@trellis/domain';
