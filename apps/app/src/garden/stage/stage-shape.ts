import type { Planting, StageKey } from '@trellis/domain';

import { drawnStateOf, PLANNED } from './growth-stage';

export type StageShape = 'seed' | 'sprout' | 'leafy' | 'fruit' | 'picked';

const SHAPE_BY_KEY: Readonly<Record<StageKey, StageShape>> = {
  sown: 'seed',
  germinated: 'sprout',
  seedling: 'sprout',
  establishment: 'sprout',
  vegetative: 'leafy',
  flowering: 'leafy',
  fruiting: 'leafy',
  bud_break: 'leafy',
  harvest: 'fruit',
  senescence: 'picked',
  dormant: 'picked',
};

function shapeOfState(planting: Planting): StageShape {
  const state = drawnStateOf(planting);
  if (state === PLANNED) return 'seed';
  if (state === 'spent') return 'picked';
  return SHAPE_BY_KEY[planting.current_stage_key];
}

export function shapeOf(planting: Planting): StageShape {
  const shape = shapeOfState(planting);
  return shape === 'seed' && planting.source === 'seedling' ? 'sprout' : shape;
}
