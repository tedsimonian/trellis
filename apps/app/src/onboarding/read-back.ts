import type { CropRecord } from '@trellis/crop-schema/pure';
import { formatArea, formatMeasurement, type UnitPreferences } from '@trellis/domain';

import {
  AREA_EACH,
  CONTAINER_PLURAL,
  CONTAINER_SINGULAR,
  DEEPER_THAN,
  GROWING_AREA,
  OVERHEAD,
  OVERHEAD_VALUE,
  SHADED_FROM,
  SHADED_FROM_VALUE,
  SIZE_JOINER,
  SOIL_DEPTH,
  UNDER,
  containerPhrase,
  deepEnoughLine,
  tooShallowLine,
} from './copy';
import {
  bandById,
  depthBands,
  figureMeasurementOf,
  figureOf,
  growingArea,
  lengthBands,
  openEndOf,
  type Band,
} from './bands';
import type { OnboardingAnswers } from './answers';
import { depthSuffices } from './depth';
import { isBed } from './questions';

/**
 * What the product has, said back before it writes anything down.
 *
 * The card is emphatic about why this screen exists: "A number the product will
 * plan with is never held back from the person whose garden it is", and "the
 * band is what the gardener can answer honestly, the figure is what the agent
 * computes with. Showing the figure is what lets them catch a band they
 * misjudged."
 *
 * So every row here is a figure rather than the band it came from, and the one
 * line under them is read off a curated record. Nothing is rounded into
 * existence: `formatMeasurement` is the one place a number and a unit are
 * joined, and the growing area is computed from the two length figures rather
 * than asked for.
 */

/** How deep a bed is stated in, which is the unit the schema holds. */
const CENTIMETRES = 'cm' as const;

/**
 * One run of a row's answer: a figure, or the words standing around it.
 *
 * The answer is runs and not one string because the card marks the measurements
 * out of the words beside them: `1.5 m` **by** `0.6 m` sets both lengths apart
 * and leaves the joiner alone, `0.9 m²` **each** sets the area apart and leaves
 * the word after it, and `one side` and `open sky` are not measurements at all
 * and are set apart from nothing. A value assembled into one string before it
 * reaches a `Text` cannot say any of that, which is what it used to do.
 */
export interface AnswerRun {
  readonly text: string;
  /** True where the run is a measurement, which is what the row marks out. */
  readonly measured: boolean;
}

/** One row of the read-back: what it is, and the answer in its runs. */
export interface ReadBackRow {
  readonly name: string;
  readonly answer: readonly AnswerRun[];
}

/** A measurement, which the row marks out. */
function measured(text: string): AnswerRun {
  return { text, measured: true };
}

/** The words around one, which it does not. */
function words(text: string): AnswerRun {
  return { text, measured: false };
}

/**
 * How deep the soil is, in the words the gardener answered in.
 *
 * A closed band is its middle figure and nothing else, which is the card's own
 * rule and its own reason: "showing the figure is what lets them catch a band
 * they misjudged". A band open at one end has no middle, so the figure the
 * product plans with is the boundary itself, and a boundary printed bare is a
 * claim the gardener never made. Somebody who pressed "Deeper than 24 in" is not
 * told their soil is 24 in; they are told back what they pressed, with the
 * planning figure still marked out inside it.
 *
 * The open end keeps the word from the control it was pressed on, so the row and
 * the answer are the same sentence rather than two wordings of one.
 *
 * @param band - The depth band the gardener picked.
 * @param units - The gardener's two settings.
 * @returns The runs of the row's answer.
 */
function depthAnswer(band: Band, units: UnitPreferences): readonly AnswerRun[] {
  const figure = measured(formatMeasurement(figureMeasurementOf(band), units));
  const end = openEndOf(band);
  if (end === null) return [figure];
  return [words(`${end === 'low' ? UNDER : DEEPER_THAN} `), figure];
}

/**
 * Everything the read-back screen draws.
 *
 * Rows and nothing else above the verdict, because the card draws it that way:
 * `scenario-four-questions.html` states the space itself as the first pair of
 * the same list, "Two raised beds" against "1.5 m by 0.6 m", rather than as a
 * heading with the figures under it. The card's own heading is the sentence
 * "Here is what I have", which is a constant and not a figure, so it is the
 * screen's to write rather than this module's to return.
 */
export interface ReadBack {
  readonly rows: readonly ReadBackRow[];
  /** Whether the deepest curated crop fits, with both figures in it. */
  readonly depthLine: string;
}

/** What several of one kind of container are called, or one of them. */
export function containerNoun(kind: keyof typeof CONTAINER_PLURAL, count: number): string {
  return count === 1 ? CONTAINER_SINGULAR[kind] : CONTAINER_PLURAL[kind];
}

/** A length in centimetres, in the gardener's own units. */
export function lengthIn(centimetres: number, units: UnitPreferences): string {
  return formatMeasurement({ value: centimetres, unit: CENTIMETRES }, units);
}

/**
 * The crop that roots deepest of everything curated, and how deep it wants.
 *
 * The card names the cherry tomato at 31 cm, which is that record's own
 * `container_depth_min_cm`. It is whichever record states the largest, so a
 * catalogue that gains a deeper crop moves the sentence without anybody
 * editing it.
 *
 * @param catalogue - Every curated record.
 * @returns The crop and its figure, or null where no record states one.
 */
export function deepestRooting(
  catalogue: readonly CropRecord[],
): { readonly crop: CropRecord; readonly depthCm: number } | null {
  let deepest: { readonly crop: CropRecord; readonly depthCm: number } | null = null;
  for (const crop of catalogue) {
    const wants = crop.suitability.container_depth_min_cm;
    if (wants === undefined) continue;
    if (deepest === null || wants > deepest.depthCm) deepest = { crop, depthCm: wants };
  }
  return deepest;
}

/**
 * The read-back, or null where the flow has not been told enough to draw one.
 *
 * @param answers - Everything said so far.
 * @param units - The gardener's own units, which pick the band table and the words.
 * @param catalogue - Every curated record, for the line under the rows.
 * @returns What the screen draws.
 */
export function readBackRows(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  catalogue: readonly CropRecord[],
): ReadBack | null {
  const { containerKind, count, depthBandId, beside } = answers;
  if (containerKind === null || count === null || depthBandId === null || beside === null) {
    return null;
  }
  const depthBand = bandById(depthBands(units.length), depthBandId);
  const depthCm = figureOf(depthBand);
  const lengths = lengthBands(units.length);
  const bed =
    isBed(containerKind) && answers.lengthBandId !== null && answers.widthBandId !== null
      ? {
          length: bandById(lengths, answers.lengthBandId),
          width: bandById(lengths, answers.widthBandId),
        }
      : null;

  // The space itself is the first pair, and its answer is empty on a container:
  // the card asks a container only for its depth, so there is no size to state.
  const rows: ReadBackRow[] = [
    {
      name: containerPhrase(count, containerNoun(containerKind, count)),
      answer:
        bed === null
          ? []
          : [
              measured(formatMeasurement(figureMeasurementOf(bed.length), units)),
              words(` ${SIZE_JOINER} `),
              measured(formatMeasurement(figureMeasurementOf(bed.width), units)),
            ],
    },
    { name: SOIL_DEPTH, answer: depthAnswer(depthBand, units) },
  ];
  if (bed !== null) {
    const area = formatArea(growingArea(figureOf(bed.length), figureOf(bed.width), units), units);
    rows.push({
      name: GROWING_AREA,
      answer: count === 1 ? [measured(area)] : [measured(area), words(` ${AREA_EACH}`)],
    });
  }
  rows.push({ name: SHADED_FROM, answer: [words(SHADED_FROM_VALUE[beside])] });
  if (answers.above !== null) {
    rows.push({ name: OVERHEAD, answer: [words(OVERHEAD_VALUE[answers.above])] });
  }

  return { rows, depthLine: depthVerdict(catalogue, depthCm, units) };
}

/**
 * Whether the deepest curated crop fits in what the gardener described.
 *
 * It states the shortfall and stops. It never refuses and never narrows the
 * shortlist early, because the shortlist two steps later is where a crop is
 * chosen and this screen has no business deciding for it.
 *
 * The verdict is `depthSuffices`, which is the shortlist's own comparison. This
 * line and that list would otherwise disagree about the same bed on two screens
 * a step apart.
 *
 * @param catalogue - Every curated record.
 * @param depthCm - What the gardener's container is.
 * @param units - Their own units.
 * @returns The line under the rows.
 */
function depthVerdict(
  catalogue: readonly CropRecord[],
  depthCm: number,
  units: UnitPreferences,
): string {
  const deepest = deepestRooting(catalogue);
  if (deepest === null) return '';
  const name = deepest.crop.common_name.toLowerCase();
  return depthSuffices(deepest.depthCm, depthCm)
    ? deepEnoughLine(name, lengthIn(deepest.depthCm, units))
    : tooShallowLine(name, lengthIn(deepest.depthCm, units));
}
