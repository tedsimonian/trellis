import { useSeason, useSeasonStore } from '../../store/season';
import { useSnackbar } from '../../ui/snackbar';
import { gardenCity } from '../../you/city';
import { movedTo } from '../../you/copy';
import { useChangeCity } from '../../you/use-change-city';
import { ChangeCityScreen } from '../change-city-screen';

export function ChangeCityRoute({ onLeave }: { readonly onLeave: () => void }): React.JSX.Element {
  const season = useSeason();
  const { moveBeds } = useSeasonStore();
  const say = useSnackbar();
  const flow = useChangeCity((moved) => {
    moveBeds(moved);
    say(movedTo(moved.location.label));
  }, onLeave);
  return <ChangeCityScreen flow={flow} standing={gardenCity(season)} />;
}
