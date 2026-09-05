import { WEEKLY_TIME_BUDGET_VALUES, type WeeklyTimeBudget } from '@trellis/domain';

import { CLOSE_AND_KEEP_THE_TIME, HOW_MUCH_TIME, TIME_BUDGET_ANSWER } from '../onboarding/copy';
import { PickSheet } from './pick-sheet';

/**
 * How much time the gardener's week holds, chosen on a sheet.
 *
 * **The bands were a row of choice controls until 5 September 2026**, on both
 * surfaces that ask the question, and the captain's playtest asked for a
 * drop-down instead. So each surface states the band that stands on one row and
 * this sheet is what the row opens, which is the shape the daily message's own
 * hours already take and which `component-surfaces.html` gives to "a detail that
 * should not lose its place".
 *
 * **It is built to hold more bands than it has today**, which is the whole point
 * of the change: `WEEKLY_TIME_BUDGET_VALUES` is what it draws and
 * `TIME_BUDGET_ANSWER` is what each one is called, both of them read off the
 * enumeration catalogue, so a band added there arrives here with nothing in this
 * file, in `ui/pick-sheet.tsx` or on either surface to change. That was proved
 * on 5 September 2026, the day after: the captain approved two more bands and
 * this file did not change. The list is a `FlatList` that opens on the answer
 * that stands for the same reason: five rows need no scrolling and eight do.
 *
 * **The order is the catalogue's and it is load bearing.**
 * `data/enums/weekly_time_budget.yaml` is ordered low to high "because an
 * unanswered question falls to the lowest band", so the list is drawn in that
 * order rather than sorted here, and `TIME_BUDGET_OPENS_AT` is where the
 * fall-through reads it.
 *
 * **The note the screen carries stays on the screen.** `TIME_NOTE` is what keeps
 * the smallest band from reading as the poor one, and it is a statement about
 * the question rather than about the list, so it stays where the question is
 * asked; that it is behind the scrim while the sheet is open is named in
 * `docs/design-requests/2026-09-05-where-the-list-of-bands-belongs.md`.
 */

/**
 * The sheet, over whichever surface asks the question.
 *
 * @param props.budget - The band that stands, which the list opens on.
 * @param props.onPick - What choosing a band does.
 * @param props.onDismiss - Closing it, which changes nothing further.
 * @returns The sheet.
 */
export function TimeBudgetSheet({
  budget,
  onPick,
  onDismiss,
}: {
  readonly budget: WeeklyTimeBudget;
  readonly onPick: (budget: WeeklyTimeBudget) => void;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  return (
    <PickSheet
      chosen={budget}
      dismissLabel={CLOSE_AND_KEEP_THE_TIME}
      heading={HOW_MUCH_TIME}
      labelOf={(band) => TIME_BUDGET_ANSWER[band]}
      onDismiss={onDismiss}
      onPick={onPick}
      options={WEEKLY_TIME_BUDGET_VALUES}
    />
  );
}
