import type { CalendarDay } from '@trellis/domain';

import { AnswerBar } from './answer-bar';
import { confirmationOf } from './confirmation';
import { DayPickerSheet } from './day-picker';
import type { TaskOnTheDay, TaskWaysOut } from './task-on-the-day';
import { useAnswering, type Answering } from './use-answering';

function PickerOver({ answering }: { readonly answering: Answering }): React.JSX.Element | null {
  if (answering.picker === null) return null;
  return (
    <DayPickerSheet
      onDismiss={answering.dismissPicker}
      onPick={(date) => {
        answering.answerWhen({ kind: 'picked', date });
      }}
      picker={answering.picker}
    />
  );
}

export function TaskAnswers({
  onTheDay,
  waysOut,
  onFiled,
}: {
  readonly onTheDay: TaskOnTheDay;
  readonly waysOut: TaskWaysOut;
  readonly onFiled: (filed: CalendarDay | null) => void;
}): React.JSX.Element {
  const confirmation = confirmationOf(onTheDay);
  const answering = useAnswering({ onTheDay, confirmation, onFiled });
  return (
    <>
      <AnswerBar
        answering={answering}
        confirmation={confirmation}
        onTheDay={onTheDay}
        waysOut={waysOut}
      />
      <PickerOver answering={answering} />
    </>
  );
}
