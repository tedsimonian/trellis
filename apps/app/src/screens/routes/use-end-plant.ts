import type { CalendarDay } from '@trellis/domain';

import type { PlantEnding, Removal } from '../../model/what-goes';
import { sentenceCase } from '../../model/words';
import { DONE_BY_ENDING } from '../../removal/copy';
import { useSeasonStore } from '../../store/season';
import { useSnackbar } from '../../ui/snackbar';

interface EndedPlant {
  readonly spaceId: string;
  readonly plantingId: string;
  readonly cropName: string;
  readonly today: CalendarDay;
}

export function useEndPlant(): (plant: EndedPlant, ending: PlantEnding) => void {
  const store = useSeasonStore();
  const say = useSnackbar();
  return ({ spaceId, plantingId, cropName, today }, ending) => {
    const removal: Removal = { kind: 'planting', spaceId, plantingId, ending };
    store.holdRemoval(removal, today);
    say(DONE_BY_ENDING[ending](sentenceCase(cropName)), {
      write: () => {
        store.releaseRemoval(removal);
        store.end({ spaceId, plantingId, ending, on: today }, today);
      },
      undo: () => {
        store.releaseRemoval(removal);
      },
    });
  };
}
