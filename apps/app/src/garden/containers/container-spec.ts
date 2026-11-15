import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  CONTAINER_KIND_NAMES,
  GROWING_MEDIUM_NAMES,
  depthBands,
  figureOf,
  formatMeasurement,
  mediaForContainer,
  PLANTER_SIZES,
  planterAcrossCm,
  planterSizeOf,
  readinessMarkFor,
  type Container,
  type ContainerKind,
  type GardenSpace,
  type PlanterSize,
  type Planting,
  type ReadinessMark,
  type UnitPreferences,
} from '@trellis/domain';

import { FILL, GROWS_IN, NOTHING_CURATED, SPACING, spacingLine, supportForEachPlant } from './copy';
import { orList } from '../copy';
import { aboutDeep, orBigger, planterSizeLabel, PLANTER_SIZE_NAME } from '../setup/onboarding-copy';
import { andList, sentenceCase } from '../../model/words';

const KINDS_ON_THE_CLOSED_LINE = 2;

const NO_SUPPORT = 'none';

export interface SpecBlock {
  readonly heading: string;
  readonly body: string;
}

export interface NeedFloor {
  readonly kinds: readonly ContainerKind[];
  readonly depthCm: number | undefined;
  readonly volumeL: number | undefined;
}

export interface ContainerSpec {
  readonly plantingId: string;
  readonly cropName: string;
  readonly containerId: string;
  readonly containerLabel: string;
  readonly size: string | null;
  readonly need: string | null;
  readonly floor: NeedFloor;
  readonly mark: ReadinessMark;
  readonly blocks: readonly SpecBlock[];
}

export function setupDepthCm(floorCm: number, units: UnitPreferences): number {
  const figures = depthBands(units.length).map(figureOf);
  return figures.find((figure) => figure >= floorCm) ?? Math.max(...figures);
}

function depthLine(floorCm: number | undefined, units: UnitPreferences): string | null {
  if (floorCm === undefined) return null;
  return aboutDeep(formatMeasurement({ value: setupDepthCm(floorCm, units), unit: 'cm' }, units));
}

const LITRES_PER_CUBIC_CM = 0.001;

const DEPTH_WHEN_NOT_STATED_CM = 20;

function planterSizeHolding(volumeL: number, depthCm: number): PlanterSize {
  const fits = PLANTER_SIZES.find((size) => {
    const radiusCm = planterAcrossCm(size) / 2;
    return Math.PI * radiusCm * radiusCm * depthCm * LITRES_PER_CUBIC_CM >= volumeL;
  });
  return fits ?? PLANTER_SIZES[PLANTER_SIZES.length - 1] ?? 'large';
}

function sizeLine(floor: NeedFloor, units: UnitPreferences): string | null {
  if (floor.volumeL === undefined) return null;
  const depth =
    floor.depthCm === undefined ? DEPTH_WHEN_NOT_STATED_CM : setupDepthCm(floor.depthCm, units);
  const size = planterSizeHolding(floor.volumeL, depth);
  return size === 'large' ? PLANTER_SIZE_NAME[size] : orBigger(PLANTER_SIZE_NAME[size]);
}

function floorOf(crop: CropRecord): NeedFloor {
  return {
    kinds: crop.suitability.container_kinds,
    depthCm: crop.suitability.container_depth_min_cm,
    volumeL: crop.suitability.container_volume_min_l,
  };
}

function deeperOf(left: number | undefined, right: number | undefined): number | undefined {
  if (left === undefined) return right;
  if (right === undefined) return left;
  return Math.max(left, right);
}

function sharedFloor(left: NeedFloor, right: NeedFloor): NeedFloor {
  return {
    kinds: left.kinds.filter((kind) => right.kinds.includes(kind)),
    depthCm: deeperOf(left.depthCm, right.depthCm),
    volumeL: deeperOf(left.volumeL, right.volumeL),
  };
}

function needOf(floor: NeedFloor, units: UnitPreferences): string {
  const kinds = floor.kinds
    .slice(0, KINDS_ON_THE_CLOSED_LINE)
    .map((kind) => CONTAINER_KIND_NAMES[kind]);
  return [
    kinds.length === 0 ? null : sentenceCase(orList(kinds)),
    depthLine(floor.depthCm, units),
    sizeLine(floor, units),
  ]
    .filter((part) => part !== null)
    .join(' · ');
}

function growsInBlock(crop: CropRecord): SpecBlock {
  const kinds = crop.suitability.container_kinds.map((kind) => CONTAINER_KIND_NAMES[kind]);
  const support = crop.suitability.support_required;
  const parts = [orList(kinds)];
  if (support !== NO_SUPPORT) parts.push(supportForEachPlant(support));
  return { heading: GROWS_IN, body: `${sentenceCase(andList(parts))}.` };
}

function fillBlock(crop: CropRecord, container: Container): SpecBlock {
  const media = mediaForContainer(container.kind, crop.medium.media).map(
    (medium) => GROWING_MEDIUM_NAMES[medium],
  );
  const body = media.length === 0 ? NOTHING_CURATED : `${sentenceCase(orList(media))}.`;
  return { heading: FILL, body };
}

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

function specOf(
  planting: Planting,
  crop: CropRecord,
  container: Container,
  units: UnitPreferences,
  mark: ReadinessMark,
): ContainerSpec {
  const chosen = planterSizeOf(container);
  return {
    plantingId: planting.id,
    cropName: crop.common_name,
    containerId: container.id,
    containerLabel: container.label,
    size: chosen === null ? null : planterSizeLabel(chosen, units),
    need: chosen === null ? needOf(floorOf(crop), units) : null,
    floor: floorOf(crop),
    mark,
    blocks: [growsInBlock(crop), fillBlock(crop, container), spacingBlock(crop, units)],
  };
}

export function containerSpecs(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  units: UnitPreferences,
): readonly ContainerSpec[] {
  const containers = new Map(space.containers.map((container) => [container.id, container]));
  const specs: ContainerSpec[] = [];
  for (const planting of space.plantings) {
    const crop = crops.get(planting.crop_slug);
    const container = containers.get(planting.container_id);
    if (crop === undefined || container === undefined) continue;
    specs.push(specOf(planting, crop, container, units, readinessMarkFor(planting, 'container')));
  }
  return specs;
}

export function outstandingCount(specs: readonly ContainerSpec[]): number {
  return specs.filter((spec) => spec.mark !== 'have_it').length;
}

export function unansweredCount(specs: readonly ContainerSpec[]): number {
  return specs.filter((spec) => spec.mark === 'not_said').length;
}

export interface ContainerRow {
  readonly containerId: string;
  readonly label: string;
  readonly summary: string;
  readonly mark: ReadinessMark | null;
  readonly plantingIds: readonly string[];
  readonly plants: readonly ContainerSpec[];
}

function sharedMark(specs: readonly ContainerSpec[]): ReadinessMark | null {
  const marks = new Set(specs.map((spec) => spec.mark));
  if (marks.has('not_said')) return 'not_said';
  return marks.size === 1 ? ([...marks][0] ?? null) : null;
}

function rowOf(specs: readonly ContainerSpec[], units: UnitPreferences): ContainerRow | null {
  const first = specs[0];
  if (first === undefined) return null;
  const names = [...new Set(specs.map((spec) => spec.cropName.toLowerCase()))];
  const size = first.size ?? needOf(specs.map((spec) => spec.floor).reduce(sharedFloor), units);
  const summary = [size, `for ${andList(names)}`].filter((part) => part.length > 0).join(' · ');
  return {
    containerId: first.containerId,
    label: first.containerLabel,
    summary,
    mark: sharedMark(specs),
    plantingIds: specs.map((spec) => spec.plantingId),
    plants: specs,
  };
}

export function containerRows(
  specs: readonly ContainerSpec[],
  units: UnitPreferences,
): readonly ContainerRow[] {
  const byContainer = new Map<string, ContainerSpec[]>();
  for (const spec of specs) {
    byContainer.set(spec.containerId, [...(byContainer.get(spec.containerId) ?? []), spec]);
  }
  return [...byContainer.values()].flatMap((group) => rowOf(group, units) ?? []);
}

export function unansweredRowCount(rows: readonly ContainerRow[]): number {
  return rows.filter((row) => row.mark === 'not_said').length;
}
