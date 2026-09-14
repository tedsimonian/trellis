import { CLOSE_AND_KEEP_THE_HOUR, WHEN_IT_ARRIVES, hourBoundLine, hourLabel } from '../you/copy';
import { PickSheet } from './pick-sheet';

export function HourPickerSheet({
  hours,
  hour,
  onPick,
  onDismiss,
}: {
  readonly hours: readonly number[];
  readonly hour: number;
  readonly onPick: (hour: number) => void;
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
