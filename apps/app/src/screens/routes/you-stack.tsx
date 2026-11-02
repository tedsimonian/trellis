import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';

import { useAccount } from '../../account/account';
import { signOutWithinTheBudget } from '../../account/google-auth';
import { readBuildIdentity } from '../../device/read-build-identity';
import { useAnswerSync } from '../../record/answer-sync';
import { useSeason, useSeasonStore } from '../../store/season';
import { useSnackbar } from '../../ui/snackbar';
import { gardenCity } from '../../you/city';
import { APPLE, GOOGLE, movedTo } from '../../you/copy';
import { useChangeCity } from '../../you/use-change-city';
import { AccountScreen } from '../account-screen';
import { ChangeCityScreen } from '../change-city-screen';
import { NotificationSettingsScreen } from '../notification-settings-screen';
import { TimeInvestmentScreen } from '../time-investment-screen';
import { YouScreen } from '../you-screen';
import type { YouStackParamList } from './params';
import { useOpenRemoval } from './use-open-removal';

const YouStack = createNativeStackNavigator<YouStackParamList>();

const BUILD = readBuildIdentity();

function YouScreenRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'You'>): React.JSX.Element {
  const { session, units, timeInvestment, reach } = useAccount();
  const season = useSeason();
  return (
    <YouScreen
      build={BUILD}
      city={gardenCity(season)}
      onOpenAccount={() => {
        navigation.navigate('Account');
      }}
      onOpenCity={() => {
        navigation.navigate('City');
      }}
      onOpenNotifications={() => {
        navigation.navigate('Notifications');
      }}
      onOpenTime={() => {
        navigation.navigate('Time');
      }}
      reach={reach}
      session={session}
      time={timeInvestment}
      units={units}
    />
  );
}

function ChangeCityRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'City'>): React.JSX.Element {
  const season = useSeason();
  const { moveBeds } = useSeasonStore();
  const say = useSnackbar();
  const flow = useChangeCity(
    (moved) => {
      moveBeds(moved);
      say(movedTo(moved.location.label));
    },
    () => {
      navigation.popTo('You');
    },
  );
  return <ChangeCityScreen flow={flow} standing={gardenCity(season)} />;
}

function TimeInvestmentRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'Time'>): React.JSX.Element {
  const { timeInvestment } = useAccount();
  return (
    <TimeInvestmentScreen
      investment={timeInvestment.investment}
      onBack={() => {
        navigation.popTo('You');
      }}
      onChange={timeInvestment.setInvestment}
    />
  );
}

function NotificationSettingsRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'Notifications'>): React.JSX.Element {
  const { reach } = useAccount();
  return (
    <NotificationSettingsScreen
      onBack={() => {
        navigation.popTo('You');
      }}
      reach={reach}
    />
  );
}

function AccountRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'Account'>): React.JSX.Element {
  const { session } = useAccount();
  const openRemoval = useOpenRemoval();
  const { owing } = useAnswerSync();
  return (
    <AccountScreen
      answersStillOnThisPhone={owing}
      email={session.user.email ?? null}
      onBack={() => {
        navigation.popTo('You');
      }}
      signedInWith={session.user.app_metadata.provider === 'apple' ? APPLE : GOOGLE}
      onDeleteAccount={() => {
        openRemoval({ kind: 'account' });
      }}
      onSignOut={signOutWithinTheBudget}
    />
  );
}

export function YouTab(): React.JSX.Element {
  return (
    <YouStack.Navigator screenOptions={{ headerShown: false }}>
      <YouStack.Screen component={YouScreenRoute} name="You" />
      <YouStack.Screen component={ChangeCityRoute} name="City" />
      <YouStack.Screen component={TimeInvestmentRoute} name="Time" />
      <YouStack.Screen component={NotificationSettingsRoute} name="Notifications" />
      <YouStack.Screen component={AccountRoute} name="Account" />
    </YouStack.Navigator>
  );
}
