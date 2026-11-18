import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { CHECK_IN_TITLE, tasksResumedFor } from '../../garden/copy';
import { useResumeCheckIn } from '../../garden/use-resume';
import { ResumeCheckInScreen } from '../check-in-screen';
import { MissingAnswerScreen } from '../missing-answer-screen';
import { useSnackbar } from '../../ui/snackbar';
import type { GardenStackParamList, TasksStackParamList } from './params';
import { useSpace } from './use-space';
import { BACK } from '../../ui/copy';

export function ResumeRoute({
  navigation,
  route,
}:
  | NativeStackScreenProps<TasksStackParamList, 'Resume'>
  | NativeStackScreenProps<GardenStackParamList, 'Resume'>): React.JSX.Element {
  const { spaceId } = route.params;
  const space = useSpace(spaceId);
  const say = useSnackbar();
  const asked = useResumeCheckIn(spaceId);
  const back = (): void => {
    navigation.goBack();
  };
  if (space === undefined || asked.checkIn === null) {
    return (
      <MissingAnswerScreen backLabel={BACK} missing="space" onBack={back} title={CHECK_IN_TITLE} />
    );
  }
  return (
    <ResumeCheckInScreen
      checkIn={asked.checkIn}
      onBack={back}
      onDone={() => {
        asked.resume();
        say(tasksResumedFor(space.name));
        back();
      }}
      title={space.name}
    />
  );
}
