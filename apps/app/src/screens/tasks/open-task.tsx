import type { CalendarDay, Task, UnitPreferences } from '@trellis/domain';
import { bundledTaskIds } from '@trellis/task-engine';
import { View, type LayoutChangeEvent } from 'react-native';

import { AnswerBar } from '../../day/answer-bar';
import { batchLine } from '../../day/batch';
import { confirmationOf } from '../../day/confirmation';
import { DayPickerSheet } from '../../day/day-picker';
import { TaskCard } from '../../day/task-card';
import { useAnswering } from '../../day/use-answering';
import type { Season } from '../../model/season';
import type { Removal } from '../../model/what-goes';
import { useThemed } from '../../ui/theme';
import { TASKS_THEMES } from './styles';

export interface OpenTaskProps {
  readonly task: Task;
  readonly at: Date;
  readonly today: CalendarDay;
  readonly season: Season;
  readonly units: UnitPreferences;
  readonly onOpenTask: (taskId: string) => void;
  readonly onFiled: (filed: CalendarDay | null) => void;
  readonly onTakeOut: (removal: Removal) => void;
  readonly onMovePlant: (taskId: string) => void;
  readonly onLayout: (event: LayoutChangeEvent) => void;
  readonly onAnswersLayout: (event: LayoutChangeEvent) => void;
}

export function OpenTask({
  task,
  at,
  today,
  season,
  units,
  onOpenTask,
  onFiled,
  onTakeOut,
  onMovePlant,
  onLayout,
  onAnswersLayout,
}: OpenTaskProps): React.JSX.Element {
  const styles = useThemed(TASKS_THEMES);
  const confirmation = confirmationOf(task, season, units, today);
  const answering = useAnswering(task, at, today, onFiled, confirmation);

  return (
    <View onLayout={onLayout} style={styles.open}>
      <TaskCard
        at={at}
        batch={batchLine(task, season)}
        {...(bundledTaskIds(task).length > 1
          ? {}
          : {
              onPress: () => {
                onOpenTask(task.id);
              },
            })}
        surface="day"
        task={task}
        units={units}
      />
      <View onLayout={onAnswersLayout}>
        <AnswerBar
          answering={answering}
          confirmation={confirmation}
          onMovePlant={onMovePlant}
          onTakeOut={onTakeOut}
          season={season}
          task={task}
        />
      </View>
      {answering.picker === null ? null : (
        <DayPickerSheet
          onDismiss={answering.dismissPicker}
          onPick={(date) => {
            answering.answerWhen({ kind: 'picked', date });
          }}
          picker={answering.picker}
        />
      )}
    </View>
  );
}
