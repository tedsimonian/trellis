import { FREE_PLANT_LIMIT, FREE_PLAN, FREE_SPACE_LIMIT, type AccountLimits } from '@trellis/garden';

import type { GardenSnapshot } from './store.js';

export function limitsFromGarden(
  garden: GardenSnapshot,
): AccountLimits & { readonly plan: string } {
  const addOns = garden.add_ons;
  if (addOns === null) {
    return {
      plan: FREE_PLAN,
      plants: FREE_PLANT_LIMIT,
      spaces: FREE_SPACE_LIMIT,
      credits: null,
      other: {},
    };
  }
  return {
    plan: addOns.plan,
    plants: addOns.plants,
    spaces: addOns.spaces,
    credits: addOns.credits,
    other: addOns.other,
  };
}
