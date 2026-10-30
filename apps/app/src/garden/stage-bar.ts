import type { Planting } from '@trellis/domain';

import { STAGE_BAR_STEPS, STAGE_BAR_STEPS_BOUGHT } from './copy';
import { drawnStateOf, type DrawnState } from './stage';

export interface StageBar {
  readonly steps: readonly string[];
  readonly reached: number;
}

const REACHED: Readonly<Partial<Record<DrawnState, number>>> = {
  sown: 1,
  seedling: 2,
  growing: 3,
  ready: 4,
};

const PICKED = STAGE_BAR_STEPS.length;

function reachedBy(planting: Planting): number | null {
  if (planting.status === 'harvested') return PICKED;
  return REACHED[drawnStateOf(planting)] ?? null;
}

export function stageBarFor(planting: Planting): StageBar | null {
  const reached = reachedBy(planting);
  if (reached === null) return null;
  return {
    steps: planting.source === 'seedling' ? STAGE_BAR_STEPS_BOUGHT : STAGE_BAR_STEPS,
    reached,
  };
}

export function isReadyToPick(bar: StageBar): boolean {
  return bar.reached === PICKED - 1;
}
