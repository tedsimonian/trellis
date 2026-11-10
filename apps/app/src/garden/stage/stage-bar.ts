import type { Planting } from '@trellis/domain';

import { wasAlreadyGrowing } from '../already-growing';
import { STAGE_BAR_STEPS, STAGE_BAR_STEPS_ALREADY_GROWING, STAGE_BAR_STEPS_BOUGHT } from '../copy';
import { drawnStateOf } from './growth-stage';
import { shapeOf, type StageShape } from './stage-shape';

export interface StageBar {
  readonly steps: readonly string[];
  readonly shapes: readonly StageShape[];
  readonly reached: number;
}

const SHAPES_FROM_SEED: readonly StageShape[] = ['seed', 'sprout', 'leafy', 'fruit', 'picked'];

const SHAPES_BOUGHT: readonly StageShape[] = ['sprout', 'leafy', 'fruit', 'picked'];

function boughtSteps(planting: Planting): readonly string[] {
  return wasAlreadyGrowing(planting) ? STAGE_BAR_STEPS_ALREADY_GROWING : STAGE_BAR_STEPS_BOUGHT;
}

export function stageBarFor(planting: Planting): StageBar | null {
  const bought = planting.source === 'seedling';
  const steps = bought ? boughtSteps(planting) : STAGE_BAR_STEPS;
  const shapes = bought ? SHAPES_BOUGHT : SHAPES_FROM_SEED;
  if (planting.status === 'harvested') return { steps, shapes, reached: steps.length };
  const state = drawnStateOf(planting);
  if (state === 'planned' || state === 'spent') return null;
  return { steps, shapes, reached: shapes.indexOf(shapeOf(planting)) + 1 };
}

export function isReadyToPick(bar: StageBar): boolean {
  return bar.reached === bar.steps.length - 1;
}
