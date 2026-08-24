import {
  formatMeasurement,
  type Measurement,
  type UnitPreferences,
  type UnitSystem,
} from '@trellis/domain';

/**
 * The banded answers the four questions offer, and the figure each band means.
 *
 * `scenario-four-questions.html` states the rule in three lines and every
 * decision here is one of them.
 *
 * **Every band is a number with a unit.** No band is open at both ends, and
 * every boundary is something a gardener can judge by eye. A folk measure is
 * banned here as everywhere.
 *
 * **The units shown are the gardener's own**, and the boundaries are chosen per
 * unit system rather than converted, "because 3 ft 3 in to 6 ft 7 in is not a
 * band anybody can answer". So there are two tables and they are not the same
 * numbers in different clothes.
 *
 * **The band is what the gardener can answer honestly and the figure is what
 * the agent computes with.** A band is taken at its middle, which is the card's
 * own rule, and a band that is open at the top is taken at its boundary because
 * it has no middle to take.
 *
 * Nothing here writes a unit into a string. Each boundary is a `Measurement`
 * and `formatMeasurement` is the one place a number and a unit are joined, which
 * is amendment A6 and is why the same table reads correctly in either system.
 */

/** Millimetres in a centimetre, for turning a boundary into the unit the schema holds. */
const MM_PER_CM = 10;

/** Millimetres in a metre. */
const MM_PER_M = 1000;

/** Millimetres in an inch, exactly, as the international inch is defined. */
const MM_PER_INCH = 25.4;

/** Inches in a foot. */
const INCHES_PER_FOOT = 12;

/** How a band's two ends are joined into the middle the product plans with. */
const BAND_MIDPOINT_DIVISOR = 2;

/** One banded answer: what the gardener reads, and what it means in centimetres. */
export interface Band {
  /** The stable identity of the band, which an answer is stored as. */
  readonly id: string;
  /** The low end, or null where the band is open at the bottom. */
  readonly from: Measurement | null;
  /** The high end, or null where the band is open at the top. */
  readonly to: Measurement | null;
}

/** A band's two ends in centimetres, which is the unit `containers.depth_cm` holds. */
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

/**
 * The figure the product plans with, in centimetres.
 *
 * The middle of the band where it has two ends, and the boundary itself where
 * it has one. An open band taken at its boundary understates rather than
 * overstates, which is the safe direction: a bed reported shorter than it is
 * costs a crop off the shortlist, and one reported longer costs a crop that
 * does not fit.
 *
 * @param band - The band the gardener picked.
 * @returns Its figure, in centimetres.
 */
export function figureOf(band: Band): number {
  const low = band.from === null ? null : centimetresOf(band.from);
  const high = band.to === null ? null : centimetresOf(band.to);
  if (low !== null && high !== null) return (low + high) / BAND_MIDPOINT_DIVISOR;
  return low ?? high ?? 0;
}

/**
 * The same figure, in the unit the band itself is stated in.
 *
 * A bed is two metres long and its soil is twenty-five centimetres deep, and
 * both sentences are read off the same two tables: the length bands are stated
 * in metres and the depth bands in centimetres, because that is the unit each
 * question is answered in. Converting everything to centimetres to state it
 * back would read "150 cm by 100 cm", which is arithmetically the same and is
 * not what anybody says.
 *
 * `figureOf` stays the centimetre answer, because an area and a volume are
 * computed in one unit and stated in another.
 *
 * @param band - The band the gardener picked.
 * @returns Its figure and the band's own unit, ready for `formatMeasurement`.
 */
export function figureMeasurementOf(band: Band): Measurement {
  const end = band.from ?? band.to;
  if (end === null) throw new Error('A band with neither end.');
  const low = band.from?.value ?? null;
  const high = band.to?.value ?? null;
  const value =
    low !== null && high !== null ? (low + high) / BAND_MIDPOINT_DIVISOR : (low ?? high ?? 0);
  return { value, unit: end.unit };
}

/**
 * Which end a band is open at, or null where it is closed at both.
 *
 * The read-back reads this rather than the two ends itself, because an open band
 * is the one case where the figure the product plans with is not what the
 * gardener answered: "Deeper than 24 in" is planned as 24 in, and stating that
 * back as a flat 24 in tells somebody with a thirty-inch bed their soil is two
 * feet deep.
 *
 * @param band - The band the gardener picked.
 * @returns `low` where it has no floor, `high` where it has no ceiling, null
 *          where it has both.
 */
export function openEndOf(band: Band): 'low' | 'high' | null {
  if (band.from === null) return 'low';
  if (band.to === null) return 'high';
  return null;
}

/**
 * What the band says, in the gardener's own units.
 *
 * @param band - The band.
 * @param units - The gardener's two settings.
 * @param openLow - What an open bottom end is called, such as "Under".
 * @param openHigh - What an open top end is called, such as "Longer than".
 * @param joiner - What sits between two ends, which is the word "to".
 * @returns The label on the control.
 */
export function bandLabel(
  band: Band,
  units: UnitPreferences,
  openLow: string,
  openHigh: string,
  joiner: string,
): string {
  const low = band.from === null ? null : formatMeasurement(band.from, units);
  const high = band.to === null ? null : formatMeasurement(band.to, units);
  if (low !== null && high !== null) return `${low} ${joiner} ${high}`;
  if (high !== null) return `${openLow} ${high}`;
  return `${openHigh} ${low ?? ''}`;
}

/** A length in metres, for the metric tables. */
function metres(value: number): Measurement {
  return { value, unit: 'm' };
}

/** A length in centimetres, for the metric depth table. */
function centimetres(value: number): Measurement {
  return { value, unit: 'cm' };
}

/** A length in feet, for the imperial tables. */
function feet(value: number): Measurement {
  return { value, unit: 'ft' };
}

/** A length in inches, for the imperial depth table. */
function inches(value: number): Measurement {
  return { value, unit: 'in' };
}

/**
 * How long, and how wide.
 *
 * The metric four are the card's own: under 1 m, 1 m to 2 m, 2 m to 4 m,
 * longer than 4 m. Width takes the same four, which is what the card means by
 * "then the same shape for how wide": a bed narrower than a metre is the common
 * case and lands in the first band, and the boundaries are still things a
 * gardener can stand beside and judge.
 *
 * The imperial four are whole feet rather than the metric boundaries converted,
 * which is the rule the card states outright. Three, six and twelve feet are
 * the nearest whole feet to the metric boundaries and all three are lengths a
 * gardener already has a picture of.
 */
const LENGTH_BANDS: Readonly<Record<UnitSystem, readonly Band[]>> = {
  metric: [
    { id: 'under-1m', from: null, to: metres(1) },
    { id: '1m-2m', from: metres(1), to: metres(2) },
    { id: '2m-4m', from: metres(2), to: metres(4) },
    { id: 'over-4m', from: metres(4), to: null },
  ],
  imperial: [
    { id: 'under-3ft', from: null, to: feet(3) },
    { id: '3ft-6ft', from: feet(3), to: feet(6) },
    { id: '6ft-12ft', from: feet(6), to: feet(12) },
    { id: 'over-12ft', from: feet(12), to: null },
  ],
};

/**
 * How deep the soil is.
 *
 * The boundaries are the decision points the curated set actually has. Every
 * crop record states `container_depth_min_cm`, and across the whole catalogue
 * those figures are whole inches: four, six, eight, ten, twelve and twenty-four,
 * because NC State Extension's own Table 18-1 publishes them in inches. So a
 * depth band boundary is not a number chosen for this screen, it is the number
 * that decides whether a crop can be grown, and the imperial table is the
 * source's own figures untouched. The two boundaries a band table cannot carry,
 * six and ten inches, are the middles of the two closed bands, which is the
 * figure `figureOf` plans a bed of that band with.
 *
 * **Twenty-four inches is the catalogue's deepest decision point and the table
 * now carries it.** It used to stop at twelve and stand open above it, so the
 * deepest bed anybody could describe was planned as exactly twelve inches and
 * the cantaloupe and the watermelon, which each state 61 cm, were refused in
 * every band a gardener could pick. A bed deeper than two feet is an ordinary
 * thing to own and there was no way to say so.
 *
 * The metric table rounds those to 10, 20, 30 and 60 centimetres, because a
 * boundary has to be something a gardener can judge by eye and 10.2 is not. That
 * rounding is why `depthSuffices` exists rather than a bare comparison: a bed the
 * metric table calls sixty centimetres deep is the same twenty-four inches the
 * record holds as 61, and comparing the two figures as written refused it.
 */
const DEPTH_BANDS: Readonly<Record<UnitSystem, readonly Band[]>> = {
  metric: [
    { id: 'under-10cm', from: null, to: centimetres(10) },
    { id: '10cm-20cm', from: centimetres(10), to: centimetres(20) },
    { id: '20cm-30cm', from: centimetres(20), to: centimetres(30) },
    { id: '30cm-60cm', from: centimetres(30), to: centimetres(60) },
    { id: 'over-60cm', from: centimetres(60), to: null },
  ],
  imperial: [
    { id: 'under-4in', from: null, to: inches(4) },
    { id: '4in-8in', from: inches(4), to: inches(8) },
    { id: '8in-12in', from: inches(8), to: inches(12) },
    { id: '12in-24in', from: inches(12), to: inches(24) },
    { id: 'over-24in', from: inches(24), to: null },
  ],
};

/**
 * The length bands for a gardener's own unit system.
 *
 * @param system - The length half of the gardener's settings.
 * @returns The bands, in the order they are drawn.
 */
export function lengthBands(system: UnitSystem): readonly Band[] {
  return LENGTH_BANDS[system];
}

/**
 * The depth bands for a gardener's own unit system.
 *
 * @param system - The length half of the gardener's settings.
 * @returns The bands, in the order they are drawn.
 */
export function depthBands(system: UnitSystem): readonly Band[] {
  return DEPTH_BANDS[system];
}

/**
 * One band by its identity, or the first where the identity names none.
 *
 * An answer is stored as the band's own id rather than as its index, because a
 * gardener who changes their unit setting between two runs of this flow would
 * otherwise carry an index into a table it does not belong to.
 *
 * @param bands - The table the answer was picked from.
 * @param id - The stored identity.
 * @returns The band.
 * @throws {Error} When the table is empty, which no table here is and no caller
 *         can produce: both are module constants with bands in them.
 */
export function bandById(bands: readonly Band[], id: string): Band {
  const band = bands.find((candidate) => candidate.id === id) ?? bands[0];
  if (band === undefined) throw new Error('A band table with no bands in it.');
  return band;
}

/** How many decimals a size is stated to. One, because every band boundary is coarse. */
const SIZE_DECIMALS = 1;

/**
 * A stored figure in centimetres, stated in the unit its own question is asked in.
 *
 * Not `figureMeasurementOf`, and the difference matters: that answers the band's
 * own middle, which is what the product plans with, and this answers the figure
 * the record really holds. A container's own row states the band, because
 * pressing it re-asks the band question; the list above it states the size, and
 * a size restated through a band would report a bed the record holds as 35 cm
 * deep as being 45 cm deep.
 *
 * The unit is the band's rather than the centimetres the column keeps, so a bed
 * a metre and a half long reads `1.5 m` and never `150 cm`. That is the same
 * rule `figureMeasurementOf` keeps and for the same reason.
 *
 * @param band - The band the figure falls in, which names the unit.
 * @param cm - The stored figure, in centimetres.
 * @returns The figure in that band's own unit.
 * @throws {Error} When the band has neither end, which no band here has.
 */
export function figureInBandUnit(band: Band, cm: number): Measurement {
  const end = band.from ?? band.to;
  if (end === null) throw new Error('A band with neither end.');
  const perUnit = centimetresOf({ value: 1, unit: end.unit });
  return { value: Number((cm / perUnit).toFixed(SIZE_DECIMALS)), unit: end.unit };
}

/**
 * Which band a stored figure was answered as.
 *
 * The inverse of `figureOf`, and the reason a container's own screen can state
 * a size back and let a gardener correct it: the row has to mark the answer that
 * stands, and what stands is a band rather than a figure. A figure is inside a
 * band where it is at or above the low end and below the high end, and an open
 * end is unbounded on that side, so exactly one band holds any figure.
 *
 * It answers the first band where the figure is out of range of every one of
 * them, which nothing can produce from an answer this product wrote: the figure
 * is always a band's own middle or its boundary. A gardener who changed their
 * unit setting between two runs is the case that gets close, and the tables are
 * not converted copies of each other, so the answer is the nearest honest band
 * rather than a refusal.
 *
 * @param bands - The table to read the figure against.
 * @param cm - The figure the space carries, in centimetres.
 * @returns The band that holds it.
 * @throws {Error} When the table is empty, which no table here is.
 */
export function bandHolding(bands: readonly Band[], cm: number): Band {
  const held = bands.find((band) => {
    const low = band.from === null ? null : centimetresOf(band.from);
    const high = band.to === null ? null : centimetresOf(band.to);
    return (low === null || cm >= low) && (high === null || cm < high);
  });
  const band = held ?? bands[0];
  if (band === undefined) throw new Error('A band table with no bands in it.');
  return band;
}

/** Square centimetres in a square metre, for stating a growing area. */
const SQUARE_CM_PER_SQUARE_M = 10_000;

/** Square centimetres in a square yard, which is 36 inches squared. */
const SQUARE_CM_PER_SQUARE_YARD = (MM_PER_INCH * INCHES_PER_FOOT * 3) ** 2 / MM_PER_CM ** 2;

/** How many decimals a growing area is stated to. One, because the bands are coarse. */
const AREA_DECIMALS = 1;

/**
 * The growing area of one container, in the gardener's own unit of area.
 *
 * Computed and never asked, which is the card's own note against this figure.
 * The unit is the one `areaUnitName` names, so the square yard is imperial's
 * answer and the square metre is metric's, exactly as `formatWaterOverArea`
 * already reasons: those are the two areas a bed is thought of in.
 *
 * @param lengthCm - The length figure, in centimetres.
 * @param widthCm - The width figure, in centimetres.
 * @param units - The gardener's two settings.
 * @returns The area as a bare number, for the sentence that names its unit.
 */
export function growingArea(lengthCm: number, widthCm: number, units: UnitPreferences): string {
  const squareCentimetres = lengthCm * widthCm;
  const per = units.length === 'imperial' ? SQUARE_CM_PER_SQUARE_YARD : SQUARE_CM_PER_SQUARE_M;
  return (squareCentimetres / per).toFixed(AREA_DECIMALS);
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
