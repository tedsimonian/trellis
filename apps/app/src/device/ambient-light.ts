import * as Brightness from 'expo-brightness';
import { LightSensor } from 'expo-sensors';
import { Platform } from 'react-native';

import { ambientFromBrightness, type AmbientReading } from './ambient-reading';

const AMBIENT_SAMPLE_INTERVAL_MS = 1_000;

export type Unwatch = () => void;

// expo-brightness implements getSystemBrightnessModeAsync on Android only, so this read answers unavailable on iOS every time: https://docs.expo.dev/versions/latest/sdk/brightness/
async function readBrightnessProxy(): Promise<AmbientReading> {
  try {
    if (!(await Brightness.isAvailableAsync())) return { kind: 'unavailable' };
    const mode: unknown = await Brightness.getSystemBrightnessModeAsync();
    const automatic = mode === Brightness.BrightnessMode.AUTOMATIC;
    return ambientFromBrightness(
      automatic,
      automatic ? await Brightness.getBrightnessAsync() : null,
    );
  } catch {
    return { kind: 'unavailable' };
  }
}

function watchIlluminance(onReading: (reading: AmbientReading) => void): Unwatch {
  let subscription: { remove: () => void } | null = null;
  let stopped = false;

  void LightSensor.isAvailableAsync()
    .then((available) => {
      if (stopped) return;
      if (!available) {
        onReading({ kind: 'unavailable' });
        return;
      }
      LightSensor.setUpdateInterval(AMBIENT_SAMPLE_INTERVAL_MS);
      subscription = LightSensor.addListener(({ illuminance }) => {
        onReading({ kind: 'illuminance', lux: illuminance });
      });
    })
    .catch(() => {
      if (!stopped) onReading({ kind: 'unavailable' });
    });

  return () => {
    stopped = true;
    subscription?.remove();
  };
}

function watchBrightness(onReading: (reading: AmbientReading) => void): Unwatch {
  let stopped = false;
  const subscription = Brightness.addBrightnessListener(() => {
    void readBrightnessProxy().then((reading) => {
      if (!stopped) onReading(reading);
    });
  });

  void readBrightnessProxy().then((reading) => {
    if (!stopped) onReading(reading);
  });

  return () => {
    stopped = true;
    subscription.remove();
  };
}

// Expo LightSensor is Android-only, because iOS publishes no ambient light sensor: https://docs.expo.dev/versions/latest/sdk/light-sensor/
export function watchAmbientLight(onReading: (reading: AmbientReading) => void): Unwatch {
  if (Platform.OS === 'android') return watchIlluminance(onReading);
  if (Platform.OS === 'ios') return watchBrightness(onReading);
  onReading({ kind: 'unavailable' });
  return () => undefined;
}
