import type { StageKey } from '@trellis/domain';

import { deviceDateOf } from '../../model/calendar';
import { useClock } from '../../device/use-clock';
import { useSeasonStore } from '../../store/season';

export function useStageCorrection(spaceId: string, plantingId: string): (stage: StageKey) => void {
  const store = useSeasonStore();
  const today = deviceDateOf(useClock());
  return (stageKey) => {
    store.correctStage({ spaceId, plantingId, stageKey, on: today }, today);
  };
}
