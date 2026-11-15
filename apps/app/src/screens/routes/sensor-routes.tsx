import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { standsInTheOutdoorForecast } from '@trellis/domain';
import { useCallback, useMemo } from 'react';

import { useAccount } from '../../account/account';
import { NO_SENSOR_DAYS } from '../../store/sensor-days';
import { useSeasonStoreIfAny } from '../../store/season';
import { useClock } from '../../device/use-clock';
import { logFailure } from '../../crash/log';
import { CONNECTED_FIRST_READINGS, SENSOR_REMOVED } from '../../sensors/copy';
import { removeSensor, renameSensor } from '../../sensors/sensors-account';
import { useConnectEcowitt } from '../../sensors/use-connect-ecowitt';
import { useSensors } from '../../sensors/use-sensors';
import { useSeason } from '../../store/season';
import { useSnackbar } from '../../ui/snackbar';
import { AddSensorScreen } from '../add-sensor-screen';
import { ConnectEcowittScreen } from '../connect-ecowitt-screen';
import { SensorScreen } from '../sensor-screen';
import { SensorsScreen } from '../sensors-screen';
import type { YouStackParamList } from './params';

type YouProps<TName extends keyof YouStackParamList> = NativeStackScreenProps<
  YouStackParamList,
  TName
>;

export function SensorsRoute({ navigation }: YouProps<'Sensors'>): React.JSX.Element {
  const { sensors, ready, loadFailed, refresh } = useSensors();
  const now = useClock();
  const underCover = !useSeason().spaces.some((space) =>
    standsInTheOutdoorForecast(space.exposure),
  );
  useFocusEffect(refresh);
  return (
    <SensorsScreen
      loadFailed={loadFailed}
      now={now}
      onAdd={() => {
        navigation.navigate('ConnectEcowitt');
      }}
      onBack={() => {
        navigation.popTo('You');
      }}
      onOpen={(sensor) => {
        navigation.navigate('Sensor', { sensorId: sensor.id });
      }}
      onRetry={refresh}
      ready={ready}
      sensors={sensors}
      underCover={underCover}
    />
  );
}

export function AddSensorRoute({ navigation }: YouProps<'AddSensor'>): React.JSX.Element {
  return (
    <AddSensorScreen
      onBack={() => {
        navigation.popTo('Sensors');
      }}
      onEcowitt={() => {
        navigation.navigate('ConnectEcowitt');
      }}
    />
  );
}

export function ConnectEcowittRoute({ navigation }: YouProps<'ConnectEcowitt'>): React.JSX.Element {
  const { connectedStations, refresh } = useSensors();
  const alreadyConnected = useMemo(
    () => connectedStations ?? new Set<string>(),
    [connectedStations],
  );
  const say = useSnackbar();
  const flow = useConnectEcowitt(
    connectedStations,
    () => {
      refresh();
      say(CONNECTED_FIRST_READINGS);
      navigation.popTo('Sensors');
    },
    () => {
      navigation.popTo('Sensors');
    },
  );
  return <ConnectEcowittScreen alreadyConnected={alreadyConnected} flow={flow} />;
}

export function SensorRoute({ navigation, route }: YouProps<'Sensor'>): React.JSX.Element | null {
  const { sensors, refresh, hide, unhide } = useSensors();
  const say = useSnackbar();
  const now = useClock();
  const { units } = useAccount();
  const rainDays = useSeasonStoreIfAny()?.heldSensorDays ?? NO_SENSOR_DAYS;
  const sensor = sensors.find((held) => held.id === route.params.sensorId);
  const leave = useCallback(() => {
    navigation.popTo('Sensors');
  }, [navigation]);
  if (sensor === undefined) return null;
  return (
    <SensorScreen
      now={now}
      onBack={leave}
      rainDays={rainDays}
      units={units.preferences}
      onRemove={() => {
        hide(sensor.id);
        say(SENSOR_REMOVED, {
          write: () => {
            removeSensor(sensor.id)
              .catch((thrown: unknown) => {
                logFailure(
                  'the sensor was not removed',
                  thrown instanceof Error ? thrown.message : '',
                );
                unhide(sensor.id);
              })
              .finally(refresh);
          },
          undo: () => {
            unhide(sensor.id);
          },
        });
        leave();
      }}
      onRename={async (label) => {
        await renameSensor(sensor.id, label);
        refresh();
      }}
      sensor={sensor}
    />
  );
}
