import { WEEKLY_TIME_BUDGET_VALUES, type WeeklyTimeBudget } from '@trellis/domain';

import {
  CLOSE_AND_KEEP_THE_TIME,
  TIME_A_WEEK,
  TIME_BUDGET_ANSWER,
} from '../garden/onboarding-copy';
import { PickSheet } from './pick-sheet';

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
      heading={TIME_A_WEEK}
      labelOf={(band) => TIME_BUDGET_ANSWER[band]}
      onDismiss={onDismiss}
      onPick={onPick}
      options={WEEKLY_TIME_BUDGET_VALUES}
    />
  );
}
