import * as Brightness from 'expo-brightness';
import { LightSensor } from 'expo-sensors';
import { Platform } from 'react-native';

import { ambientFromBrightness, type AmbientReading } from './ambient-scheme';

/**
 * The one place this app tries to find out how much light is falling on the
 * phone.
 *
 * It holds no rule. Every decision made from a reading is in `ambient-scheme`,
 * which is pure and tested; this file is the edge that produces the readings and
 * says honestly when it cannot.
 *
 * The two platforms answer differently, and `foundations-sunlight.html` says why.
 * Android exposes real illuminance, so the measured lux thresholds are used
 * directly. iOS exposes no ambient light sensor at all, so the design system
 * infers from the panel instead: with auto-brightness on, a bright panel means
 * the phone is fighting the sun. That inference needs to know that auto-
 * brightness is on, and iOS publishes no way to ask, so the read fails and the
 * gardener's setting stands. That is the captain's decision of 2026-08-09, and
 * it is the ordinary case on that platform rather than an error path.
 */

/**
 * How often the light sensor reports, in milliseconds.
 *
 * The design system states no sampling rate, so this is set from the two things
 * it does state: it is slower than the switch it triggers, which is 200 ms, and
 * far faster than a gardener walks from a doorway into open sun. Sampling
 * quicker would burn battery to redraw the same palette.
 */
const AMBIENT_SAMPLE_INTERVAL_MS = 1_000;

/** What a caller does to stop listening. */
export type Unwatch = () => void;

/**
 * Reads the iOS proxy once.
 *
 * Both halves are asked for, and either one failing is a failed read. On iOS the
 * brightness mode resolves to nothing at all, because the module implements that
 * call on Android only, so this returns `unavailable` there every time.
 *
 * @returns What was learned, which on iOS today is nothing.
 */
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

/**
 * Watches the light through the phone's own sensor.
 *
 * @param onReading - Called with each reading, and once with `unavailable` when
 *   the phone has no light sensor to read.
 * @returns The way to stop.
 */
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

/**
 * Watches the light through the iOS brightness proxy.
 *
 * @param onReading - Called with the first read, and with each panel change
 *   after it.
 * @returns The way to stop.
 */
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

/**
 * Follows the light around the phone for as long as somebody is listening.
 *
 * @param onReading - Called with every reading, including the failed ones. A
 *   failed reading is information: it is what tells the rule to stop overriding
 *   and hand the decision back to the gardener's setting.
 * @returns The way to stop listening.
 */
export function watchAmbientLight(onReading: (reading: AmbientReading) => void): Unwatch {
  if (Platform.OS === 'android') return watchIlluminance(onReading);
  if (Platform.OS === 'ios') return watchBrightness(onReading);
  onReading({ kind: 'unavailable' });
  return () => undefined;
}
