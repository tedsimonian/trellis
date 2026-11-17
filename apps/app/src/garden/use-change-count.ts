import { positiveInt } from '@trellis/domain';
import { useState } from 'react';

import { useSeason, useSeasonStore } from '../store/season';
import { changeCountForm, type ChangeCountForm } from './change-count';
import { gardenOf, spaceNamed } from './garden';
import { countAfterStep } from './group';

export interface ChangeCountHandle {
  readonly form: ChangeCountForm | null;
  readonly step: (step: number) => void;
  readonly type: (count: number) => void;
  readonly save: () => void;
}

const NO_STEP = 0;

export function useChangeCount(spaceId: string, plantingId: string): ChangeCountHandle {
  const season = useSeason();
  const garden = gardenOf(season);
  const store = useSeasonStore();
  const [said, setSaid] = useState<number | null>(null);
  const space = spaceNamed(garden, spaceId);
  const form = space === null ? null : changeCountForm(space, garden, plantingId, said);

  return {
    form,
    step: (step: number) => {
      if (form !== null) setSaid(countAfterStep(form.total, step));
    },
    type: (count: number) => {
      if (form !== null) setSaid(countAfterStep(count, NO_STEP));
    },
    save: () => {
      if (form === null) return;
      store.setCount({ spaceId, plantingId }, () => positiveInt(form.total));
    },
  };
}
