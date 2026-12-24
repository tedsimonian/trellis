/**
 * Filters sample gardeners by name, email, or account id.
 *
 * @param gardeners - Sample gardener rows
 * @param query - Search text
 * @returns Matching gardeners
 */
export function searchGardeners(gardeners, query) {
  const needle = query.trim().toLowerCase();
  if (needle === '') return gardeners;
  return gardeners.filter((row) => gardenerMatches(row, needle));
}

function gardenerMatches(row, needle) {
  return [row.id, row.name, row.email, row.plan, row.status].some((value) =>
    String(value).toLowerCase().includes(needle),
  );
}

/**
 * Collects the support record for one sample gardener.
 *
 * @param state - Dashboard state
 * @param gardenerId - Gardener account id
 * @returns Account detail, or undefined
 */
export function gardenerDetail(state, gardenerId) {
  const gardener = state.gardeners.find((row) => row.id === gardenerId);
  if (gardener === undefined) return undefined;
  return {
    gardener: {
      ...gardener,
      plan: gardener.plan === 'starter' ? 'free' : gardener.plan,
      plantsLimit: gardener.plantsLimit ?? 10,
      spacesLimit: gardener.spacesLimit ?? 1,
      otherLimits: gardener.otherLimits ?? {},
      addOns: {
        plan: gardener.plan === 'starter' ? 'free' : gardener.plan,
        plants: gardener.plantsLimit ?? 10,
        spaces: gardener.spacesLimit ?? 1,
        credits: gardener.credits ?? null,
        other: gardener.otherLimits ?? {},
      },
    },
    notes: state.notes.filter((row) => row.gardenerId === gardenerId),
    ledger: state.ledger.filter((row) => row.gardenerId === gardenerId),
    payments: state.payments.filter((row) => row.gardenerId === gardenerId),
    sessions: state.sessions.filter((row) => row.gardenerId === gardenerId),
    failures: state.failures.filter((row) => row.gardenerId === gardenerId),
  };
}
