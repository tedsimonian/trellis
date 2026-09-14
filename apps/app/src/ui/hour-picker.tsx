import { type ClockHour } from '@trellis/domain';

import { CLOSE_AND_KEEP_THE_HOUR, WHEN_IT_ARRIVES, hourBoundLine, hourLabel } from '../you/copy';
import { PickSheet } from './pick-sheet';

export function HourPickerSheet({
  hours,
  hour,
  onPick,
  onDismiss,
}: {
  readonly hours: readonly ClockHour[];
  readonly hour: ClockHour;
  readonly onPick: (hour: ClockHour) => void;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  return (
    <PickSheet
      boundary={hourBoundLine(hours)}
      chosen={hour}
      dismissLabel={CLOSE_AND_KEEP_THE_HOUR}
      heading={WHEN_IT_ARRIVES}
      labelOf={hourLabel}
      onDismiss={onDismiss}
      onPick={onPick}
      options={hours}
    />
  );
}
