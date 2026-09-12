import { useState } from 'react';

import { useSeason, useSeasonStore } from '../use-season';
import { addMoreForm, ADDING_OPENS_AT, type AddMoreForm } from './add-more';
import { gardenOf, spaceNamed } from './garden';
import { countAfterStep } from './group';

/**
 * The form that adds more plants to a group.
 *
 * How many more the gardener is asking for is the one thing on this screen that
 * is not a fact about the garden, so it is the one thing the hook holds: it is
 * not written anywhere until the form is committed, which is what lets the note
 * over it say what would happen rather than what has.
 *
 * The wall clock is not read here, and neither is anything else about the day:
 * what a container holds of a crop is a fact about the bed and the record rather
 * than about this morning.
 */

/** What the form screen is given. */
export interface AddMoreHandle {
  /** The form, or null where the garden no longer holds the plant. */
  readonly form: AddMoreForm | null;
  /**
   * Moves how many more by one press of the counted field.
   *
   * The step and not the new total, for the reason every setter in this app
   * folds a function in: two presses landing in the same tick would otherwise
   * both be worked out from the number the first of them was drawn with, and
   * the two presses would count as one.
   */
  readonly adding: (step: number) => void;
  /**
   * Commits it, which adds this many to the group.
   *
   * A delta and never a total, so it reaches the season by the one path the
   * stepper's own presses already took: `setCount` folds a function into
   * whatever React is holding, so the plants really are added to the count as it
   * stands rather than to the count this render was drawn with. The account
   * hears it as the `count` edit it already heard, and the next flow that fetches
   * a forecast plans around the garden as it then stands.
   */
  readonly add: () => void;
}

/**
 * Follows one form.
 *
 * @param spaceId - The bed the plant stands in, which the route carries.
 * @param plantingId - The plant, which the route carries too.
 * @returns The form, the one press that moves it and the one that commits it.
 */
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
