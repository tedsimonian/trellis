import type { CropRecord } from '@trellis/crop-schema/pure';
import { CONTAINER_KIND_NAMES, type UnitPreferences } from '@trellis/domain';

import { growingList } from '../garden/already-growing';

import { answered, sunHoursFrom, type OnboardingAnswers } from './answers';
import { bandById, depthBands, figureOf } from './bands';
import { lengthIn, readBackRows, type ReadBack } from './read-back';
import {
  offeredBeforeDepth,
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
 * turns a band into a depth for this purpose, which is the same conversion
 * `read-back.ts` shows the gardener, from the same table.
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
    // The gardener's own answer, from the bands at question three. It was
    // `ASSUMED_SUN_HOURS` for every garden in the product until 25 August 2026,
    // which meant the shortlist narrowed a north-facing yard and a roof terrace
    // against the same six hours.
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
  const given = answered(answers, ['purpose', 'timeBudget', 'containerKind']);
  if (facts === null || given === null) return null;
  return shortlistFor({
    catalogue,
    facts,
    purpose: given.purpose,
    timeBudget: given.timeBudget,
    depthOf: (centimetres) => lengthIn(centimetres, units),
    containerName: CONTAINER_KIND_NAMES[given.containerKind],
  });
}

/**
 * The list of what is already growing, for these answers.
 *
 * The second half of question six, read from the same facts the shortlist is
 * read from, so the bed the gardener names a plant in and the bed the shortlist
 * narrows against are the same bed.
 *
 * It reads no purpose and no weekly budget, which is the whole reason it can be
 * asked at step 3 at all: the gardener is stating a fact rather than choosing
 * something to grow, and `garden/already-growing.ts` holds the reasoning.
 *
 * @param answers - Everything said so far.
 * @param units - The gardener's own units.
 * @param catalogue - Every curated crop.
 * @param today - The day the question is asked on, which the calendar reads.
 * @returns Every crop in two groups, or null before the container is described.
 */
export function growingListFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  catalogue: readonly CropRecord[],
  today: Date,
): Shortlist | null {
  const facts = spaceFactsFrom(answers, units, today);
  const kind = answers.containerKind;
  if (facts === null || kind === null) return null;
  return growingList({
    catalogue,
    facts,
    depthOf: (centimetres) => lengthIn(centimetres, units),
    containerName: CONTAINER_KIND_NAMES[kind],
  });
}

/**
 * The read-back, with its depth verdict measured against what is really on offer.
 *
 * The one place the narrowing rule and the read-back meet. `read-back.ts` writes
 * the rows and the sentence and takes no view on which crops are on offer;
 * `shortlist.ts` answers that and takes no view on what is said about it. Joining
 * them here is what keeps the read-back's verdict and the shortlist two steps
 * later from disagreeing about the same bed.
 *
 * A space offered no crop at all has no deepest one to measure against, so the
 * verdict is silent rather than wrong. That happens three ways: before a place
 * is answered there is no cell to narrow against, late enough in the year every
 * crop's last sowing has closed, and a bed the gardener says gets less than four
 * hours of sun is under the least any curated record asks for. The rows are
 * drawn either way, because they are what the gardener answered rather than
 * anything derived.
 *
 * @param answers - Everything said so far.
 * @param units - The gardener's own units.
 * @param catalogue - Every curated crop.
 * @param today - The day the read-back is being drawn on, which narrows the offer.
 * @returns What the screen draws, or null before there are enough answers.
 */
export function readBackFrom(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  catalogue: readonly CropRecord[],
  today: Date,
): ReadBack | null {
  const facts = spaceFactsFrom(answers, units, today);
  const kind = answers.containerKind;
  if (facts === null || kind === null) return readBackRows(answers, units, []);
  return readBackRows(
    answers,
    units,
    offeredBeforeDepth(
      catalogue,
      facts,
      (centimetres) => lengthIn(centimetres, units),
      CONTAINER_KIND_NAMES[kind],
    ),
  );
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
