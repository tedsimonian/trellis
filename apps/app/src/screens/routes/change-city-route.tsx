import { COULD_NOT_REMOVE_LEFT_SENSOR } from '../../sensors/copy';
import { removeSensors } from '../../sensors/remove-sensors';
import { useSensors } from '../../sensors/use-sensors';
import { useSeason, useSeasonStore } from '../../store/season';
import { useSnackbar } from '../../ui/snackbar';
import { gardenCity } from '../../you/city';
import { movedAndSensorsRemoved, movedTo } from '../../you/copy';
import { useChangeCity } from '../../you/use-change-city';
import { ChangeCityScreen } from '../change-city-screen';

export function ChangeCityRoute({ onLeave }: { readonly onLeave: () => void }): React.JSX.Element {
  const season = useSeason();
  const { moveGarden } = useSeasonStore();
  const { hide, unhide, refresh } = useSensors();
  const say = useSnackbar();
  const cityChange = useChangeCity((moved, left) => {
    moveGarden(moved);
    if (left.length === 0) {
      say(movedTo(moved.location.label));
      return;
    }
    const ids = left.map((sensor) => sensor.id);
    ids.forEach(hide);
    say(movedAndSensorsRemoved(moved.location.label, ids.length), {
      write: () => {
        removeSensors(ids, unhide, refresh, () => {
          say(COULD_NOT_REMOVE_LEFT_SENSOR);
        });
      },
      undo: () => {
        ids.forEach(unhide);
      },
    });
  }, onLeave);
  return <ChangeCityScreen cityChange={cityChange} standing={gardenCity(season)} />;
}
