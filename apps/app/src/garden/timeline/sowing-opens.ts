import type { CropRecord } from '@trellis/crop-schema/pure';
import type {
  CalendarDay,
  GardenSpace,
  HeldNote,
  SowingOpensReason,
  SowingShutReason,
  TooLateToCropReason,
} from '@trellis/domain';

import { HELD_SENTENCE } from '../../held/spoken';

const SOWING_OPENS = 'sowing_opens';

const SOWING_SHUT = 'sowing_shut';

export interface WaitingToSow {
  readonly plantingId: string;
  readonly cropName: string;
  readonly sentence: string;
}

function sowingFactOf(note: HeldNote): SowingOpensReason | null {
  return note.reason.kind === SOWING_OPENS ? note.reason : null;
}

function tooLateFactFor(
  notes: readonly HeldNote[],
  plantingId: string,
): TooLateToCropReason | null {
  for (const note of notes) {
    if (note.planting_id === plantingId && note.reason.kind === 'too_late_to_crop') {
      return note.reason;
    }
  }
  return null;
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

function shutFactFor(notes: readonly HeldNote[], plantingId: string): SowingShutReason | null {
  for (const note of notes) {
    if (note.planting_id === plantingId && note.reason.kind === SOWING_SHUT) return note.reason;
  }
  return null;
}

const WAIT_SENTENCE: Partial<Record<HeldNote['reason']['kind'], () => string>> = {
  sowing_waits_for_warmth: HELD_SENTENCE.sowing_waits_for_warmth,
  sowing_waits_for_cooler_days: HELD_SENTENCE.sowing_waits_for_cooler_days,
  plant_out_waits_for_warm_nights: HELD_SENTENCE.plant_out_waits_for_warm_nights,
};

function waitSentenceFor(notes: readonly HeldNote[], plantingId: string): string | null {
  for (const note of notes) {
    const spoken = note.planting_id === plantingId ? WAIT_SENTENCE[note.reason.kind] : undefined;
    if (spoken !== undefined) return spoken();
  }
  return null;
}

function sentenceFor(
  notes: readonly HeldNote[],
  plantingId: string,
  today: CalendarDay,
): string | null {
  const late = tooLateFactFor(notes, plantingId);
  if (late !== null) return HELD_SENTENCE.too_late_to_crop(late);
  const opens = sowingFactFor(notes, plantingId);
  if (opens !== null) return HELD_SENTENCE.sowing_opens(opens, today);
  const shut = shutFactFor(notes, plantingId);
  if (shut !== null) return HELD_SENTENCE.sowing_shut(shut);
  return waitSentenceFor(notes, plantingId);
}

export function waitingToSow(
  space: GardenSpace,
  crops: ReadonlyMap<string, CropRecord>,
  notes: readonly HeldNote[],
  plantingId: string,
  today: CalendarDay,
): WaitingToSow | null {
  const sentence = sentenceFor(notes, plantingId, today);
  if (sentence === null) return null;
  const crop = cropOfPlanting(space, crops, plantingId);
  if (crop === null) return null;
  return { plantingId, cropName: crop.common_name, sentence };
}
