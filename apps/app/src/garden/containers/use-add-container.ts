import type { Container, GardenSpace } from '@trellis/domain';

import { useAccount } from '../../account/account';
import { useClock } from '../../device/use-clock';
import {
  gardenCaps,
  capStopsAddingAContainer,
  roomForAContainer,
  type FlowRoom,
  type CapReached,
} from '../../entitlement/caps';
import { CURRENT_ALLOWANCES } from '../../entitlement/plan';
import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { deviceDateOf } from '../../model/calendar';
import { useSeason, useSeasonStore } from '../../store/season';
import { containerFrom, type AddContainerAnswers } from '../add-container';
import { growingPlantings } from '../already-growing';
import { catalogueCropsFor } from '../shortlist/catalogue';
import { writeContainer } from '../writes/write-container';

interface AddContainer {
  readonly capReached: CapReached | null;
  readonly room: FlowRoom;
  readonly add: (answers: AddContainerAnswers) => void;
}

export function useAddContainer(
  space: GardenSpace | undefined,
  onAdded: (container: Container) => void,
): AddContainer {
  const { units } = useAccount();
  const season = useSeason();
  const store = useSeasonStore();
  const today = deviceDateOf(useClock());
  const caps = gardenCaps(season.spaces, CURRENT_ALLOWANCES);
  const add = (answers: AddContainerAnswers): void => {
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
    const crops = catalogueCropsFor(answers.growing.map(({ slug }) => slug));
    store.addContainer({ spaceId: space.id, container, growing, crops, today });
    onAdded(container);
    void writeContainer({
      space,
      cellKey: season.climate.cell_key,
      container,
      plantings: growing,
      crops,
    });
  };
  return { capReached: capStopsAddingAContainer(caps), room: roomForAContainer(caps), add };
}
