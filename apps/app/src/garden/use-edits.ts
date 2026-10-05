import type { GardenSpace } from '@trellis/domain';
import { useEffect, useRef } from 'react';

import { useClock } from '../device/use-clock';
import { useSeasonStore } from '../store/season';

import { sayEditRefused } from './edit-refusal';
import { editsOwed, knownAfter, NOTHING_PUBLISHED, type PublishedAnswers } from './edits';
import {
  forgetAccountName,
  readAccountNames,
  readIdentities,
  rememberSpace,
} from './identity-store';
import {
  postContainerLabel,
  postContainerFilled,
  postEmptyHandedPickings,
  postHardeningProgress,
  postJobDone,
  postJobUndone,
  postPlantingContainer,
  postPlantingCount,
  postPlantingCover,
  postPlantingEnded,
  postSpaceSun,
  postGreenhouseHeating,
  postGreenhouseThermometer,
  postGreenhouseVentilation,
  postSpaceGrowLight,
  postContainerSize,
  postContainerQuantity,
  postContainerResting,
  postSpaceResting,
  postRestOffer,
  postRestWhileAway,
  postStillTending,
  postPlantingWatered,
  postPlantingWateredBack,
  postPlantingUnsown,
  postPlantingGone,
  postSupplyMark,
  postPlantingShadeUp,
  postPlantingSown,
  postPlantingStage,
  postSpaceName,
  postSpacePlace,
  postStillPicking,
} from './post-edit';
import { readMeasuredCell } from './measured-cell-store';
import { readOwnSpaces } from './post-planting';
import { publishEdits } from './publish-edit';

const STEPS = {
  readIdentities,
  readAccountNames,
  readSpaces: readOwnSpaces,
  remember: rememberSpace,
  forgetAccountName,
  setName: postSpaceName,
  setPlace: postSpacePlace,
  readCell: readMeasuredCell,
  setLabel: postContainerLabel,
  setFilled: postContainerFilled,
  setCount: postPlantingCount,
  setContainer: postPlantingContainer,
  setSown: postPlantingSown,
  setUnsown: postPlantingUnsown,
  removePlanting: postPlantingGone,
  setStage: postPlantingStage,
  setCover: postPlantingCover,
  setMark: postSupplyMark,
  setJobDone: postJobDone,
  setJobUndone: postJobUndone,
  setWatered: postPlantingWatered,
  setWateredBack: postPlantingWateredBack,
  setHardened: postHardeningProgress,
  setShaded: postPlantingShadeUp,
  setEmptyHanded: postEmptyHandedPickings,
  setStillPicking: postStillPicking,
  setEnded: postPlantingEnded,
  setSun: postSpaceSun,
  setHeating: postGreenhouseHeating,
  setThermometer: postGreenhouseThermometer,
  setVents: postGreenhouseVentilation,
  setGrowLight: postSpaceGrowLight,
  setContainerSize: postContainerSize,
  setContainerCount: postContainerQuantity,
  setContainerResting: postContainerResting,
  setResting: postSpaceResting,
  recordRestWhileAway: postRestWhileAway,
  recordRestOffer: postRestOffer,
  setStillTending: postStillTending,
};

interface Held {
  known: PublishedAnswers;
  tried: PublishedAnswers;
}

async function runOnce(
  held: { current: Held },
  spaces: readonly GardenSpace[],
  takenBack: ReadonlySet<string>,
  forgetUnsown: (plantingIds: readonly string[]) => void,
  cellKey: string,
): Promise<void> {
  const owed = editsOwed(spaces, held.current.known, takenBack);
  if (owed.length === 0) return;
  const { sent, refused } = await publishEdits(STEPS, { spaces, cellKey, edits: owed });
  sayEditRefused(refused);
  held.current = { ...held.current, known: knownAfter(spaces, held.current.known, sent) };
  forgetUnsown(sent.flatMap((edit) => (edit.kind === 'unsown' ? [edit.plantingId] : [])));
}

function owedAfterTick(
  held: { current: Held },
  spaces: readonly GardenSpace[],
  takenBack: ReadonlySet<string>,
): boolean {
  const owed = editsOwed(spaces, held.current.tried, takenBack);
  held.current = {
    known: knownAfter(spaces, held.current.known, []),
    tried: knownAfter(spaces, held.current.tried, owed),
  };
  if (editsOwed(spaces, held.current.known, takenBack).length === 0) sayEditRefused([]);
  return owed.length > 0;
}

export function useGardenEdits(): void {
  const { season, unsownByTakeBack, forgetUnsown } = useSeasonStore();
  const forget = useRef(forgetUnsown);
  useEffect(() => {
    forget.current = forgetUnsown;
  }, [forgetUnsown]);
  const clock = useClock();
  const held = useRef<Held>({ known: NOTHING_PUBLISHED, tried: NOTHING_PUBLISHED });
  const acted = useRef<Date | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (season === null) return;
    const spaces = season.spaces;
    const cellKey = season.climate.cell_key;
    if (acted.current !== clock) {
      acted.current = clock;
      held.current = { ...held.current, tried: held.current.known };
    }
    if (!owedAfterTick(held, spaces, unsownByTakeBack)) return;
    const forgetSent = (ids: readonly string[]): void => {
      forget.current(ids);
    };
    queue.current = queue.current.then(
      () => runOnce(held, spaces, unsownByTakeBack, forgetSent, cellKey),
      () => runOnce(held, spaces, unsownByTakeBack, forgetSent, cellKey),
    );
  }, [season, unsownByTakeBack, clock]);
}
