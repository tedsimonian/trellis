import {
  createNativeStackNavigator,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';

import { useAccount } from '../../account/account';
import { signOutWithinTheBudget } from '../../account/google-auth';
import { readBuildIdentity } from '../../device/read-build-identity';
import { useAnswerSync } from '../../record/answer-sync';
import { useSeason } from '../../store/season';
import { SensorsProvider } from '../../sensors/use-sensors';
import { gardenCity } from '../../you/city';
import { signInProviderName } from '../../you/provider';
import { AccountScreen } from '../account-screen';
import { NotificationSettingsScreen } from '../notification-settings-screen';
import { TimeInvestmentScreen } from '../time-investment-screen';
import { YouScreen } from '../you-screen';
import { ChangeCityRoute } from './change-city-route';
import type { YouStackParamList } from './params';
import { AddSensorRoute, ConnectEcowittRoute, SensorRoute, SensorsRoute } from './sensor-routes';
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
      onOpenSensors={() => {
        navigation.navigate('Sensors');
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

function YouCityRoute({
  navigation,
}: NativeStackScreenProps<YouStackParamList, 'City'>): React.JSX.Element {
  return (
    <ChangeCityRoute
      onLeave={() => {
        navigation.popTo('You');
      }}
    />
  );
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
      signedInWith={signInProviderName(session.user.app_metadata.provider)}
      onDeleteAccount={() => {
        openRemoval({ kind: 'account' });
      }}
      onSignOut={signOutWithinTheBudget}
    />
  );
}

export function YouTab(): React.JSX.Element {
  return (
    <SensorsProvider>
      <YouStack.Navigator screenOptions={{ headerShown: false }}>
        <YouStack.Screen component={YouScreenRoute} name="You" />
        <YouStack.Screen component={YouCityRoute} name="City" />
        <YouStack.Screen component={TimeInvestmentRoute} name="Time" />
        <YouStack.Screen component={NotificationSettingsRoute} name="Notifications" />
        <YouStack.Screen component={SensorsRoute} name="Sensors" />
        <YouStack.Screen component={AddSensorRoute} name="AddSensor" />
        <YouStack.Screen component={ConnectEcowittRoute} name="ConnectEcowitt" />
        <YouStack.Screen component={SensorRoute} name="Sensor" />
        <YouStack.Screen component={AccountRoute} name="Account" />
      </YouStack.Navigator>
    </SensorsProvider>
  );
}
