import type { CropRecord } from '@trellis/crop-schema/pure';
import type { CalendarDay, GardenSpace, Planting } from '@trellis/domain';
import {
  plantingAfterFinished,
  plantingAfterMorePickingToCome,
  plantingAfterPickings,
} from '@trellis/task-engine';

import { familyOrNone } from '../day/catalogue';
import { candidatesById, type Season } from '../day/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import { standingAnswers, type AnswerLog } from '../record/answers';

export interface PickingAnswers {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly emptyHandedRun: number;
  readonly moreToComeOn: CalendarDay | null;
  readonly finished: boolean;
}

type PickingSays = 'empty_handed' | 'in_hand' | 'more_to_come' | 'finished';

function saysWhat(
  templateId: string,
  answer: 'done' | 'declined' | 'not-today' | 'not-yet',
  lastOfIt: boolean,
): PickingSays | null {
  const family = familyOrNone(templateId);
  if (family === 'harvest') {
    if (answer === 'done') return 'in_hand';
    return answer === 'declined' ? 'empty_handed' : null;
  }
  if (family !== 'end_of_life' || answer !== 'done') return null;
  return lastOfIt ? 'finished' : 'more_to_come';
}

interface Running {
  spaceId: string;
  plantingId: string;
  emptyHandedRun: number;
  moreToComeOn: CalendarDay | null;
  finished: boolean;
}

function carried(running: Running, says: PickingSays, on: CalendarDay): void {
  if (says === 'empty_handed') running.emptyHandedRun += 1;
  if (says === 'in_hand') running.emptyHandedRun = 0;
  if (says === 'more_to_come') {
    running.emptyHandedRun = 0;
    running.moreToComeOn = on;
  }
  if (says === 'finished') running.finished = true;
}

export function pickingAnswersFrom(season: Season, log: AnswerLog): readonly PickingAnswers[] {
  const byId = candidatesById(season);
  const byPlanting = new Map<string, Running>();
  for (const record of standingAnswers(log)) {
    const candidate = byId.get(record.taskId);
    const plantingId = candidate?.planting_id ?? null;
    if (candidate === undefined || plantingId === null) continue;
    const lastOfIt = record.answer === 'done' && record.lastOfIt === true;
    const says = saysWhat(candidate.template_id, record.answer, lastOfIt);
    if (says === null) continue;
    const running = byPlanting.get(plantingId) ?? {
      spaceId: candidate.garden_space_id,
      plantingId,
      emptyHandedRun: 0,
      moreToComeOn: null,
      finished: false,
    };
    carried(running, says, record.answeredOn);
    byPlanting.set(plantingId, running);
  }
  return [...byPlanting.values()];
}

function answeredPlanting(
  planting: Planting,
  answers: PickingAnswers,
  crop: CropRecord | undefined,
): Planting {
  let carried = plantingAfterPickings(planting, answers.emptyHandedRun);
  if (answers.moreToComeOn !== null) {
    carried = plantingAfterMorePickingToCome(carried, answers.moreToComeOn);
  }
  if (answers.finished && crop !== undefined) carried = plantingAfterFinished(crop, carried);
  return carried;
}

function pickedSpace(
  space: GardenSpace,
  answers: PickingAnswers,
  crops: ReadonlyMap<string, CropRecord>,
): GardenSpace {
  if (space.id !== answers.spaceId) return space;
  const plantings = space.plantings.map((planting) =>
    planting.id === answers.plantingId
      ? answeredPlanting(planting, answers, crops.get(planting.crop_slug))
      : planting,
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

export function withPickingAnswers(
  wire: WireSeededSeason,
  answers: readonly PickingAnswers[],
): WireSeededSeason {
  const crops = new Map(Object.entries(wire.crops));
  return answers.reduce<WireSeededSeason>((carried, one) => {
    const spaces = carried.spaces.map((space) => pickedSpace(space, one, crops));
    return spaces.every((space, at) => space === carried.spaces[at])
      ? carried
      : { ...carried, spaces };
  }, wire);
}
