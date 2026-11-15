import { ADD_A_SENSOR, BACK_TO_SENSORS, PICK_WHAT_YOU_HAVE, SOURCE_LABEL } from '../sensors/copy';
import { ListedBlock } from '../ui/listed-block';
import { PickGroup } from '../ui/pick-row';
import { PushedScreen } from '../ui/pushed-screen';

import { Purpose, SensorPage } from './sensor-page';

export function AddSensorScreen({
  onEcowitt,
  onBack,
}: {
  readonly onEcowitt: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <PushedScreen backLabel={BACK_TO_SENSORS} listed onBack={onBack} title={ADD_A_SENSOR}>
      <SensorPage>
        <ListedBlock>
          <Purpose>{PICK_WHAT_YOU_HAVE}</Purpose>
        </ListedBlock>
        <PickGroup rows={[{ label: SOURCE_LABEL.ecowitt, onOpen: onEcowitt }]} />
      </SensorPage>
    </PushedScreen>
  );
}
