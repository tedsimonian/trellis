import type { GardenSpace } from '@trellis/domain';
import { useEffect, useRef } from 'react';

import { useClock } from '../../device/use-clock';
import { useSeasonStore } from '../../store/season';

import { sayEditRefused } from '../edit-refusal';
import { editsOwed } from './edits';
import { knownAfter, NOTHING_PUBLISHED, type PublishedFields } from './published-fields';
import {
  forgetAccountName,
  readAccountNames,
  readAccountIds,
  rememberSpace,
} from './account-id-store';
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
  readAccountIds,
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

interface PublishedSoFar {
  known: PublishedFields;
  tried: PublishedFields;
}

async function runOnce(
  published: { current: PublishedSoFar },
  spaces: readonly GardenSpace[],
  reversals: readonly Reversal[],
  onSent: (sent: readonly Reversal[]) => void,
  cellKey: string,
): Promise<void> {
  const owed = [...reversals, ...editsOwed(spaces, published.current.known)];
  if (owed.length === 0) return;
  const { sent, refused } = await publishEdits(STEPS, { spaces, cellKey, edits: owed });
  sayEditRefused(refused);
  published.current = {
    ...published.current,
    known: knownAfter(spaces, published.current.known, sent),
  };
  onSent(reversals.filter((reversal) => sent.includes(reversal)));
}

function owedAfterTick(
  published: { current: PublishedSoFar },
  spaces: readonly GardenSpace[],
): boolean {
  const owed = editsOwed(spaces, published.current.tried);
  published.current = {
    known: knownAfter(spaces, published.current.known, []),
    tried: knownAfter(spaces, published.current.tried, owed),
  };
  if (editsOwed(spaces, published.current.known).length === 0) sayEditRefused([]);
  return owed.length > 0;
}

export function useGardenEdits(): void {
  const { season, reversals, markReversalsSent } = useSeasonStore();
  const markSent = useRef(markReversalsSent);
  useEffect(() => {
    markSent.current = markReversalsSent;
  }, [markReversalsSent]);
  const clock = useClock();
  const published = useRef<PublishedSoFar>({ known: NOTHING_PUBLISHED, tried: NOTHING_PUBLISHED });
  const acted = useRef<Date | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (season === null) return;
    const spaces = season.spaces;
    const cellKey = season.climate.cell_key;
    if (acted.current !== clock) {
      acted.current = clock;
      published.current = { ...published.current, tried: published.current.known };
    }
    const standing = reversals.filter((reversal) => reversalStands(spaces, reversal));
    if (standing.length < reversals.length) {
      markSent.current(reversals.filter((reversal) => !standing.includes(reversal)));
    }
    if (!owedAfterTick(published, spaces) && standing.length === 0) return;
    const onSent = (sent: readonly Reversal[]): void => {
      markSent.current(sent);
    };
    queue.current = queue.current.then(
      () => runOnce(published, spaces, standing, onSent, cellKey),
      () => runOnce(published, spaces, standing, onSent, cellKey),
    );
  }, [season, reversals, clock]);
}
