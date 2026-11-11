import type { Task } from '@trellis/domain';

import { batchLine } from '../../day/batch';
import { AnsweredTaskRow, ClosedTaskRow } from '../../day/day-rows';
import type { DayRow } from '../../day/listing';
import { useAnswerLabels } from './observed';
import { OpenTask, type OpenTaskProps } from './open-task';

export function DayList({
  rows,
  open,
  onChoose,
  ...opened
}: Omit<OpenTaskProps, 'task'> & {
  readonly rows: readonly DayRow[];
  readonly open: Task | null;
  readonly onChoose: (taskId: string) => void;
}): React.JSX.Element {
  const labelsOf = useAnswerLabels(opened.season);
  return (
    <>
      {rows.map((row) => {
        if (row.answer !== null) {
          return (
            <AnsweredTaskRow
              answer={row.answer}
              headline={row.headline}
              key={row.id}
              labels={labelsOf(row.id)}
              stage={row.stage}
            />
          );
        }
        const { task } = row;
        if (task.id === open?.id) return <OpenTask key={task.id} task={task} {...opened} />;
        return (
          <ClosedTaskRow
            at={opened.at}
            batch={batchLine(task, opened.season)}
            key={task.id}
            onOpen={() => {
              onChoose(task.id);
            }}
            task={task}
          />
        );
      })}
    </>
  );
}
