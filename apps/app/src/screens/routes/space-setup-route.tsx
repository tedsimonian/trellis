import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { useAccount } from '../../account/account';
import { WHAT_YOU_NEED_TO_GET } from '../../garden/copy';
import { useSetup } from '../../garden/use-space-setup';
import { MissingAnswerScreen } from '../missing-answer-screen';
import { SpaceSetupScreen } from '../space-setup-screen';
import type { GardenStackParamList, TasksStackParamList } from './params';
import { BACK } from '../../ui/copy';

export function SpaceSetupRoute({
  navigation,
  route,
}:
  | NativeStackScreenProps<TasksStackParamList, 'Setup'>
  | NativeStackScreenProps<GardenStackParamList, 'Setup'>): React.JSX.Element {
  const { units } = useAccount();
  const { spaceId } = route.params;
  const { setup, mark } = useSetup(spaceId, units.preferences);
  const back = (): void => {
    navigation.goBack();
  };

  if (setup === null) {
    return (
      <MissingAnswerScreen
        backLabel={BACK}
        missing="space"
        onBack={back}
        title={WHAT_YOU_NEED_TO_GET}
      />
    );
  }
  return <SpaceSetupScreen onBack={back} onMark={mark} setup={setup} />;
}
