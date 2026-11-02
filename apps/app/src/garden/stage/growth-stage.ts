import { assertNever, type Planting, type StageKey } from '@trellis/domain';

export type GrowthStage = 'sown' | 'seedling' | 'growing' | 'ready' | 'spent';

export const PLANNED = 'planned' as const;

export type DrawnState = typeof PLANNED | GrowthStage;

export type GroupState =
  'planned' | 'sown' | 'growing' | 'finished' | 'failed' | 'pulled-out' | 'shut' | 'spent';

const STAGE_BY_KEY: Readonly<Record<StageKey, GrowthStage>> = {
  sown: 'sown',
  germinated: 'seedling',
  seedling: 'seedling',
  vegetative: 'growing',
  flowering: 'growing',
  fruiting: 'ready',
  harvest: 'ready',
  senescence: 'spent',
  establishment: 'seedling',
  dormant: 'spent',
  bud_break: 'growing',
};

export function drawnStateOf(planting: Planting): DrawnState {
  const status = planting.status;
  switch (status) {
    case 'planned':
      return PLANNED;
    case 'harvested':
    case 'failed':
    case 'removed':
      return 'spent';
    case 'active':
    case 'overwintering':
    case 'dormant':
      return STAGE_BY_KEY[planting.current_stage_key];
    default:
      return assertNever(status, 'drawnStateOf');
  }
}

export function isInTheGround(state: DrawnState): state is GrowthStage {
  return state !== PLANNED;
}
