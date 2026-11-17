import { logFailure } from '../crash/log';

import { removeSensor } from './sensors-account';

export function removeSensors(
  sensorIds: readonly string[],
  unhide: (sensorId: string) => void,
  refresh: () => void,
  failed: () => void = () => undefined,
): void {
  void Promise.all(
    sensorIds.map((sensorId) =>
      removeSensor(sensorId).then(
        () => true,
        (thrown: unknown) => {
          logFailure('the sensor was not removed', thrown instanceof Error ? thrown.message : '');
          unhide(sensorId);
          return false;
        },
      ),
    ),
  )
    .then((removed) => {
      if (removed.includes(false)) failed();
    })
    .finally(refresh);
}
