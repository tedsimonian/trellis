import { useEffect, useRef, useState } from 'react';

import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { useClock } from '../../device/use-clock';
import { useSeasonStore, type SeasonHandle } from '../../store/season';

import { rememberSpace } from '../../account/account-id-store';
import { rememberMeasuredCell } from '../../store/measured-cell-store';
import { STORED_GARDEN_READS } from '../../backend/garden';
import { forecastFor } from '../../season/season-for';
import { noteGardenNotRead, readFailureCaseOf, type GardenReadCase } from './read-failure';
import { restoreGarden, type GardenReadSteps, type GardenRestoreOutcome } from './restore';

const GARDEN_READ_STEPS: GardenReadSteps = { ...STORED_GARDEN_READS, readForecast: forecastFor };

interface OutOfReach {
  readonly status: 'out-of-reach';
  readonly failure: GardenReadCase;
  readonly retry: () => void;
  readonly rereading: boolean;
}

export type GardenRestoreState =
  { readonly status: 'reading' } | { readonly status: 'settled' } | OutOfReach;

type RestorePhase =
  | { readonly kind: 'reading' }
  | { readonly kind: 'no-garden' }
  | { readonly kind: 'out-of-reach'; readonly failure: GardenReadCase };

const READING_PHASE: RestorePhase = { kind: 'reading' };

const READING: GardenRestoreState = { status: 'reading' };
const SETTLED: GardenRestoreState = { status: 'settled' };

interface ReadAnswer {
  readonly attempt: number;
  readonly phase: RestorePhase;
}

const FIRST: ReadAnswer = { attempt: 0, phase: READING_PHASE };

export function useGardenRestore(): GardenRestoreState {
  const store = useSeasonStore();
  const clock = useClock();
  const [answer, setAnswer] = useState<ReadAnswer>(FIRST);
  const [attempt, setAttempt] = useState(FIRST.attempt);

  const wanted = wantsARead(store);

  const plant = useRef(store.replaceSeason);
  useEffect(() => {
    plant.current = store.replaceSeason;
  });

  useEffect(() => {
    if (!wanted) return;
    let alive = true;
    void restoreGarden(GARDEN_READ_STEPS, { now: clock, catalogue: CROP_CATALOGUE }).then(
      async (outcome: GardenRestoreOutcome) => {
        if (outcome.kind !== 'restored') {
          const phase = phaseOf(outcome);
          if (alive) setAnswer({ attempt, phase });
          return;
        }
        await Promise.all([
          ...outcome.accountIds.map((restored) => rememberSpace(restored.spaceId, restored.minted)),
          rememberMeasuredCell(outcome.measured),
        ]);
        if (alive) plant.current(outcome.wire);
      },
    );
    return () => {
      alive = false;
    };
  }, [wanted, clock, attempt]);

  const retry = (): void => {
    setAttempt((current) => current + 1);
  };
  return wanted
    ? afterRead(answer.phase, { retry, rereading: answer.attempt !== attempt })
    : withoutRead(store.reading);
}

function wantsARead({ reading, season }: Pick<SeasonHandle, 'reading' | 'season'>): boolean {
  return !reading && season === null;
}

function withoutRead(reading: boolean): GardenRestoreState {
  return reading ? READING : SETTLED;
}

function afterRead(
  phase: RestorePhase,
  { retry, rereading }: Pick<OutOfReach, 'retry' | 'rereading'>,
): GardenRestoreState {
  if (phase.kind === 'out-of-reach')
    return { status: 'out-of-reach', failure: phase.failure, retry, rereading };
  return rereading || phase.kind === 'reading' ? READING : SETTLED;
}

function phaseOf(outcome: Exclude<GardenRestoreOutcome, { kind: 'restored' }>): RestorePhase {
  if (outcome.kind !== 'out-of-reach') return { kind: 'no-garden' };
  noteGardenNotRead(outcome.fault, outcome.reason);
  return { kind: 'out-of-reach', failure: readFailureCaseOf(outcome.fault) };
}
