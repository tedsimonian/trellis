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
  type GardenSpace,
  type PlanterSize,
  type Planting,
  type ReadinessMark,
  type UnitPreferences,
} from '@trellis/domain';

import { FILL, GROWS_IN, NOTHING_CURATED, SPACING, spacingLine, supportForEachPlant } from './copy';
import { orList } from '../copy';
import {
  aboutDeep,
  orBigger,
  planterChosenLabel,
  PLANTER_SIZE_NAME,
} from '../setup/onboarding-copy';
import { andList, sentenceCase } from '../../model/words';

const KINDS_ON_THE_CLOSED_LINE = 2;

const NO_SUPPORT = 'none';

export interface SpecBlock {
  readonly heading: string;
  readonly body: string;
}

export interface ContainerSpec {
  readonly plantingId: string;
  readonly cropName: string;
  readonly summary: string;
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

function sizeLine(crop: CropRecord, units: UnitPreferences): string | null {
  const volume = crop.suitability.container_volume_min_l;
  if (volume === undefined) return null;
  const floor = crop.suitability.container_depth_min_cm;
  const depth = floor === undefined ? DEPTH_WHEN_NOT_STATED_CM : setupDepthCm(floor, units);
  const size = planterSizeHolding(volume, depth);
  return size === 'large' ? PLANTER_SIZE_NAME[size] : orBigger(PLANTER_SIZE_NAME[size]);
}

function summaryOf(crop: CropRecord, container: Container, units: UnitPreferences): string {
  const chosen = planterSizeOf(container);
  if (chosen !== null) return planterChosenLabel(chosen, units);
  const kinds = crop.suitability.container_kinds
    .slice(0, KINDS_ON_THE_CLOSED_LINE)
    .map((kind) => CONTAINER_KIND_NAMES[kind]);
  const floors = [
    depthLine(crop.suitability.container_depth_min_cm, units),
    sizeLine(crop, units),
  ].filter((part) => part !== null);
  return [sentenceCase(orList(kinds)), ...floors].join(' · ');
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
  return {
    plantingId: planting.id,
    cropName: crop.common_name,
    summary: summaryOf(crop, container, units),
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
