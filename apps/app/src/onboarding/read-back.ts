import type { CropRecord } from '@trellis/crop-schema/pure';
import { formatArea, formatMeasurement, type UnitPreferences } from '@trellis/domain';

import { measured, words, type AnswerRun, type TableFigure } from '../figures';
import {
  AREA_EACH,
  CONTAINER_PLURAL,
  CONTAINER_SINGULAR,
  DEEPER_THAN,
  GROWING_AREA,
  MY_OWN_GUESS,
  OVER,
  OVERHEAD,
  OVERHEAD_VALUE,
  SHADED_FROM,
  SHADED_FROM_VALUE,
  SIZE_JOINER,
  SOIL_DEPTH,
  SUN_A_DAY,
  UNDER,
  containerPhrase,
  deepEnoughLine,
  hoursPhrase,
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
import {
  answered,
  sunHoursFrom,
  type OnboardingAnswers,
  type SunHoursAnswer,
} from './answers';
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
 * The band picked for the sun, said back as the figure the product will plan
 * with.
 *
 * The same rule the depth row keeps, for the same stated reason: "the band is
 * what the gardener can answer honestly, the figure is what the agent computes
 * with. Showing the figure is what lets them catch a band they misjudged." So a
 * closed band is its middle figure and nothing else.
 *
 * The two departures are the two bands with nothing in the middle of them.
 * `over_8h` is open at the top and takes the word from the control it was
 * pressed on, exactly as a depth band open at one end does. `not_sure` is not a
 * measurement at all: nobody watched the bed, so printing a bare figure would be
 * the product telling the gardener something they never said. It is marked as
 * the product's own guess instead, with the figure it is guessing still shown,
 * which is what makes it correctable on the space's own settings later.
 *
 * @param answer - The band the gardener pressed.
 * @returns The runs of the row's answer.
 */
function sunAnswer(answer: SunHoursAnswer): readonly AnswerRun[] {
  const figure = measured(hoursPhrase(sunHoursFrom(answer)));
  if (answer === 'not_sure') return [figure, words(`, ${MY_OWN_GUESS}`)];
  if (answer === 'over_8h') return [words(`${OVER} `), figure];
  return [figure];
}

/**
 * Everything the read-back screen draws.
 *
 * Rows and nothing else above the verdict, because the card draws it that way:
 * `scenario-four-questions.html` states the space itself as the first pair of
 * the same list, "Two raised beds" against "1.5 m by 1 m", rather than as a
 * heading with the figures under it. The card's own heading is the sentence
 * "Here is what I have", which is a constant and not a figure, so it is the
 * screen's to write rather than this module's to return.
 */
export interface ReadBack {
  readonly rows: readonly TableFigure[];
  /** Whether the deepest crop this space is on offer for fits, with both figures in it. */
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
 * The crop that roots deepest of the ones on offer, and how deep it wants.
 *
 * Whichever of them states the largest `container_depth_min_cm`, so a catalogue
 * that gains a deeper crop moves the sentence without anybody editing it.
 *
 * **The ones on offer, never the whole catalogue.** Which crops are on offer is
 * `offeredBeforeDepth` in `shortlist.ts` and is settled before this is asked;
 * see `depthVerdict` below for what the difference costs.
 *
 * @param offered - The crops this space would really be offered today.
 * @returns The crop and its figure, or null where no record states one.
 */
export function deepestRooting(
  offered: readonly CropRecord[],
): { readonly crop: CropRecord; readonly depthCm: number } | null {
  let deepest: { readonly crop: CropRecord; readonly depthCm: number } | null = null;
  for (const crop of offered) {
    const wants = crop.suitability.container_depth_min_cm;
    if (wants === undefined) continue;
    if (deepest === null || wants > deepest.depthCm) deepest = { crop, depthCm: wants };
  }
  return deepest;
}

/**
 * The read-back, or null where the flow has not been told enough to draw one.
 *
 * The crops are handed in rather than read here, because which of them this
 * space would really be offered is the shortlist's own judgement and this module
 * may not take a second one. `readBackFrom` in `facts.ts` is the one caller that
 * joins the two.
 *
 * @param answers - Everything said so far.
 * @param units - The gardener's own units, which pick the band table and the words.
 * @param offered - The crops this space would really be offered, for the line under the rows.
 * @returns What the screen draws.
 */
export function readBackRows(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  offered: readonly CropRecord[],
): ReadBack | null {
  const given = answered(answers, ['containerKind', 'count', 'depthBandId', 'sunHours', 'beside']);
  if (given === null) return null;
  const { containerKind, count, depthBandId, beside } = given;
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
  const rows: TableFigure[] = [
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
  rows.push({ name: SUN_A_DAY, answer: sunAnswer(given.sunHours) });
  rows.push({ name: SHADED_FROM, answer: [words(SHADED_FROM_VALUE[beside])] });
  if (answers.above !== null) {
    rows.push({ name: OVERHEAD, answer: [words(OVERHEAD_VALUE[answers.above])] });
  }

  return { rows, depthLine: depthVerdict(offered, depthCm, units) };
}

/**
 * Whether the deepest crop this space is on offer for fits what was described.
 *
 * It states the shortfall and stops. It never refuses and never narrows the
 * shortlist early, because the shortlist two steps later is where a crop is
 * chosen and this screen has no business deciding for it.
 *
 * The verdict is `depthSuffices`, which is the shortlist's own comparison. This
 * line and that list would otherwise disagree about the same bed on two screens
 * a step apart.
 *
 * **The comparison is against what this space would really be offered.**
 * Captain's decision, 24 August 2026. It was the whole catalogue until then, and
 * the catalogue has a cliff in it rather than a spread: two records ask for
 * 61 cm and every other one asks for 30.5 cm or less, so reading the whole of it
 * picked 61 for every gardener whatever they were describing, and four of the
 * five depth bands fall short of 61 in both unit systems. Four gardeners in five
 * were therefore told their bed was shallow on the strength of a melon they had
 * never chosen and, in a pot or a tray, could never grow.
 *
 * A line with nothing to be about is no line at all, which is the same silence
 * `readBackRows` already kept for a catalogue that stated no depth: an empty
 * string, and the screen draws nothing.
 *
 * @param offered - The crops this space would really be offered today.
 * @param depthCm - What the gardener's container is.
 * @param units - Their own units.
 * @returns The line under the rows.
 */
function depthVerdict(
  offered: readonly CropRecord[],
  depthCm: number,
  units: UnitPreferences,
): string {
  const deepest = deepestRooting(offered);
  if (deepest === null) return '';
  const name = deepest.crop.common_name.toLowerCase();
  return depthSuffices(deepest.depthCm, depthCm)
    ? deepEnoughLine(name, lengthIn(deepest.depthCm, units))
    : tooShallowLine(name, lengthIn(deepest.depthCm, units));
}
