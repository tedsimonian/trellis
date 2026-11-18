import { logFailure, reasonOf } from '../model/log';

import { removeSensor } from '../backend/sensors';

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
          logFailure('the sensor was not removed', reasonOf(thrown));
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
