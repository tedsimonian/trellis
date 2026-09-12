import type { CropRecord } from '@trellis/crop-schema/pure';
import { CONTAINER_KIND_NAMES, minutesAWeekOf, type UnitPreferences } from '@trellis/domain';

import { answered, sunHoursFrom, type OnboardingAnswers } from './answers';
import { bandById, depthBands, figureOf, lengthIn } from './bands';
import {
  shortlistFor,
  struggleFor,
  type Shortlist,
  type SpaceFacts,
  type Struggle,
} from './shortlist';

/**
 * The space as the shortlist sees it, built from what the gardener has said.
 *
 * It sits between the answers and the narrowing rule so that neither knows
 * about the other: `shortlist.ts` takes physical facts and never an answer, and
 * the screens take a shortlist and never a band. It is also the one place that
 * turns a band into a depth, off the same table the size questions offered.
 */

/**
 * The physical facts, or null before the gardener has given them.
 *
 * @param answers - Everything said so far.
 * @param units - The gardener's own units, which pick the band table.
 * @param today - The day the shortlist is being asked on.
 * @returns The facts, or null.
 */
function spaceFactsFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  today: Date,
): SpaceFacts | null {
  const given = answered(answers, [
    'place',
    'containerKind',
    'exposure',
    'depthBandId',
    'sunHours',
  ]);
  if (given === null) return null;
  return {
    exposure: given.exposure,
    // One container, because that is what this flow describes: the gardener
    // answers one kind and one depth and every container in the space is that.
    // A space that already exists can hold several, which is why the field is a
    // list at all.
    containers: [
      {
        kind: given.containerKind,
        depthCm: figureOf(bandById(depthBands(units.length), given.depthBandId)),
      },
    ],
    // The gardener's own answer, from the bands at question three, and nothing
    // where they said they had not watched the bed. It was one assumed figure
    // for every garden in the product until 25 August 2026, which meant the
    // shortlist narrowed a north-facing yard and a roof terrace against the same
    // six hours, and it stayed that figure for the vague answer until 12
    // September 2026.
    sunHours: sunHoursFrom(given.sunHours),
    climate: given.place.climate,
    today,
  };
}

/**
 * The shortlist for these answers, or null before there are enough of them.
 *
 * @param answers - Everything said so far.
 * @param units - The gardener's own units.
 * @param catalogue - Every curated crop.
 * @param today - The day the shortlist is being asked on, which narrows it.
 * @returns The three groups, or null.
 */
export function shortlistFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  catalogue: readonly CropRecord[],
  today: Date,
): Shortlist | null {
  const facts = spaceFactsFrom(answers, units, today);
  const given = answered(answers, ['timeInvestment', 'containerKind']);
  if (facts === null || given === null) return null;
  return shortlistFor({
    catalogue,
    facts,
    // Setting up stopped asking what a bed is for on 5 September 2026, and
    // `trying_it` is what an unasked bed means.
    purpose: 'trying_it',
    // Crossed here, once, because the shortlist reads a figure and the gardener
    // gave three parts. Every other consumer of this answer reads the same
    // figure, so there is one crossing per caller rather than one per reader.
    minutesAWeek: minutesAWeekOf(given.timeInvestment),
    depthOf: (centimetres) => lengthIn(centimetres, units),
    containerName: CONTAINER_KIND_NAMES[given.containerKind],
  });
}

/**
 * How one crop struggles in the space these answers describe, or null where it
 * does not.
 *
 * The same question `shortlistFrom` puts to every crop, asked about one. It is
 * here rather than in `space.ts` for the reason `spaceFactsFrom` is here at all:
 * turning bands and answers into physical facts happens once, so the shortlist
 * the gardener chose from and the planting the choice writes cannot disagree
 * about the bed they are describing.
 *
 * @param answers - Everything said so far.
 * @param units - The gardener's own units, which pick the band table.
 * @param crop - The curated record being asked about.
 * @param today - The day the question is asked on, which the calendar reads.
 * @returns The struggle, or null where the crop fits or the answers are short.
 */
export function struggleFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  crop: CropRecord,
  today: Date,
): Struggle | null {
  const facts = spaceFactsFrom(answers, units, today);
  const kind = answers.containerKind;
  if (facts === null || kind === null) return null;
  return struggleFor(
    crop,
    facts,
    (centimetres) => lengthIn(centimetres, units),
    CONTAINER_KIND_NAMES[kind],
  );
}
