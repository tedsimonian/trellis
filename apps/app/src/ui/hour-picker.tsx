import { CLOSE_AND_KEEP_THE_HOUR, WHEN_IT_ARRIVES, hourBoundLine, hourLabel } from '../you/copy';
import { PickSheet } from './pick-sheet';

/**
 * The hour the daily message arrives at, chosen on a sheet.
 *
 * **The hours were the whole screen until 3 September 2026**, as fourteen rows
 * under the two answers, and the captain's playtest called that list a waste of
 * the screen: it was the tallest thing on a surface whose question is asked
 * above it. So the screen states the hour that stands on one row and this sheet
 * is what the row opens, which is the shape `component-surfaces.html` gives to
 * "a detail that should not lose its place".
 *
 * **The list itself is unchanged**, because the card's reasoning for it was
 * never about where it stood: `screens-daily-message.html` rules out fourteen
 * controls, since "a choice control is for answers a gardener weighs against
 * each other. A list is for targets a gardener finds", and it asks for the list
 * to open on the hour that stands, since "a gardener who set 18:00 arrives at a
 * screen whose answer is off the bottom and reads the list as having no answer
 * at all".
 *
 * The bound comes with the list, for the same reason it always stood over it: a
 * list that simply stopped at 20:00 with nothing said would read as a list that
 * had failed to load the rest.
 *
 * **It has no close control, like every sheet in this product.** The scrim is
 * how it goes away, and there is no confirm either: pressing an hour is the
 * whole act, exactly as it was on the screen.
 *
 * **The drawing is `ui/pick-sheet.tsx`**, which is this sheet lifted out whole
 * on 5 September 2026, when the same playtest asked for the weekly time budget
 * to become a drop-down as well. What is left here is the hours: which answers
 * there are, what each is called, where the list stops and what leaving it
 * keeps.
 */

/**
 * The sheet, over the daily-message screen.
 *
 * @param props.hours - The hours the gardener may choose between, in clock order.
 * @param props.hour - The hour that stands, which the list opens on.
 * @param props.onPick - What choosing an hour does.
 * @param props.onDismiss - Closing it, which changes nothing further.
 * @returns The sheet.
 */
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
