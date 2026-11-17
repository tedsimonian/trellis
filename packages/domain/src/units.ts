import { FROST_THRESHOLD_C } from './constants.js';
import type { TemperatureUnit, UnitSystem } from './generated/enums.js';

/** The inch is exactly 25.4 millimetres by definition. */
const MM_PER_INCH = 25.4;

const INCHES_PER_FOOT = 12;

export const MM_PER_CM = 10;

export const CUBIC_CM_PER_LITRE = 1000;

const PERCENT_PER_FRACTION = 100;

const MM_PER_M = 1000;

const FAHRENHEIT_PER_CELSIUS = 1.8;

const FREEZING_POINT_FAHRENHEIT = 32;

/** The US liquid gallon is exactly 3.785411784 litres by definition. */
const LITRES_PER_GALLON = 3.785411784;

/** The US liquid gallon is exactly 231 cubic inches by definition. */
const CUBIC_INCHES_PER_GALLON = 231;

const SQUARE_INCHES_PER_SQUARE_YARD = 1296;

/** One millimetre of depth over a square metre is exactly one litre, so this is an identity and not a fudge factor. */
const LITRES_PER_MM_OVER_SQUARE_METRE = 1;

const GALLONS_PER_INCH_OVER_SQUARE_YARD = SQUARE_INCHES_PER_SQUARE_YARD / CUBIC_INCHES_PER_GALLON;

/** Decimal places kept before a rendered figure is trimmed, to absorb float noise. */
const FLOAT_NOISE_DECIMALS = 4;

export const MEASUREMENT_UNITS = ['mm', 'cm', 'm', 'in', 'ft', 'C', 'F', 'l', 'gal'] as const;

export type MeasurementUnit = (typeof MEASUREMENT_UNITS)[number];

export type LengthUnit = Extract<MeasurementUnit, 'mm' | 'cm' | 'm' | 'in' | 'ft'>;

export type TemperatureMeasurementUnit = Extract<MeasurementUnit, 'C' | 'F'>;

export type VolumeUnit = Extract<MeasurementUnit, 'l' | 'gal'>;

export interface LengthMeasurement {
  readonly value: number;
  readonly unit: LengthUnit;
}

export interface TemperatureMeasurement {
  readonly value: number;
  readonly unit: TemperatureMeasurementUnit;
}

export interface VolumeMeasurement {
  readonly value: number;
  readonly unit: VolumeUnit;
}

export type Measurement = LengthMeasurement | TemperatureMeasurement | VolumeMeasurement;

export interface UnitPreferences {
  readonly length: UnitSystem;
  readonly temperature: TemperatureUnit;
}

const MM_PER_LENGTH_UNIT: Readonly<Record<LengthUnit, number>> = {
  mm: 1,
  cm: MM_PER_CM,
  m: MM_PER_M,
  in: MM_PER_INCH,
  ft: MM_PER_INCH * INCHES_PER_FOOT,
};

const LITRES_PER_VOLUME_UNIT: Readonly<Record<VolumeUnit, number>> = {
  l: 1,
  gal: LITRES_PER_GALLON,
};

const UNIT_SYSTEM: Readonly<Record<MeasurementUnit, UnitSystem | TemperatureUnit>> = {
  mm: 'metric',
  cm: 'metric',
  m: 'metric',
  in: 'imperial',
  ft: 'imperial',
  C: 'celsius',
  F: 'fahrenheit',
  l: 'metric',
  gal: 'imperial',
};

const FROST_THRESHOLD: Readonly<Record<TemperatureMeasurementUnit, number>> = {
  C: FROST_THRESHOLD_C,
  F: FROST_THRESHOLD_C * FAHRENHEIT_PER_CELSIUS + FREEZING_POINT_FAHRENHEIT,
};

export function isTemperatureUnit(unit: string): unit is TemperatureMeasurementUnit {
  return unit in FROST_THRESHOLD;
}

export function percentOf(fraction: number): number {
  return fraction * PERCENT_PER_FRACTION;
}

export function fractionOfPercent(percent: number): number {
  return percent / PERCENT_PER_FRACTION;
}

export function isFreezing(measurement: TemperatureMeasurement): boolean {
  return measurement.value <= FROST_THRESHOLD[measurement.unit];
}

const NATIVE_STEP: Readonly<Record<Exclude<MeasurementUnit, 'in'>, number>> = {
  mm: 1,
  cm: 1,
  m: 0.1,
  ft: 0.5,
  C: 1,
  F: 1,
  l: 0.5,
  gal: 0.1,
};

const HALF_CENTIMETRE_BELOW_CM = 5;

const HALF_CENTIMETRE = 0.5;

const FEET_FROM_INCHES = INCHES_PER_FOOT * 3;

const INCH_STEP_BANDS: readonly { readonly underInches: number; readonly step: number }[] = [
  { underInches: 2, step: 1 / 4 },
  { underInches: 6, step: 1 / 2 },
  { underInches: FEET_FROM_INCHES, step: 1 },
];

const FINEST_INCH_STEP = 1 / 16;

const METRIC_LENGTH_BANDS: readonly {
  readonly underMm: number;
  readonly unit: Extract<LengthUnit, 'mm' | 'cm'>;
}[] = [
  { underMm: 20, unit: 'mm' },
  { underMm: MM_PER_M, unit: 'cm' },
];

const VOLUME_WORDS: Readonly<Record<VolumeUnit, { readonly one: string; readonly many: string }>> =
  {
    l: { one: 'liter', many: 'liters' },
    gal: { one: 'gallon', many: 'gallons' },
  };

const AREA_UNIT_NAME: Readonly<Record<UnitSystem, string>> = {
  metric: 'square meter',
  imperial: 'square yard',
};

// Canada is officially metric, so CA is on this list deliberately rather than by mistake.
const IMPERIAL_DEFAULT_COUNTRIES: readonly string[] = ['US', 'CA'];

const METRIC_PREFERENCES: UnitPreferences = { length: 'metric', temperature: 'celsius' };

const IMPERIAL_PREFERENCES: UnitPreferences = { length: 'imperial', temperature: 'fahrenheit' };

/**
 * Picks the units a country defaults to: imperial in the US and, deliberately, in Canada, though
 * Canada is officially metric.
 */
export function defaultUnitPreferences(country: string): UnitPreferences {
  return IMPERIAL_DEFAULT_COUNTRIES.includes(country.toUpperCase())
    ? IMPERIAL_PREFERENCES
    : METRIC_PREFERENCES;
}

const STORED_UNIT_PREFERENCES: UnitPreferences = METRIC_PREFERENCES;

export function unitPreferencesOf(
  length: UnitSystem | null,
  temperature: TemperatureUnit | null,
): UnitPreferences {
  return {
    length: length ?? STORED_UNIT_PREFERENCES.length,
    temperature: temperature ?? STORED_UNIT_PREFERENCES.temperature,
  };
}

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function roundForDisplay(value: number, step: number): number {
  const rounded = roundTo(value, step);
  if (rounded !== 0 || value === 0) return rounded;
  return value < 0 ? -step : step;
}

function renderNumber(value: number): string {
  return String(Number(value.toFixed(FLOAT_NOISE_DECIMALS)));
}

function isVolumeUnit(unit: MeasurementUnit): unit is VolumeUnit {
  return unit in LITRES_PER_VOLUME_UNIT;
}

export function toMillimetres(measurement: LengthMeasurement): number {
  return measurement.value * MM_PER_LENGTH_UNIT[measurement.unit];
}

function greatestCommonDivisor(left: number, right: number): number {
  return right === 0 ? left : greatestCommonDivisor(right, left % right);
}

function inchStep(inches: number): number {
  const banded = INCH_STEP_BANDS.find((band) => Math.abs(inches) < band.underInches)?.step ?? 1;
  return roundTo(inches, banded) === 0 && inches !== 0 ? FINEST_INCH_STEP : banded;
}

function statedInches(inches: number): { readonly step: number; readonly value: number } {
  const step = inchStep(inches);
  return { step, value: roundForDisplay(inches, step) };
}

function renderInches(inches: number): string {
  const { step, value: rounded } = statedInches(inches);
  const whole = Math.trunc(rounded);
  const remainder = Math.abs(rounded - whole);
  if (remainder === 0) return `${renderNumber(whole)} in`;

  const denominator = Math.round(1 / step);
  const numerator = Math.round(remainder / step);
  const divisor = greatestCommonDivisor(numerator, denominator);
  const fraction = `${String(numerator / divisor)}/${String(denominator / divisor)}`;
  return whole === 0 ? `${fraction} in` : `${renderNumber(whole)} ${fraction} in`;
}

function renderFeet(inches: number): string {
  const feet = roundTo(inches / INCHES_PER_FOOT, NATIVE_STEP.ft);
  const whole = Math.trunc(feet);
  const remainder = feet - whole;
  if (remainder === 0) return `${renderNumber(whole)} ft`;
  return `${renderNumber(whole)} ft ${renderNumber(remainder * INCHES_PER_FOOT)} in`;
}

function renderVolume(value: number, unit: VolumeUnit): string {
  const words = VOLUME_WORDS[unit];
  return `${renderNumber(value)} ${value === 1 ? words.one : words.many}`;
}

function stepFor(unit: Exclude<MeasurementUnit, 'in'>, value: number): number {
  if (unit === 'cm' && Math.abs(value) < HALF_CENTIMETRE_BELOW_CM) return HALF_CENTIMETRE;
  return NATIVE_STEP[unit];
}

function renderNativeLength(value: number, unit: Exclude<LengthUnit, 'in'>): string {
  return `${renderNumber(roundForDisplay(value, stepFor(unit, value)))} ${unit}`;
}

function renderNative(measurement: Measurement): string {
  const { unit, value } = measurement;
  if (unit === 'in') return renderInches(value);
  const rounded = roundTo(value, stepFor(unit, value));
  if (isTemperatureUnit(unit)) return `${renderNumber(rounded)}°${unit}`;
  if (isVolumeUnit(unit)) return renderVolume(rounded, unit);
  return renderNativeLength(value, unit);
}

function renderLengthAsImperial(millimetres: number): string {
  const inches = millimetres / MM_PER_INCH;
  return Math.abs(inches) >= FEET_FROM_INCHES ? renderFeet(inches) : renderInches(inches);
}

function renderLengthAsMetric(millimetres: number): string {
  const unit =
    METRIC_LENGTH_BANDS.find((band) => Math.abs(millimetres) < band.underMm)?.unit ?? 'm';
  return renderNative({ value: millimetres / MM_PER_LENGTH_UNIT[unit], unit });
}

function renderLength(measurement: LengthMeasurement, target: UnitSystem): string {
  const millimetres = toMillimetres(measurement);
  return target === 'imperial'
    ? renderLengthAsImperial(millimetres)
    : renderLengthAsMetric(millimetres);
}

export function celsiusToFahrenheit(celsius: number): number {
  return celsius * FAHRENHEIT_PER_CELSIUS + FREEZING_POINT_FAHRENHEIT;
}

function renderTemperature(measurement: TemperatureMeasurement, target: TemperatureUnit): string {
  const celsius =
    measurement.unit === 'C'
      ? measurement.value
      : (measurement.value - FREEZING_POINT_FAHRENHEIT) / FAHRENHEIT_PER_CELSIUS;
  if (target === 'celsius') return renderNative({ value: celsius, unit: 'C' });
  return renderNative({ value: celsiusToFahrenheit(celsius), unit: 'F' });
}

function renderConvertedVolume(measurement: VolumeMeasurement, target: UnitSystem): string {
  const litres = measurement.value * LITRES_PER_VOLUME_UNIT[measurement.unit];
  const unit: VolumeUnit = target === 'imperial' ? 'gal' : 'l';
  return renderNative({ value: litres / LITRES_PER_VOLUME_UNIT[unit], unit });
}

export function formatMeasurement(measurement: Measurement, preferences: UnitPreferences): string {
  const system = UNIT_SYSTEM[measurement.unit];
  switch (measurement.unit) {
    case 'C':
    case 'F':
      return system === preferences.temperature
        ? renderNative(measurement)
        : renderTemperature(measurement, preferences.temperature);
    case 'l':
    case 'gal':
      return system === preferences.length
        ? renderNative(measurement)
        : renderConvertedVolume(measurement, preferences.length);
    default:
      return system === preferences.length
        ? renderNative(measurement)
        : renderLength(measurement, preferences.length);
  }
}

export function formatAmountToBuy(
  measurement: VolumeMeasurement,
  preferences: UnitPreferences,
): string {
  const litres = measurement.value * LITRES_PER_VOLUME_UNIT[measurement.unit];
  const unit: VolumeUnit = preferences.length === 'imperial' ? 'gal' : 'l';
  return renderVolume(Math.max(1, Math.round(litres / LITRES_PER_VOLUME_UNIT[unit])), unit);
}

export function areaUnitName(preferences: UnitPreferences): string {
  return AREA_UNIT_NAME[preferences.length];
}

export function formatWaterOverArea(
  depth: LengthMeasurement,
  preferences: UnitPreferences,
): string {
  const millimetres = toMillimetres(depth);
  if (preferences.length === 'metric') {
    const rounded = roundForDisplay(millimetres, NATIVE_STEP.mm);
    return renderVolume(roundTo(rounded * LITRES_PER_MM_OVER_SQUARE_METRE, NATIVE_STEP.l), 'l');
  }
  const { value: rounded } = statedInches(millimetres / MM_PER_INCH);
  return renderVolume(roundTo(rounded * GALLONS_PER_INCH_OVER_SQUARE_YARD, NATIVE_STEP.gal), 'gal');
}

export function formatWaterPerArea(depth: LengthMeasurement, preferences: UnitPreferences): string {
  return `${formatWaterOverArea(depth, preferences)} for every ${areaUnitName(preferences)}`;
}

export const MEASUREMENT_PROSE_PATTERN_SOURCE =
  '\\{\\{(-?[0-9]+(?:\\.[0-9]+)?) ([A-Za-z]{1,3})\\}\\}';

/** A fresh matcher, because a global regular expression carries its own state. */
function proseMatcher(): RegExp {
  return new RegExp(MEASUREMENT_PROSE_PATTERN_SOURCE, 'g');
}

function isMeasurementUnit(token: string): token is MeasurementUnit {
  return (MEASUREMENT_UNITS as readonly string[]).includes(token);
}

export function renderMeasurementProse(text: string, preferences: UnitPreferences): string {
  return text.replace(proseMatcher(), (_match, value: string, unit: string) => {
    if (!isMeasurementUnit(unit)) {
      throw new Error(
        `"${unit}" is not a measurement unit. The units are ${MEASUREMENT_UNITS.join(', ')}.`,
      );
    }
    return formatMeasurement({ value: Number(value), unit }, preferences);
  });
}

export function withoutMeasurementPlaceholders(text: string): string {
  return text.replace(proseMatcher(), ' ');
}
