import type { CalendarDay } from '@trellis/domain';
import { bundledTaskIds } from '@trellis/task-engine';
import { View, type LayoutChangeEvent } from 'react-native';

import { batchLine } from '../../day/batch';
import { TaskAnswers } from '../../day/task-answers';
import { TaskCard } from '../../day/task-card';
import type { TaskOnTheDay, TaskWaysOut } from '../../day/task-on-the-day';
import { useThemed } from '../../ui/theme';
import { TASKS_THEMES } from './styles';

export interface OpenTaskProps extends TaskOnTheDay {
  readonly waysOut: TaskWaysOut;
  readonly onFiled: (filed: CalendarDay | null) => void;
  readonly onLayout: (event: LayoutChangeEvent) => void;
  readonly onAnswersLayout: (event: LayoutChangeEvent) => void;
}

export function OpenTask({
  waysOut,
  onFiled,
  onLayout,
  onAnswersLayout,
  ...onTheDay
}: OpenTaskProps): React.JSX.Element {
  const styles = useThemed(TASKS_THEMES);
  const { task, at, season, units } = onTheDay;

  return (
    <View onLayout={onLayout} style={styles.open}>
      <TaskCard
        at={at}
        batch={batchLine(task, season)}
        {...(bundledTaskIds(task).length > 1
          ? {}
          : {
              onPress: () => {
                waysOut.onOpenTask(task.id);
              },
            })}
        surface="day"
        task={task}
        units={units}
      />
      <View onLayout={onAnswersLayout}>
        <TaskAnswers onFiled={onFiled} onTheDay={onTheDay} waysOut={waysOut} />
      </View>
    </View>
  );
}
