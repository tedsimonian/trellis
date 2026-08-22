import type { CropRecord } from '@trellis/crop-schema/pure';
import { CONTAINER_KIND_NAMES, type UnitPreferences } from '@trellis/domain';

import { ASSUMED_SUN_HOURS, answered, type OnboardingAnswers } from './answers';
import { bandById, depthBands, figureOf } from './bands';
import { lengthIn } from './read-back';
import { shortlistFor, type Shortlist, type SpaceFacts } from './shortlist';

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
  const given = answered(answers, ['place', 'containerKind', 'exposure', 'depthBandId']);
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
    sunHours: ASSUMED_SUN_HOURS,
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
