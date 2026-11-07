import type { Container, GardenSpace } from '@trellis/domain';

import { useAccount } from '../../account/account';
import { useClock } from '../../device/use-clock';
import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { deviceDateOf } from '../../model/calendar';
import { useSeason, useSeasonStore } from '../../store/season';
import { containerFrom, type AddContainerAnswers } from '../add-container';
import { growingPlantings } from '../already-growing';
import { cropsNamed, writeContainer } from '../writes/write-container';

export function useAddContainer(
  space: GardenSpace | undefined,
  onAdded: (container: Container) => void,
): (answers: AddContainerAnswers) => void {
  const { units } = useAccount();
  const season = useSeason();
  const store = useSeasonStore();
  const today = deviceDateOf(useClock());
  return (answers) => {
    if (space === undefined) return;
    const container = containerFrom(space, answers, units.preferences);
    if (container === null) return;
    const growing = growingPlantings({
      idPrefix: `${container.id}-growing`,
      container,
      catalogue: CROP_CATALOGUE,
      named: answers.growing,
      today,
    });
    store.addContainer({
      spaceId: space.id,
      container,
      growing,
      crops: cropsNamed(answers.growing),
      today,
    });
    onAdded(container);
    void writeContainer(space, season.climate.cell_key, container, growing, answers.growing);
  };
}
