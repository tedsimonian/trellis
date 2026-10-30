import type { Planting, StageKey } from '@trellis/domain';

import { STAGE_BAR_STEPS, STAGE_BAR_STEPS_BOUGHT } from './copy';
import { drawnStateOf } from './stage';
import { shapeOf, type StageShape } from './stage-shape';

export interface StageBar {
  readonly steps: readonly string[];
  readonly shapes: readonly StageShape[];
  readonly reached: number;
}

type Phase = 'started' | 'up' | 'growing' | 'ready';

const PHASE_BY_KEY: Readonly<Record<StageKey, Phase | null>> = {
  sown: 'started',
  germinated: 'up',
  seedling: 'up',
  establishment: 'up',
  vegetative: 'growing',
  flowering: 'growing',
  fruiting: 'growing',
  bud_break: 'growing',
  harvest: 'ready',
  senescence: null,
  dormant: null,
};

const FROM_SEED: Readonly<Record<Phase, number>> = { started: 1, up: 2, growing: 3, ready: 4 };

const SHAPES_FROM_SEED: readonly StageShape[] = ['seed', 'sprout', 'leafy', 'fruit', 'picked'];

const SHAPES_BOUGHT: readonly StageShape[] = ['sprout', 'leafy', 'fruit', 'picked'];

const BOUGHT: Readonly<Record<Phase, number>> = { started: 1, up: 1, growing: 2, ready: 3 };

export function stageBarFor(planting: Planting): StageBar | null {
  const bought = planting.source === 'seedling';
  const steps = bought ? STAGE_BAR_STEPS_BOUGHT : STAGE_BAR_STEPS;
  const shapes = bought ? SHAPES_BOUGHT : SHAPES_FROM_SEED;
  if (planting.status === 'harvested') return { steps, shapes, reached: steps.length };
  const state = drawnStateOf(planting);
  if (state === 'planned' || state === 'spent') return null;
  const phase = PHASE_BY_KEY[planting.current_stage_key];
  if (phase === null) return null;
  const reached = bought ? BOUGHT[phase] : FROM_SEED[phase];
  const shape = shapeOf(planting);
  return { steps, shapes: shapes.map((step, at) => (at === reached - 1 ? shape : step)), reached };
}

export function isReadyToPick(bar: StageBar): boolean {
  return bar.reached === bar.steps.length - 1;
}
