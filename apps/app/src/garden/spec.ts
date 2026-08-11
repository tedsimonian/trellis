import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  CONTAINER_KIND_NAMES,
  GROWING_MEDIUM_NAMES,
  mediaForContainer,
  readinessMarkFor,
  type Container,
  type ContainerKind,
  type GardenSpace,
  type LeafTone,
  type Measurement,
  type PlantArchetype,
  type Planting,
  type ReadinessMark,
  type UnitPreferences,
} from '@trellis/domain';

import {
  FILL,
  MATERIAL,
  NOTHING_CURATED,
  SHOW_THE_REASON,
  SPACING,
  WHY,
  andList,
  containerFloors,
  orList,
  sentenceCase,
  showTheReasonLabel,
  spacingLine,
} from './copy';
import type { SupplyMarks } from './marks';

/**
 * The container spec card, as content rather than as drawing.
 *
 * One card per plant, and its real job is the mark. A specification nobody has
 * confirmed is a document; a specification with a have-or-need mark against it
 * is a job, which is why the control at the foot of the list counts what is
 * outstanding instead of saying continue.
 *
 * Every figure on the card is read and never chosen. Each line maps to one field
 * of one curated crop record, and each record carries the tier one extension
 * source behind it, which is what makes the reason block possible at all: it is
 * a citation rather than a rationalisation written afterwards.
 */

/** How many kinds of container the closed line names before the material block takes over. */
const KINDS_ON_THE_CLOSED_LINE = 2;

/** The value `support_required` takes when the crop stands up on its own. */
const NO_SUPPORT = 'none';

/** The one container kind that is not a container, and so has no size to ask about. */
const NOT_A_CONTAINER: ContainerKind = 'ground';

/** One block behind the disclosure. Always drawn, even with nothing to say. */
export interface SpecBlock {
  readonly heading: string;
  readonly body: string;
}

/** One plant's specification. */
export interface ContainerSpec {
  readonly plantingId: string;
  readonly cropName: string;
  readonly archetype: PlantArchetype;
  /** The step of the earth palette's leaf ramp this crop's foliage sits on. */
  readonly leaf: LeafTone;
  /** The colour of the part that is harvested, as the record's own hex. */
  readonly cropPart: string;
  /** The one line the card carries closed: what kind of thing, and how big. */
  readonly summary: string;
  /** What the gardener has said about owning it. */
  readonly mark: ReadinessMark;
  /** What the disclosure asks closed, which names the container it is asking about. */
  readonly reasonLabel: string;
  /** Material, fill, spacing and the reason, in that order, always all four. */
  readonly blocks: readonly SpecBlock[];
}

/** A length the record states in centimetres, or null where it states none. */
function centimetres(value: number | undefined): Measurement | null {
  return value === undefined ? null : { value, unit: 'cm' };
}

/** A volume the record states in litres, or null where it states none. */
function litres(value: number | undefined): Measurement | null {
  return value === undefined ? null : { value, unit: 'l' };
}

/**
 * The one line the card carries closed.
 *
 * A specification rather than a description: a gardener standing in a shed can
 * hold "a pot, at least 30 cm deep" in their head while they look at what they
 * own, and "a large, deep container with good drainage" cannot be checked
 * against anything. The closed line names the first two kinds the crop allows
 * and the material block below carries the whole allow-list, which is the same
 * split the design system draws between the two states of the card.
 */
function summaryOf(crop: CropRecord, units: UnitPreferences): string {
  const kinds = crop.suitability.container_kinds
    .slice(0, KINDS_ON_THE_CLOSED_LINE)
    .map((kind) => CONTAINER_KIND_NAMES[kind]);
  const floors = containerFloors(
    centimetres(crop.suitability.container_depth_min_cm),
    litres(crop.suitability.container_volume_min_l),
    units,
  );
  const thing = sentenceCase(orList(kinds));
  return floors === null ? `${thing}.` : `${thing}, ${floors}.`;
}

/**
 * What the plant can be grown in, with the support it needs folded in.
 *
 * The stake is part of what has to be in the ground on the day rather than a
 * later job, so it belongs on the same line as the container and not on one of
 * its own. A kind the crop does not allow is never offered, and the reason it is
 * excluded is the enumeration's own.
 */
function materialBlock(crop: CropRecord): SpecBlock {
  const kinds = crop.suitability.container_kinds.map((kind) => CONTAINER_KIND_NAMES[kind]);
  const support = crop.suitability.support_required;
  const parts = [orList(kinds)];
  if (support !== NO_SUPPORT) parts.push(`a ${support} for each plant`);
  return { heading: MATERIAL, body: `${sentenceCase(andList(parts))}.` };
}

/**
 * What goes in it, which is the question that kills plants.
 *
 * The container is one question and the fill is another: a gardener who fills a
 * pot with garden soil loses the crop to compaction. What a kind of container
 * may hold is a property of the container, and what the crop tolerates is on its
 * record, so the answer is the overlap of the two.
 */
function fillBlock(crop: CropRecord, container: Container): SpecBlock {
  const media = mediaForContainer(container.kind, crop.medium.media).map(
    (medium) => GROWING_MEDIUM_NAMES[medium],
  );
  const body = media.length === 0 ? NOTHING_CURATED : `${sentenceCase(orList(media))}.`;
  return { heading: FILL, body };
}

/**
 * What the disclosure asks, which names the container the question is about.
 *
 * The kind comes off the container the gardener actually planted into rather
 * than off the crop's allow-list, because the question is about the thing in
 * front of them.
 */
function reasonLabelFor(container: Container): string {
  if (container.kind === NOT_A_CONTAINER) return SHOW_THE_REASON;
  return showTheReasonLabel(CONTAINER_KIND_NAMES[container.kind]);
}

/**
 * How far apart the plants stand, as the record's own range.
 *
 * `spacing_in_row_cm` and not `sow_spacing_cm`. The container spec card asks
 * what the bed has to hold, which is the standing spacing; how far apart the
 * seed goes is a sowing instruction and belongs to the task detail card.
 */
function spacingBlock(crop: CropRecord, units: UnitPreferences): SpecBlock {
  const spacing = crop.sowing.spacing_in_row_cm;
  if (spacing === undefined) return { heading: SPACING, body: NOTHING_CURATED };
  return {
    heading: SPACING,
    body: spacingLine(
      { value: spacing.min, unit: 'cm' },
      { value: spacing.max, unit: 'cm' },
      units,
    ),
  };
}

/**
 * Where the figures came from.
 *
 * Publisher, the part of the document the curator read, and the reading they
 * took. Where two sources disagreed, the record's own conflict note says so and
 * it goes here, because that is the sentence that stops the range looking like
 * indecision.
 */
function whyBlock(crop: CropRecord): SpecBlock {
  const cited = crop.suitability.sources.map((source) => `${source.publisher}: ${source.locator}.`);
  const conflicts = crop.suitability.conflicts.map((conflict) => conflict.note);
  return { heading: WHY, body: [...cited, ...conflicts].join(' ') };
}

/**
 * One planting's card.
 *
 * @param planting - The planting.
 * @param crop - The curated record behind it.
 * @param container - The container it is in, which decides what the fill can be.
 * @param units - The gardener's two unit settings.
 * @param mark - What the gardener has said about owning it.
 * @returns The card's content.
 */
function specOf(
  planting: Planting,
  crop: CropRecord,
  container: Container,
  units: UnitPreferences,
  mark: ReadinessMark,
): ContainerSpec {
  return {
    plantingId: planting.id,
    cropName: crop.common_name,
    archetype: crop.appearance.archetype,
    leaf: crop.appearance.leaf,
    cropPart: crop.appearance.crop_part,
    summary: summaryOf(crop, units),
    mark,
    reasonLabel: reasonLabelFor(container),
    blocks: [
      materialBlock(crop),
      fillBlock(crop, container),
      spacingBlock(crop, units),
      whyBlock(crop),
    ],
  };
}

/**
 * One card per planting in a space, in the order the gardener added them.
 *
 * @param space - The space.
 * @param crops - The curated records, keyed by slug.
 * @param units - The gardener's two unit settings.
 * @param marks - What the gardener has said on this device, which outranks the record.
 * @returns The cards.
 */
export function containerSpecs(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  units: UnitPreferences,
  marks: SupplyMarks,
): readonly ContainerSpec[] {
  const containers = new Map(space.containers.map((container) => [container.id, container]));
  const specs: ContainerSpec[] = [];
  for (const planting of space.plantings) {
    const crop = crops.get(planting.crop_slug);
    const container = containers.get(planting.container_id);
    if (crop === undefined || container === undefined) continue;
    const mark = marks[planting.id] ?? readinessMarkFor(planting, 'container');
    specs.push(specOf(planting, crop, container, units, mark));
  }
  return specs;
}

/**
 * How many of these are not sorted.
 *
 * Every mark that is not have it, so the two answers that mean "not sorted" are
 * counted the same way: unknown is not the same as fine, and pretending
 * otherwise would be the product inventing what the gardener told it.
 *
 * @param specs - The cards on the screen.
 * @returns The count.
 */
export function outstandingCount(specs: readonly ContainerSpec[]): number {
  return specs.filter((spec) => spec.mark !== 'have_it').length;
}
