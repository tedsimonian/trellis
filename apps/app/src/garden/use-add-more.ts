import { useState } from 'react';

import { useSeason, useSeasonStore } from '../store/season';
import { addMoreForm, ADDING_OPENS_AT, type AddMoreForm } from './add-more';
import { gardenOf, spaceNamed } from './garden';
import { countAfterStep } from './group';

export interface AddMoreHandle {
  readonly form: AddMoreForm | null;
  readonly adding: (step: number) => void;
  readonly add: () => void;
}

export function useAddMore(spaceId: string, plantingId: string): AddMoreHandle {
  const season = useSeason();
  const garden = gardenOf(season);
  const store = useSeasonStore();
  const [adding, setAdding] = useState(ADDING_OPENS_AT);
  const space = spaceNamed(garden, spaceId);

  return {
    form: space === null ? null : addMoreForm(space, garden, plantingId, adding),
    adding: (step: number) => {
      setAdding((held) => countAfterStep(held, step));
    },
    add: () => {
      store.setCount(spaceId, plantingId, (held) => countAfterStep(held, adding));
    },
  };
}
