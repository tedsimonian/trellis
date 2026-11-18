import { ADD_A_SENSOR, KEYS_ARE_KEPT, ONLY_ECOWITT_FOR_NOW, SOURCE_LABEL } from '../sensors/copy';
import { ListedBlock } from '../ui/listed-block';
import { PickGroup } from '../ui/pick-row';
import { PushedScreen } from '../ui/pushed-screen';

import { Purpose, SensorPage } from './sensor-page';
import { BACK } from '../ui/copy';

export function AddSensorScreen({
  onEcowitt,
  onBack,
}: {
  readonly onEcowitt: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <PushedScreen backLabel={BACK} body="listed" onBack={onBack} title={ADD_A_SENSOR}>
      <SensorPage>
        <ListedBlock>
          <Purpose>{ONLY_ECOWITT_FOR_NOW}</Purpose>
        </ListedBlock>
        <PickGroup rows={[{ label: SOURCE_LABEL.ecowitt, onOpen: onEcowitt }]} />
        <ListedBlock>
          <Purpose>{KEYS_ARE_KEPT}</Purpose>
        </ListedBlock>
      </SensorPage>
    </PushedScreen>
  );
}
