import type { CalendarDay } from '@trellis/domain';

import type { CompletionPicker } from './completion';
import { CANCEL } from './copy';
import { PickSheet } from '../ui/pick-sheet';

/**
 * Offers the days a completion can fall on as a list in a sheet. The platform date picker draws a wheel on iOS and a grid on Android, and on Android cannot be bounded to a range without a custom dialog.
 */
export function DayPickerSheet({
  picker,
  onPick,
  onDismiss,
}: {
  readonly picker: CompletionPicker;
  readonly onPick: (date: CalendarDay) => void;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  return (
    <PickSheet
      boundary={picker.boundary}
      dismissLabel={CANCEL}
      heading={picker.question}
      keyOf={(row) => row.date}
      labelOf={(row) => row.label}
      onDismiss={onDismiss}
      onPick={(row) => {
        onPick(row.date);
      }}
      options={picker.rows}
      detailOf={(row) => row.detail}
    />
  );
}
