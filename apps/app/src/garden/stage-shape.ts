import type { DrawnState } from './stage';

export type StageShape = 'seed' | 'sprout' | 'leafy' | 'fruit' | 'picked';

const SHAPE_BY_STATE: Readonly<Record<DrawnState, StageShape>> = {
  planned: 'seed',
  sown: 'seed',
  seedling: 'sprout',
  growing: 'leafy',
  ready: 'fruit',
  spent: 'picked',
};

export function shapeOf(state: DrawnState): StageShape {
  return SHAPE_BY_STATE[state];
}
