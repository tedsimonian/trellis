import { allowancesInForce, type PlanAllowances, type PlanTier } from '@trellis/domain';

const CURRENT_TIER: PlanTier = 'free';

const PLANS_ARE_IN_FORCE = false;

export const CURRENT_ALLOWANCES: PlanAllowances = allowancesInForce(
  CURRENT_TIER,
  PLANS_ARE_IN_FORCE,
);
