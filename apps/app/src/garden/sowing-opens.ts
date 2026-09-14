import type { CropRecord } from '@trellis/crop-schema/pure';
import type { GardenSpace, HeldNote, SowingOpensReason } from '@trellis/domain';

import { HELD_SENTENCE } from '../held/spoken';

const SOWING_OPENS = 'sowing_opens';

export interface WaitingToSow {
  readonly plantingId: string;
  readonly cropName: string;
  readonly sentence: string;
}

function sowingFactOf(note: HeldNote): SowingOpensReason | null {
  return note.reason.kind === SOWING_OPENS ? note.reason : null;
}

const ONE_WINDOW = 1;

function sowingFactsFor(
  notes: readonly HeldNote[],
  plantingId: string,
): readonly SowingOpensReason[] {
  const facts: SowingOpensReason[] = [];
  for (const note of notes) {
    if (note.planting_id !== plantingId) continue;
    const fact = sowingFactOf(note);
    if (fact !== null) facts.push(fact);
  }
  return facts;
}

function sowingFactFor(notes: readonly HeldNote[], plantingId: string): SowingOpensReason | null {
  const facts = sowingFactsFor(notes, plantingId);
  return facts.length === ONE_WINDOW ? (facts[0] ?? null) : null;
}

function cropOfPlanting(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  plantingId: string,
): CropRecord | null {
  const planting = space.plantings.find((one) => one.id === plantingId);
  if (planting === undefined) return null;
  return crops.get(planting.crop_slug) ?? null;
}

export function waitingToSow(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  notes: readonly HeldNote[],
  plantingId: string,
): WaitingToSow | null {
  const fact = sowingFactFor(notes, plantingId);
  if (fact === null) return null;
  const crop = cropOfPlanting(space, crops, plantingId);
  if (crop === null) return null;
  return {
    plantingId,
    cropName: crop.common_name,
    sentence: HELD_SENTENCE.sowing_opens(fact),
  };
}
