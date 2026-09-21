import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  type ClimateCell,
  type Exposure,
  formatIsoDate,
  parseIsoDate,
  type Planting,
} from '@trellis/domain';
import { type SowingContainers, sowingOutlookFor } from '@trellis/task-engine';

import { PLANNED } from './stage';

const FROM_SEED = 'seed';

function isWaitingOnASowing(planting: Planting): boolean {
  return planting.status === PLANNED && planting.source === FROM_SEED;
}

export function sowingClosedOn(
  planting: Planting,
  crop: CropRecord | undefined,
  climate: ClimateCell,
  exposure: Exposure,
  containers: SowingContainers,
  today: CalendarDay,
): CalendarDay | null {
  if (crop === undefined || !isWaitingOnASowing(planting)) return null;
  const outlook = sowingOutlookFor(crop, climate, parseIsoDate(today), exposure, containers);
  if (outlook.kind !== 'shut' || chosenAfterItShut(planting, outlook.on)) return null;
  return formatIsoDate(outlook.on);
}

function chosenAfterItShut(planting: Planting, shutOn: Date): boolean {
  return parseIsoDate(planting.stage_entered_on).getTime() > shutOn.getTime();
}
