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

/**
 * What a gardener said about how big a container is, and the figure it means.
 *
 * **The answer is the source of truth and the centimetre figure is a derivation
 * from it.** That is the captain's own reading of 12 September 2026: "our
 * database, the APIs we use are all sources of truth and must be deterministic
 * in nature. Same with how we calculate our container sizes, all those are
 * coming from the user itself, or from what the user selects." A container that
 * stored only the figure could not be corrected when the derivation changed,
 * because working out which band produced a given number means recognising the
 * constant the old rule used, which is guessing provenance from a value.
 *
 * So a container carries both: the band it was answered as, and the figure that
 * band means. Nothing downstream has to change to read a number, and a rule
 * correction re-derives every row from what the gardener really said. `redrawn`
 * is that re-derivation and it is the whole point of this module.
 *
 * **A figure with no band beside it is a measurement somebody stated**, not a
 * band whose identity was lost. The two are different answers and both are
 * sources of truth: every garden in `data/fixtures` states its containers in
 * centimetres, and a row written by a gardener pressing a band carries that
 * band. `sizeAnswerFor` is the one place the difference is read, so no surface
 * interprets an absent band for itself.
 *
 * ---------------------------------------------------------------------------
 * The bands themselves.
 * ---------------------------------------------------------------------------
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
 * **Only the top of a table is ever open.** A band that reads `Under 10 cm` is
 * nought to ten and is closed at both ends, because nothing a gardener owns is
 * shorter than nothing, so it has a middle like every other closed band and is
 * taken at it. It is `Band.from` being a `Measurement` rather than a nullable
 * one that keeps that true of every table here.
 *
 * Nothing here writes a unit into a string. Each boundary is a `Measurement`
 * and `formatMeasurement` is the one place a number and a unit are joined, which
 * is amendment A6 and is why the same table reads correctly in either system.
 *
 * It lives in `@trellis/domain` rather than in the app because the tables are
 * the derivation rule: anything holding a container has to be able to work its
 * figures out again from its answers, and a table the app owned alone would put
 * that beyond the reach of every other reader.
 * `apps/app/src/onboarding/bands.ts` re-exports it, because that is the module
 * onboarding reads its figures from.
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

/**
 * The middle of a band, which is the figure a band with two ends plans with.
 *
 * Exported because the sun question asks a band of hours rather than a band of
 * lengths, so it cannot go through `figureOf` at all, and a second `/ 2` written
 * beside its own table would be a second rule to keep in step with this one.
 *
 * @param low - The band's low end.
 * @param high - Its high end, in the same unit.
 * @returns The figure between them.
 */
export function middleOf(low: number, high: number): number {
  return (low + high) / BAND_MIDPOINT_DIVISOR;
}

/**
 * The bottom of a bottom band, because no container is smaller than nothing.
 *
 * The same reading `SUN_HOURS` takes of `Less than 4 hours` in the app's own
 * `onboarding/answers.ts`, and it is here for the same reason: a band left open
 * is planned at its one boundary, and a bottom band's one boundary is the most
 * it can be. So a table that leaves its first band open reports every gardener
 * who picks it as owning the largest container that answer allows.
 */
const NOTHING_AT_ALL = 0;

/** One banded answer: what the gardener reads, and what it means in centimetres. */
export interface Band {
  /** The stable identity of the band, which an answer is stored as. */
  readonly id: ContainerLengthBand | ContainerDepthBand;
  /** The low end, which is `NOTHING_AT_ALL` on the first band of a table. */
  readonly from: Measurement;
  /** The high end, or null where the band is open at the top. */
  readonly to: Measurement | null;
}

/** Which of a container's three size answers is being read. */
export type SizeDimension = 'length' | 'width' | 'depth';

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
 * The middle of the band, and its floor where it is open at the top and has no
 * middle to take. Both readings are at most what the gardener said: a band taken
 * at its middle cannot exceed the band, and the one open band in a table is
 * taken at the least it can be. That is the safe direction, because a bed
 * reported shorter than it is costs a crop off the shortlist and one reported
 * longer costs a crop that does not fit, and it is only true of a table whose
 * bottom band states its own nought.
 *
 * @param band - The band the gardener picked.
 * @returns Its figure, in centimetres.
 */
export function figureOf(band: Band): number {
  const low = centimetresOf(band.from);
  if (band.to === null) return low;
  return middleOf(low, centimetresOf(band.to));
}

/**
 * What the band says, in the gardener's own units.
 *
 * A band that starts at nothing reads `Under 10 cm` rather than naming both of
 * its ends, because `0 cm to 10 cm` states a nought no gardener needs to read.
 * So the label is the one place the bottom band is still spoken of as open, and
 * the figure it plans with is not.
 *
 * @param band - The band.
 * @param units - The gardener's two settings.
 * @param openLow - What a band starting at nothing is called, such as "Under".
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
  const low = formatMeasurement(band.from, units);
  if (band.to === null) return `${openHigh} ${low}`;
  const high = formatMeasurement(band.to, units);
  if (band.from.value === NOTHING_AT_ALL) return `${openLow} ${high}`;
  return `${low} ${joiner} ${high}`;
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

/** One band of the length table, whose identity the schema holds as a type. */
export interface LengthBand extends Band {
  readonly id: ContainerLengthBand;
}

/** One band of the depth table, whose identity the schema holds as a type. */
export interface DepthBand extends Band {
  readonly id: ContainerDepthBand;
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
 * six and ten inches, are the middles of the four-to-eight and eight-to-twelve
 * bands, which is the figure `figureOf` plans a bed of either band with.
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

/** Every system a table is written for, which is what a sweep over both walks. */
const BOTH_SYSTEMS: readonly UnitSystem[] = ['metric', 'imperial'];

/**
 * The length bands for a gardener's own unit system.
 *
 * @param system - The length half of the gardener's settings.
 * @returns The bands, in the order they are drawn.
 */
export function lengthBands(system: UnitSystem): readonly LengthBand[] {
  return LENGTH_BANDS[system];
}

/**
 * The depth bands for a gardener's own unit system.
 *
 * @param system - The length half of the gardener's settings.
 * @returns The bands, in the order they are drawn.
 */
export function depthBands(system: UnitSystem): readonly DepthBand[] {
  return DEPTH_BANDS[system];
}

/**
 * The table one question is answered from, in one system.
 *
 * @param dimension - Which of the three the question asks about.
 * @param system - The length half of the gardener's settings.
 * @returns The bands, in the order they are drawn.
 */
export function bandsFor(dimension: SizeDimension, system: UnitSystem): readonly Band[] {
  return dimension === 'depth' ? depthBands(system) : lengthBands(system);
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
export function bandById<TBand extends Band>(bands: readonly TBand[], id: string): TBand {
  const band = bands.find((candidate) => candidate.id === id) ?? bands[0];
  if (band === undefined) throw new Error('A band table with no bands in it.');
  return band;
}

/**
 * The band one stored identity names, whichever system wrote it.
 *
 * The lookup a stored answer takes, and it is deliberately not the one the
 * screens take. A drawn table is the gardener's own system, because that is what
 * they are choosing from; a band already answered belongs to whichever system
 * they were on when they pressed it, and reading it against today's table would
 * make a metric answer unreadable to a gardener who has since moved to feet. The
 * two tables share no identity at all, so an identity settles both which band it
 * is and which system it came from.
 *
 * @param dimension - Which of the three the band answers.
 * @param id - The stored identity, which the schema types to that dimension's vocabulary.
 * @returns The band.
 * @throws {Error} When no table holds it, which the type system already refuses.
 */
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

/** How many decimals a size is stated to. One, because every band boundary is coarse. */
const SIZE_DECIMALS = 1;

/**
 * A stored figure in centimetres, stated in another unit.
 *
 * Not `figureOf`, and the difference matters: that answers the band's own
 * middle, which is what the product plans with, and this answers the figure the
 * record really holds. A container's own row states the band, because pressing
 * it re-asks the band question; the list above it states the size, and a size
 * restated through a band would report a bed the record holds as 35 cm deep as
 * being 45 cm deep.
 *
 * The unit is the question's rather than the centimetres the column keeps, so a
 * bed a metre and a half long reads `1.5 m` and never `150 cm`. Setting up's own
 * read-back stated the planning figure in that same unit until the captain's
 * playtest of 5 September 2026, and the pair of readings that did it went out of
 * this file with it.
 *
 * @param cm - The stored figure, in centimetres.
 * @param unit - The unit to state it in.
 * @returns The figure in that unit.
 */
export function figureInUnit(cm: number, unit: MeasurementUnit): Measurement {
  const perUnit = centimetresOf({ value: 1, unit });
  return { value: Number((cm / perUnit).toFixed(SIZE_DECIMALS)), unit };
}

/**
 * The unit one size question is asked in, in one system.
 *
 * Read off the table rather than declared beside it, because every band in a
 * table states its ends in one unit and a second list of those units would be a
 * second thing to keep in step. A length is asked in metres or feet and a depth
 * in centimetres or inches, and `everyBandInATableSharesItsUnit` in the test
 * beside this file is what holds that true of a table somebody adds a band to.
 *
 * @param dimension - Which of the three.
 * @param system - The length half of the gardener's settings.
 * @returns The unit, such as `m` or `in`.
 * @throws {Error} When the table is empty, which no table here is.
 */
export function unitAsked(dimension: SizeDimension, system: UnitSystem): MeasurementUnit {
  const first = bandsFor(dimension, system)[0];
  if (first === undefined) throw new Error('A band table with no bands in it.');
  return first.from.unit;
}

/**
 * What the gardener said about one of a container's dimensions.
 *
 * Two answers rather than one figure, and both are sources of truth. A band is
 * what the product asks for, and the figure beside it is derived. A measurement
 * is what a garden described outside the app states, which is every fixture in
 * `data/fixtures`, and there the figure is the answer.
 *
 * There is deliberately no third member for "nobody said". A dimension nobody
 * was asked about carries no answer at all, which is `sizeAnswerFor` returning
 * null: a pot has no length and neither had any container described before
 * 24 August 2026.
 */
export type SizeAnswer =
  | {
      readonly kind: 'band';
      /** The band the gardener pressed. */
      readonly band: Band;
    }
  | {
      readonly kind: 'measured';
      /** The figure somebody stated, in the centimetres the schema holds. */
      readonly cm: number;
    };

/** The three columns one dimension is answered by, as a container carries them. */
interface StoredDimension {
  readonly cm: number | undefined;
  readonly band: ContainerLengthBand | ContainerDepthBand | undefined;
}

/** Which pair of fields on the record each dimension is. */
function storedDimension(container: Container, dimension: SizeDimension): StoredDimension {
  if (dimension === 'depth') return { cm: container.depth_cm, band: container.depth_band };
  if (dimension === 'length') return { cm: container.length_cm, band: container.length_band };
  return { cm: container.width_cm, band: container.width_band };
}

/**
 * What the gardener said about one dimension of one container, or null where
 * nobody was asked.
 *
 * The one place an absent band is read, so no surface decides for itself what
 * the absence means. It means the figure beside it is the answer, which the
 * schema's own invariant guarantees: a band may not be stored without its
 * figure, and `0056_what_the_gardener_said_about_a_container.sql` cleared every
 * row written before the band was kept rather than inventing one for it.
 *
 * @param container - The container.
 * @param dimension - Which of the three.
 * @returns The answer, or null where the container carries none.
 */
export function sizeAnswerFor(container: Container, dimension: SizeDimension): SizeAnswer | null {
  const { cm, band } = storedDimension(container, dimension);
  if (cm === undefined) return null;
  return band === undefined
    ? { kind: 'measured', cm }
    : { kind: 'band', band: bandNamed(dimension, band) };
}

/**
 * The figure one answer means, in centimetres.
 *
 * The one derivation, so the flow that writes a container and the sweep that
 * re-derives one cannot disagree about what a band is worth.
 *
 * @param answer - What the gardener said.
 * @returns The figure, in centimetres.
 */
export function figureFor(answer: SizeAnswer): number {
  return answer.kind === 'band' ? figureOf(answer.band) : answer.cm;
}

/**
 * The unit one answer is stated back in, for a gardener on this system.
 *
 * A band states itself in its own unit, because that is the unit it was pressed
 * in and restating it through another one rounds a figure twice. A measurement
 * has no unit of its own on the record, so it takes the unit its own question is
 * asked in, which is what a gardener reading the row expects to see.
 *
 * @param answer - What the gardener said.
 * @param dimension - Which of the three it answers.
 * @param system - The length half of the gardener's settings.
 * @returns The unit.
 */
export function unitOfAnswer(
  answer: SizeAnswer,
  dimension: SizeDimension,
  system: UnitSystem,
): MeasurementUnit {
  return answer.kind === 'band' ? answer.band.from.unit : unitAsked(dimension, system);
}

/** The figures a container's own record carries, which is what every reader of a size reads. */
export interface ContainerFigures {
  /** How deep a plant can root in it, in centimetres. */
  readonly depthCm: number;
  /** How long one of them is in centimetres, or null where nobody was asked. */
  readonly lengthCm: number | null;
  /** How wide one of them is in centimetres, or null where nobody was asked. */
  readonly widthCm: number | null;
  /**
   * How much it holds in litres, or null where nothing here could work one out.
   *
   * Null is "the product cannot derive this" rather than "it holds nothing". A
   * container with no length and no width states no box to multiply out, and a
   * garden described outside the app states the volume itself: every bed in
   * `data/fixtures` carries a volume and no sides at all.
   */
  readonly volumeL: number | null;
}

/**
 * Every figure a container's stored answers come to.
 *
 * The volume is derived from the other three rather than carried, which is the
 * rule `bedVolumeLitres` already states: a bed's volume is a box the product can
 * multiply out and a pot's is not. It is derived exactly where both sides are
 * there, because those two and the depth are the whole of the multiplication,
 * and a container missing either states a volume nothing here derived.
 *
 * @param container - The container, for its answers and its kind.
 * @returns The four figures.
 * @throws {Error} When the container states no depth, which its own schema refuses.
 */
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

/**
 * The same container with every figure worked out again from what the gardener
 * said.
 *
 * **This is why the answers are stored at all.** The day a derivation changes,
 * every container in the product moves to the figure the new rule gives without
 * anything having to work out which band an old number came from. It happened
 * once already, on 12 September 2026, when a bottom-open band stopped being
 * planned at an invented top end; there was no honest way to correct the rows
 * that day, and this is the answer to that.
 *
 * A container answered by measurement comes back unchanged, because there is no
 * rule between the gardener and the figure to change. So does a volume nothing
 * could work out: a bed that states one and no sides keeps it, because that
 * figure is the record's own rather than this module's.
 *
 * @param container - The container as it stands.
 * @returns The container, with its figures re-derived.
 */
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

/**
 * Whether an identity names a band of the length table.
 *
 * The narrowing a stored length or width answer takes on its way out of a row,
 * where the column is typed and the value that came back is a string.
 *
 * @param id - The value read back.
 * @returns True where it is one of the length bands.
 */
export function isLengthBand(id: string): id is ContainerLengthBand {
  return containerLengthBandSchema.safeParse(id).success;
}

/**
 * Whether an identity names a band of the depth table.
 *
 * @param id - The value read back.
 * @returns True where it is one of the depth bands.
 */
export function isDepthBand(id: string): id is ContainerDepthBand {
  return containerDepthBandSchema.safeParse(id).success;
}
