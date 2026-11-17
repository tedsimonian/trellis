import {
  type ContainerDepthBand,
  type ContainerLengthBand,
  type ContainerType,
  type UnitSystem,
} from './generated/enums.js';
import { bedVolumeLitres, isPlot, type Container } from './garden.js';
import {
  formatMeasurement,
  MM_PER_CM,
  toMillimetres,
  type LengthMeasurement,
  type LengthUnit,
  type UnitPreferences,
} from './units.js';

const BAND_MIDPOINT_DIVISOR = 2;

export function middleOf(low: number, high: number): number {
  return (low + high) / BAND_MIDPOINT_DIVISOR;
}

const NOTHING_AT_ALL = 0;

export interface Band {
  readonly id: ContainerLengthBand | ContainerDepthBand;
  readonly from: LengthMeasurement;
  readonly to: LengthMeasurement | null;
}

export type SizeDimension = 'length' | 'width' | 'depth';

function centimetresOf(measurement: LengthMeasurement): number {
  return toMillimetres(measurement) / MM_PER_CM;
}

export function figureOf(band: Band): number {
  const low = centimetresOf(band.from);
  if (band.to === null) return low;
  return middleOf(low, centimetresOf(band.to));
}

export function bandLabel(
  band: Band,
  units: UnitPreferences,
  openLow: string,
  openHigh: string,
  joiner: string,
): string {
  const low = formatMeasurement(band.from, units);
  if (band.to === null) return `${openHigh} ${low}`;
  const high = formatMeasurement(band.to, units);
  if (band.from.value === NOTHING_AT_ALL) return `${openLow} ${high}`;
  return `${withoutSharedUnit(low, high)} ${joiner} ${high}`;
}

const FIGURE_AND_UNIT = 2;

function withoutSharedUnit(low: string, high: string): string {
  const lowWords = low.split(' ');
  const highWords = high.split(' ');
  const bothSimple = lowWords.length === FIGURE_AND_UNIT && highWords.length === FIGURE_AND_UNIT;
  return bothSimple && lowWords[1] === highWords[1] ? (lowWords[0] ?? low) : low;
}

function metres(value: number): LengthMeasurement {
  return { value, unit: 'm' };
}

function centimetres(value: number): LengthMeasurement {
  return { value, unit: 'cm' };
}

function feet(value: number): LengthMeasurement {
  return { value, unit: 'ft' };
}

function inches(value: number): LengthMeasurement {
  return { value, unit: 'in' };
}

export interface LengthBand extends Band {
  readonly id: ContainerLengthBand;
}

export interface DepthBand extends Band {
  readonly id: ContainerDepthBand;
}

export type BandTable<TBand extends Band> = readonly [TBand, ...TBand[]];

const LENGTH_BANDS: Readonly<Record<UnitSystem, BandTable<LengthBand>>> = {
  metric: [
    { id: 'under-1m', from: metres(NOTHING_AT_ALL), to: metres(1) },
    { id: '1m-2m', from: metres(1), to: metres(2) },
    { id: '2m-4m', from: metres(2), to: metres(4) },
    { id: 'over-4m', from: metres(4), to: null },
  ],
  imperial: [
    { id: 'under-3ft', from: feet(NOTHING_AT_ALL), to: feet(3) },
    { id: '3ft-6ft', from: feet(3), to: feet(6) },
    { id: '6ft-12ft', from: feet(6), to: feet(12) },
    { id: 'over-12ft', from: feet(12), to: null },
  ],
};

/** The imperial boundaries are the whole-inch depths NC State Extension's Table 18-1 publishes. */
const DEPTH_BANDS: Readonly<Record<UnitSystem, BandTable<DepthBand>>> = {
  metric: [
    { id: 'under-10cm', from: centimetres(NOTHING_AT_ALL), to: centimetres(10) },
    { id: '10cm-20cm', from: centimetres(10), to: centimetres(20) },
    { id: '20cm-30cm', from: centimetres(20), to: centimetres(30) },
    { id: '30cm-60cm', from: centimetres(30), to: centimetres(60) },
    { id: 'over-60cm', from: centimetres(60), to: null },
  ],
  imperial: [
    { id: 'under-4in', from: inches(NOTHING_AT_ALL), to: inches(4) },
    { id: '4in-8in', from: inches(4), to: inches(8) },
    { id: '8in-12in', from: inches(8), to: inches(12) },
    { id: '12in-24in', from: inches(12), to: inches(24) },
    { id: 'over-24in', from: inches(24), to: null },
  ],
};

const BOTH_SYSTEMS: readonly UnitSystem[] = ['metric', 'imperial'];

export function lengthBands(system: UnitSystem): BandTable<LengthBand> {
  return LENGTH_BANDS[system];
}

/**
 * Gives the depth bands of a unit system. The imperial boundaries are the whole-inch depths NC
 * State Extension's Table 18-1 publishes.
 */
export function depthBands(system: UnitSystem): BandTable<DepthBand> {
  return DEPTH_BANDS[system];
}

export function bandsFor(dimension: SizeDimension, system: UnitSystem): BandTable<Band> {
  return dimension === 'depth' ? depthBands(system) : lengthBands(system);
}

export function bandById<TBand extends Band>(bands: BandTable<TBand>, id: string): TBand {
  return bands.find((candidate) => candidate.id === id) ?? bands[0];
}

export function bandNamed(
  dimension: SizeDimension,
  id: ContainerLengthBand | ContainerDepthBand,
): Band {
  for (const system of BOTH_SYSTEMS) {
    const band = bandsFor(dimension, system).find((candidate) => candidate.id === id);
    if (band !== undefined) return band;
  }
  throw new Error(`No ${dimension} band is called ${id}.`);
}

const SIZE_DECIMALS = 1;

export function figureInUnit(cm: number, unit: LengthUnit): LengthMeasurement {
  const perUnit = centimetresOf({ value: 1, unit });
  return { value: Number((cm / perUnit).toFixed(SIZE_DECIMALS)), unit };
}

export function unitAsked(dimension: SizeDimension, system: UnitSystem): LengthUnit {
  return bandsFor(dimension, system)[0].from.unit;
}

export type SizeAnswer =
  | {
      readonly kind: 'band';
      readonly band: Band;
    }
  | {
      readonly kind: 'measured';
      readonly cm: number;
    };

interface StoredDimension {
  readonly cm: number | undefined;
  readonly band: ContainerLengthBand | ContainerDepthBand | undefined;
}

function storedDimension(container: Container, dimension: SizeDimension): StoredDimension {
  if (dimension === 'depth') return { cm: container.depth_cm, band: container.depth_band };
  if (dimension === 'length') return { cm: container.length_cm, band: container.length_band };
  return { cm: container.width_cm, band: container.width_band };
}

export function sizeAnswerFor(container: Container, dimension: SizeDimension): SizeAnswer | null {
  const { cm, band } = storedDimension(container, dimension);
  if (cm === undefined) return null;
  return band === undefined
    ? { kind: 'measured', cm }
    : { kind: 'band', band: bandNamed(dimension, band) };
}

export function figureFor(answer: SizeAnswer): number {
  return answer.kind === 'band' ? figureOf(answer.band) : answer.cm;
}

export function unitOfAnswer(
  answer: SizeAnswer,
  dimension: SizeDimension,
  system: UnitSystem,
): LengthUnit {
  return answer.kind === 'band' ? answer.band.from.unit : unitAsked(dimension, system);
}

export interface ContainerFigures {
  readonly depthCm: number | null;
  readonly lengthCm: number | null;
  readonly widthCm: number | null;
  readonly volumeL: number | null;
}

function statedFigure(container: Container, dimension: SizeDimension): number | null {
  const answer = sizeAnswerFor(container, dimension);
  return answer === null ? null : figureFor(answer);
}

function volumeOf(
  lengthCm: number | null,
  widthCm: number | null,
  depthCm: number | null,
): number | null {
  if (lengthCm === null || widthCm === null || depthCm === null) return null;
  return bedVolumeLitres(lengthCm, widthCm, depthCm);
}

export function figuresFrom(container: Container): ContainerFigures {
  const depthCm = statedFigure(container, 'depth');
  const lengthCm = statedFigure(container, 'length');
  const widthCm = statedFigure(container, 'width');
  const volumeL = volumeOf(lengthCm, widthCm, depthCm);
  return { depthCm, lengthCm, widthCm, volumeL };
}

function sideFigures(figures: ContainerFigures): Partial<Container> {
  return {
    ...(figures.lengthCm === null ? {} : { length_cm: figures.lengthCm }),
    ...(figures.widthCm === null ? {} : { width_cm: figures.widthCm }),
  };
}

export function redrawn(container: Container): Container {
  const figures = figuresFrom(container);
  return {
    ...container,
    ...(figures.depthCm === null ? {} : { depth_cm: figures.depthCm }),
    ...sideFigures(figures),
    ...(figures.volumeL === null ? {} : { volume_l: figures.volumeL }),
  };
}

export const PLANTER_SIZES = ['small', 'medium', 'large'] as const;

export type PlanterSize = (typeof PLANTER_SIZES)[number];

export const USUAL_PLANTER_SIZE: PlanterSize = 'medium';

const PLANTER_ACROSS_CM: Readonly<Record<PlanterSize, number>> = {
  small: 25,
  medium: 40,
  large: 60,
};

export function planterAcrossCm(size: PlanterSize): number {
  return PLANTER_ACROSS_CM[size];
}

export function planterSizeOf(container: Container): PlanterSize | null {
  if (isPlot(container.kind)) return null;
  const { length_cm, width_cm } = container;
  return (
    PLANTER_SIZES.find((size) => {
      const sides = planterSides(size, container.type);
      return sides.length_cm === length_cm && sides.width_cm === width_cm;
    }) ?? null
  );
}

const SIDE_TENTHS = 10;

function sideOfSquareAsBigAsCircle(acrossCm: number): number {
  return Math.round(((acrossCm * Math.sqrt(Math.PI)) / 2) * SIDE_TENTHS) / SIDE_TENTHS;
}

function sideCm(size: PlanterSize, type: ContainerType | null | undefined): number {
  const across = PLANTER_ACROSS_CM[size];
  return type === 'tray' ? across : sideOfSquareAsBigAsCircle(across);
}

export function planterSides(
  size: PlanterSize,
  type: ContainerType | null | undefined,
): {
  readonly length_cm: number;
  readonly width_cm: number;
} {
  const side = sideCm(size, type);
  return { length_cm: side, width_cm: side };
}
