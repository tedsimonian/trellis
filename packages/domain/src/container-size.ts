import {
  containerDepthBandSchema,
  containerLengthBandSchema,
  type ContainerDepthBand,
  type ContainerLengthBand,
  type UnitSystem,
} from './generated/enums.js';
import { bedVolumeLitres, type Container } from './garden.js';
import {
  formatMeasurement,
  type Measurement,
  type MeasurementUnit,
  type UnitPreferences,
} from './units.js';

const MM_PER_CM = 10;

const MM_PER_M = 1000;

const MM_PER_INCH = 25.4;

const INCHES_PER_FOOT = 12;

const BAND_MIDPOINT_DIVISOR = 2;

export function middleOf(low: number, high: number): number {
  return (low + high) / BAND_MIDPOINT_DIVISOR;
}

const NOTHING_AT_ALL = 0;

export interface Band {
  readonly id: ContainerLengthBand | ContainerDepthBand;
  readonly from: Measurement;
  readonly to: Measurement | null;
}

export type SizeDimension = 'length' | 'width' | 'depth';

function centimetresOf(measurement: Measurement): number {
  const millimetres =
    measurement.unit === 'm'
      ? measurement.value * MM_PER_M
      : measurement.unit === 'ft'
        ? measurement.value * MM_PER_INCH * INCHES_PER_FOOT
        : measurement.unit === 'in'
          ? measurement.value * MM_PER_INCH
          : measurement.value * MM_PER_CM;
  return millimetres / MM_PER_CM;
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
  return `${low} ${joiner} ${high}`;
}

function metres(value: number): Measurement {
  return { value, unit: 'm' };
}

function centimetres(value: number): Measurement {
  return { value, unit: 'cm' };
}

function feet(value: number): Measurement {
  return { value, unit: 'ft' };
}

function inches(value: number): Measurement {
  return { value, unit: 'in' };
}

export interface LengthBand extends Band {
  readonly id: ContainerLengthBand;
}

export interface DepthBand extends Band {
  readonly id: ContainerDepthBand;
}

const LENGTH_BANDS: Readonly<Record<UnitSystem, readonly LengthBand[]>> = {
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
const DEPTH_BANDS: Readonly<Record<UnitSystem, readonly DepthBand[]>> = {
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

export function lengthBands(system: UnitSystem): readonly LengthBand[] {
  return LENGTH_BANDS[system];
}

export function depthBands(system: UnitSystem): readonly DepthBand[] {
  return DEPTH_BANDS[system];
}

export function bandsFor(dimension: SizeDimension, system: UnitSystem): readonly Band[] {
  return dimension === 'depth' ? depthBands(system) : lengthBands(system);
}

export function bandById<TBand extends Band>(bands: readonly TBand[], id: string): TBand {
  const band = bands.find((candidate) => candidate.id === id) ?? bands[0];
  if (band === undefined) throw new Error('A band table with no bands in it.');
  return band;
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

export function figureInUnit(cm: number, unit: MeasurementUnit): Measurement {
  const perUnit = centimetresOf({ value: 1, unit });
  return { value: Number((cm / perUnit).toFixed(SIZE_DECIMALS)), unit };
}

export function unitAsked(dimension: SizeDimension, system: UnitSystem): MeasurementUnit {
  const first = bandsFor(dimension, system)[0];
  if (first === undefined) throw new Error('A band table with no bands in it.');
  return first.from.unit;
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
): MeasurementUnit {
  return answer.kind === 'band' ? answer.band.from.unit : unitAsked(dimension, system);
}

export interface ContainerFigures {
  readonly depthCm: number;
  readonly lengthCm: number | null;
  readonly widthCm: number | null;
  readonly volumeL: number | null;
}

export function figuresFrom(container: Container): ContainerFigures {
  const depth = sizeAnswerFor(container, 'depth');
  const length = sizeAnswerFor(container, 'length');
  const width = sizeAnswerFor(container, 'width');
  if (depth === null) throw new Error('A container with no depth to root in.');
  const depthCm = figureFor(depth);
  const lengthCm = length === null ? null : figureFor(length);
  const widthCm = width === null ? null : figureFor(width);
  return {
    depthCm,
    lengthCm,
    widthCm,
    volumeL:
      lengthCm === null || widthCm === null ? null : bedVolumeLitres(lengthCm, widthCm, depthCm),
  };
}

export function redrawn(container: Container): Container {
  const figures = figuresFrom(container);
  return {
    ...container,
    depth_cm: figures.depthCm,
    ...(figures.lengthCm === null ? {} : { length_cm: figures.lengthCm }),
    ...(figures.widthCm === null ? {} : { width_cm: figures.widthCm }),
    ...(figures.volumeL === null ? {} : { volume_l: figures.volumeL }),
  };
}

export function isLengthBand(id: string): id is ContainerLengthBand {
  return containerLengthBandSchema.safeParse(id).success;
}

export function isDepthBand(id: string): id is ContainerDepthBand {
  return containerDepthBandSchema.safeParse(id).success;
}
