import { useDay } from '../../day/use-day';
import { useRestNotice } from '../../garden/rest/use-rest-notice';
import { useAwayCheckIn } from '../../garden/use-check-in';
import { AwayCheckInScreen } from '../check-in-screen';
import { TasksDay, type TasksScreenProps } from './tasks-day';

export function TasksScreen(props: TasksScreenProps): React.JSX.Element {
  const day = useDay(props.units, useRestNotice());
  const checkIn = useAwayCheckIn(day);
  if (checkIn !== null) {
    return <AwayCheckInScreen checkIn={checkIn} onDone={day.finishCheckIn} />;
  }
  return <TasksDay day={day} {...props} />;
}
