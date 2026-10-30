import type { Planting } from '@trellis/domain';

import { drawnStateOf, type DrawnState } from './stage';

export type StageShape = 'seed' | 'sprout' | 'leafy' | 'fruit' | 'picked';

const SHAPE_BY_STATE: Readonly<Record<DrawnState, StageShape>> = {
  planned: 'seed',
  sown: 'seed',
  seedling: 'sprout',
  growing: 'leafy',
  ready: 'fruit',
  spent: 'picked',
};

export function shapeOf(planting: Planting): StageShape {
  const shape = SHAPE_BY_STATE[drawnStateOf(planting)];
  return shape === 'seed' && planting.source === 'seedling' ? 'sprout' : shape;
}
