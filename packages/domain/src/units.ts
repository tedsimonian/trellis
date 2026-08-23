import { FROST_THRESHOLD_C } from './constants.js';
import type { TemperatureUnit, UnitSystem } from './generated/enums.js';

/**
 * The conversion layer. One place turns a source-native number into the string a
 * gardener reads.
 *
 * Design system amendment A6: the gardener chooses their units, and no string in
 * the product hardcodes one. Amendment A5 still stands on top of it, so every
 * dimension is a number with a unit; this module is what makes that true in two
 * unit systems rather than one.
 *
 * Two rules govern everything below.
 *
 * **State the source's own figure when the source is already in the system being
 * read.** A curated record that says a pot is at least 12 inches must not read
 * "30.5 cm", and a record in centimetres must not read "11.9 in". So a
 * measurement carries the unit its source stated it in, and a conversion happens
 * only when the two systems differ.
 *
 * **Never state more precision than the source supports.** A conversion is exact
 * and its result is not: 12.7 mm is a half inch written to a tenth of a
 * millimetre nobody measured. Every rendering therefore rounds to a step that
 * suits the magnitude, which is why 12.7 mm reads "13 mm" and 304.8 mm reads
 * "30 cm". Rounding here only ever removes precision. The stored number is
 * untouched, and nothing in the engine ever decides anything from a rendered
 * string.
 */

/** Millimetres in one inch, by definition since 1959. */
const MM_PER_INCH = 25.4;

/** Inches in one foot. */
const INCHES_PER_FOOT = 12;

/** Millimetres in one centimetre. */
const MM_PER_CM = 10;

/** Millimetres in one metre. */
const MM_PER_M = 1000;

/** Fahrenheit degrees per Celsius degree. */
const FAHRENHEIT_PER_CELSIUS = 1.8;

/** Where the two scales cross: water freezes at 32 degrees Fahrenheit. */
const FREEZING_POINT_FAHRENHEIT = 32;

/** Litres in one US liquid gallon, by definition. */
const LITRES_PER_GALLON = 3.785411784;

/** Cubic inches in one US liquid gallon, by definition. */
const CUBIC_INCHES_PER_GALLON = 231;

/** Square inches in one square yard. */
const SQUARE_INCHES_PER_SQUARE_YARD = 1296;

/**
 * Litres of water in one millimetre of depth over one square metre.
 *
 * An identity rather than a measurement: a cubic decimetre is a litre, so this is
 * exactly one. Named so the water sentence reads as the conversion it is instead
 * of reusing a figure that happens to match.
 */
const LITRES_PER_MM_OVER_SQUARE_METRE = 1;

/**
 * Gallons of water in one inch of depth over one square yard.
 *
 * Derived from the two definitions above rather than stated, because a
 * transcribed 5.61 would be a number nothing owns.
 */
const GALLONS_PER_INCH_OVER_SQUARE_YARD = SQUARE_INCHES_PER_SQUARE_YARD / CUBIC_INCHES_PER_GALLON;

/** Decimal places kept before a rendered figure is trimmed, to absorb float noise. */
const RENDERED_DECIMALS = 4;

/** Every unit a source may state a measurement in. */
export const MEASUREMENT_UNITS = ['mm', 'cm', 'm', 'in', 'ft', 'C', 'F', 'l', 'gal'] as const;

/** One of `MEASUREMENT_UNITS`. */
export type MeasurementUnit = (typeof MEASUREMENT_UNITS)[number];

/** The units that measure a length. */
type LengthUnit = Extract<MeasurementUnit, 'mm' | 'cm' | 'm' | 'in' | 'ft'>;

/** The units that state a temperature. */
export type TemperatureMeasurementUnit = Extract<MeasurementUnit, 'C' | 'F'>;

/** The units that measure a volume. */
type VolumeUnit = Extract<MeasurementUnit, 'l' | 'gal'>;

/**
 * A quantity as its source stated it.
 *
 * The unit is part of the value and not part of the sentence around it. That is
 * the whole mechanism: a template says `{sow_depth}` and never `{sow_depth} mm`,
 * so the same template reads correctly in either system.
 */
export interface Measurement {
  readonly value: number;
  readonly unit: MeasurementUnit;
}

/**
 * The gardener's two settings.
 *
 * Independent on purpose, per amendment A6. A Canadian gardener routinely reads a
 * bed in feet and a night in Celsius, and one combined setting cannot say that.
 */
export interface UnitPreferences {
  /** Governs length, area and volume. */
  readonly length: UnitSystem;
  /** Governs temperature, and nothing else. */
  readonly temperature: TemperatureUnit;
}

/** Millimetres per length unit. Also the list of which units are lengths. */
const MM_PER_LENGTH_UNIT: Readonly<Record<LengthUnit, number>> = {
  mm: 1,
  cm: MM_PER_CM,
  m: MM_PER_M,
  in: MM_PER_INCH,
  ft: MM_PER_INCH * INCHES_PER_FOOT,
};

/** Litres per volume unit. Also the list of which units are volumes. */
const LITRES_PER_VOLUME_UNIT: Readonly<Record<VolumeUnit, number>> = {
  l: 1,
  gal: LITRES_PER_GALLON,
};

/** Which system each unit belongs to, so a conversion happens only when it must. */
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

/**
 * Where frost is counted, on each scale a temperature can be stored in.
 *
 * The Celsius figure is the engine's own `FROST_THRESHOLD_C` and never a second
 * constant beside it, so the product has one definition of frost rather than a
 * display one and an engine one that can drift apart. The Fahrenheit figure is
 * derived from it through the two definitions above rather than transcribed,
 * because a typed 32 would be a number nothing owns.
 *
 * Both are needed rather than one, because the test is made against the value as
 * it is stored: a reading stored in Fahrenheit is compared against the
 * Fahrenheit threshold and is never converted first, which is what keeps the
 * answer exact on both scales.
 */
const FROST_THRESHOLD: Readonly<Record<TemperatureMeasurementUnit, number>> = {
  C: FROST_THRESHOLD_C,
  F: FROST_THRESHOLD_C * FAHRENHEIT_PER_CELSIUS + FREEZING_POINT_FAHRENHEIT,
};

/**
 * True when the unit states a temperature rather than a length or a volume.
 *
 * @param unit - A measurement unit, or any token that claims to be one.
 * @returns Whether it is one of the two temperature scales.
 */
export function isTemperatureUnit(unit: string): unit is TemperatureMeasurementUnit {
  return unit in FROST_THRESHOLD;
}

/**
 * True when a reading is at or below freezing.
 *
 * **Decided on the stored value, never on the rendered string.** The same night
 * reads `-2°C` to one gardener and `28°F` to another, and 28 carries none of the
 * alarm minus does, so a product that tested the string would stop warning the
 * moment a setting changed. The figure is compared against the threshold for its
 * own unit instead, so the answer is a property of the weather and not of who is
 * reading it.
 *
 * At or below, rather than below, because that is what the engine already counts
 * as frost: `shareBelowFreezing` in the weather package uses the same threshold
 * and the same comparison, and a screen that disagreed with the rule that
 * generated the task would be the product arguing with itself.
 *
 * @param measurement - The reading, in the unit its source stated it in.
 * @returns Whether it is at or below freezing.
 * @throws {Error} When the measurement is not a temperature at all.
 */
export function isFreezing(measurement: Measurement): boolean {
  if (!isTemperatureUnit(measurement.unit)) {
    throw new Error(
      `${measurement.unit} is not a temperature, so it is neither above nor below freezing.`,
    );
  }
  return measurement.value <= FROST_THRESHOLD[measurement.unit];
}

/**
 * The step each unit is rounded to when it is already in the system being read.
 *
 * These are display precisions, not tolerances. A centimetre is as fine as any
 * garden instruction needs, and a tenth of a metre is as fine as a bed is ever
 * measured. Inches are absent because they round onto a fraction rather than a
 * decimal; see `renderInches`.
 */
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

/**
 * Below this many centimetres a half centimetre still tells the gardener
 * something, and above it the half is false precision.
 *
 * The two figures that settle it both come from the amendment. A source saying
 * one inch must read `2.5 cm` and not `3 cm`, and a source saying twelve inches
 * must read `30 cm` and not `30.5 cm`. One step cannot do both, so the step
 * follows the size.
 */
const HALF_CENTIMETRE_BELOW_CM = 5;

/** That half centimetre. */
const HALF_CENTIMETRE = 0.5;

/** Where inches stop helping and a figure is stated in feet: three feet. */
const FEET_FROM_INCHES = INCHES_PER_FOOT * 3;

/**
 * How coarsely an inch figure is stated, by how large it is.
 *
 * A seed depth is a quarter inch either way, a spacing is a half inch, and a
 * container is a whole inch. This is what makes 304.8 mm read "12 in" rather than
 * "11 13/16 in", which is a precision no gardener has and no source published.
 */
const INCH_STEP_BANDS: readonly { readonly underInches: number; readonly step: number }[] = [
  { underInches: 2, step: 1 / 4 },
  { underInches: 6, step: 1 / 2 },
  { underInches: FEET_FROM_INCHES, step: 1 },
];

/**
 * The finest fraction of an inch a figure is ever stated in: a sixteenth.
 *
 * It exists because the inch is a coarse unit at the small end. Two millimetres
 * of rain is a fortieth of an inch, and on the quarter inch its band gives it it
 * reads `0 in`, which turns "only this much rain is forecast" into "no rain is
 * forecast". A sixteenth is the finest division a tape measure carries and it is
 * still coarser than the millimetre the source published, so it claims no
 * precision the source did not have.
 */
const FINEST_INCH_STEP = 1 / 16;

/** Which metric unit a converted length is stated in, by how large it is. */
const METRIC_LENGTH_BANDS: readonly {
  readonly underMm: number;
  readonly unit: Extract<LengthUnit, 'mm' | 'cm'>;
}[] = [
  { underMm: 20, unit: 'mm' },
  { underMm: MM_PER_M, unit: 'cm' },
];

/** How a volume is spelled out, because a task says litres and not l. */
const VOLUME_WORDS: Readonly<Record<VolumeUnit, { readonly one: string; readonly many: string }>> =
  {
    l: { one: 'litre', many: 'litres' },
    gal: { one: 'gallon', many: 'gallons' },
  };

/** What one unit of area is called in each system. */
const AREA_UNIT_NAME: Readonly<Record<UnitSystem, string>> = {
  metric: 'square metre',
  imperial: 'square yard',
};

/**
 * The same two areas written as a symbol, for a figure rather than a sentence.
 *
 * A sentence says "for every square metre" and a table says "0.9 m²". Both are
 * the same unit and neither reads correctly in the other's place, so the two
 * spellings sit together here rather than one being derived from the other.
 */
const AREA_UNIT_SYMBOL: Readonly<Record<UnitSystem, string>> = {
  metric: 'm\u00b2',
  imperial: 'yd\u00b2',
};

/**
 * Where the amendment's default is imperial and Fahrenheit.
 *
 * Amendment A6 names the United States and Canada. Canada is on the list even
 * though it is officially metric, because the amendment says so. What the
 * observed Canadian habit of mixing the two actually buys is the independence of
 * the settings, so one tap moves temperature to Celsius and leaves length alone.
 */
const IMPERIAL_DEFAULT_COUNTRIES: readonly string[] = ['US', 'CA'];

/** What a gardener outside those countries starts with. */
const METRIC_PREFERENCES: UnitPreferences = { length: 'metric', temperature: 'celsius' };

/** What a gardener inside them starts with. */
const IMPERIAL_PREFERENCES: UnitPreferences = { length: 'imperial', temperature: 'fahrenheit' };

/**
 * The settings a new account starts with, from the country it is in.
 *
 * The only place the country-to-units rule is written down. A column default in
 * the database cannot express it, because the country is not known until the
 * account has a location, so the database default is the world default and this
 * is what account creation calls.
 *
 * @param country - An ISO 3166-1 alpha-2 country code, in either case.
 * @returns The two settings, which the gardener may then change independently.
 */
export function defaultUnitPreferences(country: string): UnitPreferences {
  return IMPERIAL_DEFAULT_COUNTRIES.includes(country.toUpperCase())
    ? IMPERIAL_PREFERENCES
    : METRIC_PREFERENCES;
}

/**
 * The units every stored figure in this product is already in.
 *
 * Metric and Celsius, because that is what storage is: every curated record,
 * every forecast and every climate cell keeps its numbers in those units and the
 * conversion belongs to display. Named rather than restated, so a reader falling
 * back to it says which units it is falling back to and why.
 */
const STORED_UNIT_PREFERENCES: UnitPreferences = METRIC_PREFERENCES;

/**
 * The gardener's units, from an account that may not have been asked yet.
 *
 * `profiles.length_unit_system` and `profiles.temperature_unit` are null until
 * somebody answers, which migration 0035 made them able to say. Where a half is
 * null this states the stored figure's own unit, which is exactly what the
 * product did before either column had a writer, so an account nobody has
 * answered for reads the same as it always has.
 *
 * The two halves fall back independently, because amendment A6 makes them
 * independent settings and a row that answered one of them has answered it.
 *
 * @param length - What the account says about length, or null.
 * @param temperature - What it says about temperature, or null.
 * @returns The two settings, with any unanswered half in the stored unit.
 */
export function unitPreferencesOf(
  length: UnitSystem | null,
  temperature: TemperatureUnit | null,
): UnitPreferences {
  return {
    length: length ?? STORED_UNIT_PREFERENCES.length,
    temperature: temperature ?? STORED_UNIT_PREFERENCES.temperature,
  };
}

/** Rounds to a step, which is how every rendering below drops false precision. */
function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/**
 * Rounds a length to a display step, and never turns something into nothing.
 *
 * A length smaller than half a step rounds to zero, and zero reads as "none" in a
 * sentence that exists because there is some. So a figure that would vanish is
 * stated as one step instead, which overstates it by less than the step and keeps
 * the sentence true. An exact zero still reads zero, because that is a real
 * reading rather than a lost one.
 *
 * Lengths only. A temperature of a third of a degree really is zero degrees on
 * both scales, and the volume a watering task states is derived from a depth this
 * has already been applied to.
 */
function roundForDisplay(value: number, step: number): number {
  const rounded = roundTo(value, step);
  if (rounded !== 0 || value === 0) return rounded;
  return value < 0 ? -step : step;
}

/** A number as a person writes it: no trailing zeros, and no float noise. */
function renderNumber(value: number): string {
  return String(Number(value.toFixed(RENDERED_DECIMALS)));
}

/** True when the unit measures a length. */
function isLengthUnit(unit: MeasurementUnit): unit is LengthUnit {
  return unit in MM_PER_LENGTH_UNIT;
}

/** True when the unit measures a volume. */
function isVolumeUnit(unit: MeasurementUnit): unit is VolumeUnit {
  return unit in LITRES_PER_VOLUME_UNIT;
}

/**
 * A length in millimetres, whichever length unit it arrived in.
 *
 * @throws {Error} When the measurement is not a length at all.
 */
function toMillimetres(measurement: Measurement): number {
  if (!isLengthUnit(measurement.unit)) {
    throw new Error(`${measurement.unit} is not a length, so it has no millimetre value.`);
  }
  return measurement.value * MM_PER_LENGTH_UNIT[measurement.unit];
}

/** Reduces a fraction, so a rounded half inch reads `1/2` and never `2/4`. */
function greatestCommonDivisor(left: number, right: number): number {
  return right === 0 ? left : greatestCommonDivisor(right, left % right);
}

/**
 * The step an inch figure of this size is rounded onto.
 *
 * Its band's step, unless that step would round the figure away, in which case
 * the finest fraction the ladder carries, which is the accurate answer once the
 * band's own resolution has been passed.
 */
function inchStep(inches: number): number {
  const banded = INCH_STEP_BANDS.find((band) => Math.abs(inches) < band.underInches)?.step ?? 1;
  return roundTo(inches, banded) === 0 && inches !== 0 ? FINEST_INCH_STEP : banded;
}

/** The figure an inch length is stated as, and the step it was stated on. */
function statedInches(inches: number): { readonly step: number; readonly value: number } {
  const step = inchStep(inches);
  return { step, value: roundForDisplay(inches, step) };
}

/**
 * An inch figure as a mixed fraction, which is how a seed packet states one.
 *
 * @param inches - The length in inches, exact.
 * @returns The figure on its band's step, such as `1/2 in` or `1 1/4 in`.
 */
function renderInches(inches: number): string {
  const { step, value: rounded } = statedInches(inches);
  const whole = Math.trunc(rounded);
  const remainder = Math.abs(rounded - whole);
  if (remainder === 0) return `${renderNumber(whole)} in`;

  // Every step is a unit fraction, so the denominator is its reciprocal and the
  // numerator is how many of those the remainder holds.
  const denominator = Math.round(1 / step);
  const numerator = Math.round(remainder / step);
  const divisor = greatestCommonDivisor(numerator, denominator);
  const fraction = `${String(numerator / divisor)}/${String(denominator / divisor)}`;
  return whole === 0 ? `${fraction} in` : `${renderNumber(whole)} ${fraction} in`;
}

/** A length of three feet or more, stated in feet and a half foot of inches. */
function renderFeet(inches: number): string {
  const feet = roundTo(inches / INCHES_PER_FOOT, NATIVE_STEP.ft);
  const whole = Math.trunc(feet);
  const remainder = feet - whole;
  if (remainder === 0) return `${renderNumber(whole)} ft`;
  return `${renderNumber(whole)} ft ${renderNumber(remainder * INCHES_PER_FOOT)} in`;
}

/** A volume with its unit spelled out, singular when there is exactly one of it. */
function renderVolume(value: number, unit: VolumeUnit): string {
  const words = VOLUME_WORDS[unit];
  return `${renderNumber(value)} ${value === 1 ? words.one : words.many}`;
}

/** The step a figure of this unit and this size is rounded onto. */
function stepFor(unit: Exclude<MeasurementUnit, 'in'>, value: number): number {
  if (unit === 'cm' && Math.abs(value) < HALF_CENTIMETRE_BELOW_CM) return HALF_CENTIMETRE;
  return NATIVE_STEP[unit];
}

/** A length in a metric unit or in feet, never rounded away to nothing. */
function renderNativeLength(value: number, unit: Exclude<LengthUnit, 'in'>): string {
  return `${renderNumber(roundForDisplay(value, stepFor(unit, value)))} ${unit}`;
}

/** A figure already in the system being read, at that unit's own display step. */
function renderNative(measurement: Measurement): string {
  const { unit, value } = measurement;
  if (unit === 'in') return renderInches(value);
  const rounded = roundTo(value, stepFor(unit, value));
  if (isTemperatureUnit(unit)) return `${renderNumber(rounded)}°${unit}`;
  if (isVolumeUnit(unit)) return renderVolume(rounded, unit);
  return renderNativeLength(value, unit);
}

/** A metric length stated in imperial, on the inch and foot ladders. */
function renderLengthAsImperial(millimetres: number): string {
  const inches = millimetres / MM_PER_INCH;
  return Math.abs(inches) >= FEET_FROM_INCHES ? renderFeet(inches) : renderInches(inches);
}

/** An imperial length stated in metric, in whichever metric unit suits its size. */
function renderLengthAsMetric(millimetres: number): string {
  const unit =
    METRIC_LENGTH_BANDS.find((band) => Math.abs(millimetres) < band.underMm)?.unit ?? 'm';
  return renderNative({ value: millimetres / MM_PER_LENGTH_UNIT[unit], unit });
}

/** A length converted into the system being read. */
function renderLength(measurement: Measurement, target: UnitSystem): string {
  const millimetres = toMillimetres(measurement);
  return target === 'imperial'
    ? renderLengthAsImperial(millimetres)
    : renderLengthAsMetric(millimetres);
}

/** A temperature converted into the scale being read. */
function renderTemperature(measurement: Measurement, target: TemperatureUnit): string {
  const celsius =
    measurement.unit === 'C'
      ? measurement.value
      : (measurement.value - FREEZING_POINT_FAHRENHEIT) / FAHRENHEIT_PER_CELSIUS;
  if (target === 'celsius') return renderNative({ value: celsius, unit: 'C' });
  const fahrenheit = celsius * FAHRENHEIT_PER_CELSIUS + FREEZING_POINT_FAHRENHEIT;
  return renderNative({ value: fahrenheit, unit: 'F' });
}

/** A volume converted into the system being read. */
function renderConvertedVolume(measurement: Measurement, target: UnitSystem): string {
  if (!isVolumeUnit(measurement.unit)) {
    throw new Error(`${measurement.unit} is not a volume.`);
  }
  const litres = measurement.value * LITRES_PER_VOLUME_UNIT[measurement.unit];
  const unit: VolumeUnit = target === 'imperial' ? 'gal' : 'l';
  return renderNative({ value: litres / LITRES_PER_VOLUME_UNIT[unit], unit });
}

/**
 * A measurement as the gardener reads it.
 *
 * The single entry point, and the only place in the product where a number and a
 * unit are joined into one string.
 *
 * @param measurement - The value and the unit its source stated it in.
 * @param preferences - The gardener's two settings.
 * @returns The figure and its unit, such as `13 mm`, `1/2 in`, `21°C` or `70°F`.
 */
export function formatMeasurement(measurement: Measurement, preferences: UnitPreferences): string {
  const system = UNIT_SYSTEM[measurement.unit];
  if (isTemperatureUnit(measurement.unit)) {
    return system === preferences.temperature
      ? renderNative(measurement)
      : renderTemperature(measurement, preferences.temperature);
  }
  if (system === preferences.length) return renderNative(measurement);
  return isVolumeUnit(measurement.unit)
    ? renderConvertedVolume(measurement, preferences.length)
    : renderLength(measurement, preferences.length);
}

/** What one unit of area is called in the system being read. */
export function areaUnitName(preferences: UnitPreferences): string {
  return AREA_UNIT_NAME[preferences.length];
}

/**
 * An area as it is written beside a figure.
 *
 * The one place a number and an area unit are joined, which is the same rule
 * `formatMeasurement` holds for every other unit in the product.
 *
 * @param area - The figure, already in the unit the preferences name.
 * @param preferences - The gardener's two settings.
 * @returns The figure and its symbol, such as `0.9 m\u00b2` or `1.1 yd\u00b2`.
 */
export function formatArea(area: string, preferences: UnitPreferences): string {
  return `${area} ${AREA_UNIT_SYMBOL[preferences.length]}`;
}

/**
 * A depth of water stated as the volume it is, over one unit of area.
 *
 * A depth over an area is a volume exactly, so this is a second statement of the
 * same figure and never a second figure. It is derived from the *rounded* depth
 * rather than the raw one, so the two sentences a watering task prints can never
 * disagree about how much water that is.
 *
 * The area is the square metre in metric and the square yard in imperial, because
 * those are the two areas a bed is thought of in and they are within a fifth of
 * each other, so the pour the sentence describes is the same size in both. A
 * square foot would be arithmetically correct and would describe a jug where the
 * metric sentence describes a bucket.
 *
 * @param depth - The depth of water, as its source stated it.
 * @param preferences - The gardener's two settings.
 * @returns The volume and its unit, such as `13 litres` or `2.8 gallons`.
 */
export function formatWaterOverArea(depth: Measurement, preferences: UnitPreferences): string {
  const millimetres = toMillimetres(depth);
  if (preferences.length === 'metric') {
    const rounded = roundForDisplay(millimetres, NATIVE_STEP.mm);
    return renderVolume(roundTo(rounded * LITRES_PER_MM_OVER_SQUARE_METRE, NATIVE_STEP.l), 'l');
  }
  const { value: rounded } = statedInches(millimetres / MM_PER_INCH);
  return renderVolume(roundTo(rounded * GALLONS_PER_INCH_OVER_SQUARE_YARD, NATIVE_STEP.gal), 'gal');
}

/**
 * A depth of water as the volume it is, together with the area that covers.
 *
 * One phrase rather than two slots, because the volume and the area are one
 * statement and a sentence that took them separately could be given a volume in
 * gallons over an area in square metres.
 *
 * @param depth - The depth of water, as its source stated it.
 * @param preferences - The gardener's two settings.
 * @returns A phrase such as `13 litres for every square metre`.
 */
export function formatWaterPerArea(depth: Measurement, preferences: UnitPreferences): string {
  return `${formatWaterOverArea(depth, preferences)} for every ${areaUnitName(preferences)}`;
}

/**
 * How a measurement is written inside curated gardener-facing prose.
 *
 * Prose in a crop record cannot carry a slot, because it is one field and not a
 * template, so a measurement inside it is written `{{21.1 C}}`: the source's own
 * figure and the source's own unit, rendered at the moment it is read. The value
 * is metric because every curated number is metric; what the gardener sees is
 * their own choice.
 */
export const MEASUREMENT_PROSE_PATTERN_SOURCE =
  '\\{\\{(-?[0-9]+(?:\\.[0-9]+)?) ([A-Za-z]{1,3})\\}\\}';

/** A fresh matcher, because a global regular expression carries its own state. */
function proseMatcher(): RegExp {
  return new RegExp(MEASUREMENT_PROSE_PATTERN_SOURCE, 'g');
}

/** True when the token is one of the units a measurement may be stated in. */
function isMeasurementUnit(token: string): token is MeasurementUnit {
  return (MEASUREMENT_UNITS as readonly string[]).includes(token);
}

/**
 * Renders every measurement placeholder in a piece of curated prose.
 *
 * @param text - The prose, with `{{value unit}}` where a measurement belongs.
 * @param preferences - The gardener's two settings.
 * @returns The prose with each placeholder replaced by the figure as they read it.
 * @throws {Error} When a placeholder names something that is not a measurement unit.
 */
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

/**
 * The prose with every measurement placeholder taken out.
 *
 * What the hardcoded-unit gate searches, because a placeholder is the correct way
 * to state a measurement and its unit inside prose and must not trip the gate
 * that exists to force it.
 *
 * @param text - The prose to strip.
 * @returns The prose with each placeholder replaced by a space.
 */
export function withoutMeasurementPlaceholders(text: string): string {
  return text.replace(proseMatcher(), ' ');
}
