import type { GardenSpace } from '@trellis/domain';
import { useEffect, useRef } from 'react';

import { useClock } from '../../device/use-clock';
import { useSeasonStore } from '../../store/season';

import { sayEditRefused } from '../edit-refusal';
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
  postContainerType,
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
  postSpacePurpose,
  postContainerSize,
  postContainerQuantity,
  postContainerResting,
  postSpaceResting,
  postRestOffer,
  postRestWhileAway,
  postStillTending,
  postPlantingWatered,
  postPlantingWateredBack,
  postPlantingUnended,
  postPlantingResumed,
  postEndingAwaitsAnswer,
  postPlantingUnsown,
  postPlantingGone,
  postSupplyMark,
  postPlantingShadeUp,
  postPlantingSown,
  postPlantingStage,
  postSpaceName,
  postSpacePlace,
  postStillPicking,
} from '../writes/post-edit';
import { readMeasuredCell } from './measured-cell-store';
import { readOwnSpaces } from '../read-own-spaces';
import { publishEdits } from '../writes/publish-edit';
import { reversalStands, type Reversal } from '../../model/reversals';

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
  setContainerType: postContainerType,
  setCount: postPlantingCount,
  setContainer: postPlantingContainer,
  setSown: postPlantingSown,
  setUnsown: postPlantingUnsown,
  setUnended: postPlantingUnended,
  setResumed: postPlantingResumed,
  setEndingAwaitsAnswer: postEndingAwaitsAnswer,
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
  setPurpose: postSpacePurpose,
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
  reversals: readonly Reversal[],
  settle: (settled: readonly Reversal[]) => void,
  cellKey: string,
): Promise<void> {
  const owed = [...reversals, ...editsOwed(spaces, held.current.known)];
  if (owed.length === 0) return;
  const { sent, refused } = await publishEdits(STEPS, { spaces, cellKey, edits: owed });
  sayEditRefused(refused);
  held.current = { ...held.current, known: knownAfter(spaces, held.current.known, sent) };
  settle(reversals.filter((reversal) => sent.includes(reversal)));
}

function owedAfterTick(held: { current: Held }, spaces: readonly GardenSpace[]): boolean {
  const owed = editsOwed(spaces, held.current.tried);
  held.current = {
    known: knownAfter(spaces, held.current.known, []),
    tried: knownAfter(spaces, held.current.tried, owed),
  };
  if (editsOwed(spaces, held.current.known).length === 0) sayEditRefused([]);
  return owed.length > 0;
}

export function useGardenEdits(): void {
  const { season, reversals, settleReversals } = useSeasonStore();
  const settle = useRef(settleReversals);
  useEffect(() => {
    settle.current = settleReversals;
  }, [settleReversals]);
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
    const standing = reversals.filter((reversal) => reversalStands(spaces, reversal));
    if (standing.length < reversals.length) {
      settle.current(reversals.filter((reversal) => !standing.includes(reversal)));
    }
    if (!owedAfterTick(held, spaces) && standing.length === 0) return;
    const settleSent = (settled: readonly Reversal[]): void => {
      settle.current(settled);
    };
    queue.current = queue.current.then(
      () => runOnce(held, spaces, standing, settleSent, cellKey),
      () => runOnce(held, spaces, standing, settleSent, cellKey),
    );
  }, [season, reversals, clock]);
}
