import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  formatIsoDate,
  type GrowingPlace,
  parseIsoDate,
  type Planting,
} from '@trellis/domain';
import { type SowingContainers, type SowingOutlook, sowingOutlookFor } from '@trellis/task-engine';

import type { SeasonFrame } from '../setup/starting-route';
import { PLANNED } from '../stage/growth-stage';

const FROM_SEED = 'seed';

interface SowingFrame extends SeasonFrame {
  readonly place: GrowingPlace & { readonly containers: SowingContainers };
}

function isWaitingOnASowing(planting: Planting): boolean {
  return planting.status === PLANNED && planting.source === FROM_SEED;
}

export function sowingClosedOn(
  planting: Planting,
  crop: CropRecord | undefined,
  { climate, place, at }: SowingFrame,
): CalendarDay | null {
  if (crop === undefined || !isWaitingOnASowing(planting)) return null;
  return shutBeforeItWasChosen(
    planting,
    sowingOutlookFor({ crop, climate, place }, at, place.containers),
  );
}

function shutBeforeItWasChosen(planting: Planting, outlook: SowingOutlook): CalendarDay | null {
  if (outlook.kind !== 'shut' || chosenAfterItShut(planting, outlook.on)) return null;
  return formatIsoDate(outlook.on);
}

function chosenAfterItShut(planting: Planting, shutOn: Date): boolean {
  return parseIsoDate(planting.stage_entered_on).getTime() > shutOn.getTime();
}
