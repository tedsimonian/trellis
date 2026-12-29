function readEnv(name) {
  const value = process.env[name];
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : '';
}

/**
 * Reports whether the dashboard can reach the rebuild add-ons store.
 *
 * @returns True when the Supabase address and secret key are set
 */
export function addOnsLive() {
  return readEnv('SUPABASE_URL') !== '' && readEnv('SUPABASE_SECRET_KEY') !== '';
}

async function rebuildReady() {
  if (!addOnsLive()) return false;
  try {
    await supabaseRpc('rebuild_list_offerings', {});
    return true;
  } catch {
    return false;
  }
}

async function supabaseRpc(name, args) {
  const url = readEnv('SUPABASE_URL');
  const key = readEnv('SUPABASE_SECRET_KEY');
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: key,
      authorization: `Bearer ${key}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(args),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(text === '' ? `The add-ons store returned ${String(response.status)}.` : text);
  }
  return text === '' ? null : JSON.parse(text);
}

function sampleAddOns(gardener) {
  return {
    plan: gardener.plan === 'starter' ? 'free' : gardener.plan,
    plants: gardener.plantsLimit ?? 10,
    spaces: gardener.spacesLimit ?? 1,
    credits: gardener.credits ?? null,
    other: gardener.otherLimits ?? {},
  };
}

function withAddOns(gardener) {
  const addOns = sampleAddOns(gardener);
  return {
    ...gardener,
    plan: addOns.plan,
    credits: addOns.credits,
    addOns,
    plantsLimit: addOns.plants,
    spacesLimit: addOns.spaces,
  };
}

function currentLimit(addOns, offeringKey) {
  if (offeringKey === 'plants') return addOns.plants;
  if (offeringKey === 'spaces') return addOns.spaces;
  if (offeringKey === 'credits') return addOns.credits;
  const other = addOns.other?.[offeringKey];
  return other === undefined ? null : other;
}

function raisedValue(current, next) {
  const value = Number(next);
  if (!Number.isFinite(value) || value < 0) {
    return { error: 'A raised limit must be a number that is zero or more.', status: 400 };
  }
  if (current !== null && current !== undefined && value <= Number(current)) {
    return {
      error: 'A raised limit must be higher than the limit the account already holds.',
      status: 400,
    };
  }
  return { value };
}

function writeSampleLimit(gardener, offeringKey, value) {
  if (offeringKey === 'plants') gardener.plantsLimit = value;
  else if (offeringKey === 'spaces') gardener.spacesLimit = value;
  else if (offeringKey === 'credits') gardener.credits = value;
  else {
    gardener.otherLimits = { ...(gardener.otherLimits ?? {}), [offeringKey]: value };
  }
}

/**
 * Lists sample add-ons, and live rebuild add-ons when the store is connected.
 *
 * @param state - Dashboard state
 * @returns Account rows with add-ons
 */
export async function listAccountAddOns(state) {
  const sample = state.gardeners.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    live: false,
    ...withAddOns(row),
  }));
  if (!(await rebuildReady())) return { live: false, accounts: sample };
  let liveRows;
  try {
    liveRows = await supabaseRpc('rebuild_list_add_ons', {});
  } catch {
    return { live: false, accounts: sample };
  }
  const live = (Array.isArray(liveRows) ? liveRows : []).map((row) => ({
    id: row.person_id,
    name: row.auth_user_id ?? row.person_id,
    email: row.auth_user_id ?? row.person_id,
    live: true,
    plan: row.add_ons?.plan ?? 'free',
    credits: row.add_ons?.credits ?? null,
    trellisRole: row.trellis_role ?? null,
    addOns: {
      plan: row.add_ons?.plan ?? 'free',
      plants: row.add_ons?.plants ?? 10,
      spaces: row.add_ons?.spaces ?? 1,
      credits: row.add_ons?.credits ?? null,
      other: row.add_ons?.other ?? {},
    },
  }));
  return { live: true, accounts: [...live, ...sample] };
}

/**
 * Reads add-ons for one sample or live account.
 *
 * @param state - Dashboard state
 * @param accountId - Sample gardener id or rebuild person id
 * @returns Add-ons, or undefined
 */
export async function readAccountAddOns(state, accountId) {
  const gardener = state.gardeners.find((row) => row.id === accountId);
  if (gardener !== undefined) return withAddOns(gardener).addOns;
  if (!(await rebuildReady())) return undefined;
  let row;
  try {
    row = await supabaseRpc('rebuild_read_add_ons', { p_person_id: accountId });
  } catch {
    return undefined;
  }
  if (row === null || row.add_ons === undefined) return undefined;
  return {
    plan: row.add_ons.plan,
    plants: row.add_ons.plants,
    spaces: row.add_ons.spaces,
    credits: row.add_ons.credits,
    other: row.add_ons.other ?? {},
    trellisRole: row.trellis_role ?? null,
  };
}

/**
 * Raises one offering limit on an account with no payment and no plan upgrade.
 *
 * @param request - State, account id, offering key, and the new limit
 * @returns The stored add-ons, or an error
 */
export async function raiseAccountLimit(request) {
  const offeringKey = String(request.offeringKey ?? '').trim();
  if (offeringKey === '') return { error: 'Name the offering to raise.', status: 400 };
  const gardener = request.state.gardeners.find((row) => row.id === request.accountId);
  if (gardener !== undefined) {
    const addOns = sampleAddOns(gardener);
    const raised = raisedValue(currentLimit(addOns, offeringKey), request.limit);
    if (raised.error) return raised;
    writeSampleLimit(gardener, offeringKey, raised.value);
    return { addOns: sampleAddOns(gardener), live: false };
  }
  if (!(await rebuildReady())) return { error: 'No user matches that id.', status: 404 };
  try {
    const addOns = await supabaseRpc('rebuild_raise_add_on', {
      p_person_id: request.accountId,
      p_offering_key: offeringKey,
      p_limit: Number(request.limit),
    });
    return { addOns, live: true };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'The limit could not be raised.',
      status: 400,
    };
  }
}

function sampleOfferings(state) {
  if (Array.isArray(state.offerings) && state.offerings.length > 0) return state.offerings;
  return [
    { offering_key: 'plants', plan: 'free', limit_value: 10 },
    { offering_key: 'spaces', plan: 'free', limit_value: 1 },
    { offering_key: 'credits', plan: 'free', limit_value: null },
  ];
}

/**
 * Lists offering limits the dashboard can change.
 *
 * @param state - Dashboard state
 * @returns Offering rows
 */
export async function listOfferings(state) {
  if (!(await rebuildReady())) return { live: false, offerings: sampleOfferings(state) };
  const offerings = await supabaseRpc('rebuild_list_offerings', {});
  return { live: true, offerings: Array.isArray(offerings) ? offerings : [] };
}

/**
 * Changes one offering limit for a plan. Existing accounts keep the limits they hold.
 *
 * @param request - State, plan, offering key, and limit
 * @returns The stored offering, or an error
 */
export async function setOffering(request) {
  const plan = String(request.plan ?? '').trim();
  const offeringKey = String(request.offeringKey ?? '').trim();
  if (plan === '' || offeringKey === '') {
    return { error: 'Name the plan and the offering.', status: 400 };
  }
  const raw = request.limit;
  const limit = raw === null || raw === '' || raw === undefined ? null : Number(raw);
  if (limit !== null && (!Number.isFinite(limit) || limit < 0)) {
    return { error: 'An offering limit must be empty or a number that is zero or more.', status: 400 };
  }
  if (!(await rebuildReady())) {
    const offerings = sampleOfferings(request.state);
    const existing = offerings.find(
      (row) => row.plan === plan && row.offering_key === offeringKey,
    );
    if (existing === undefined) offerings.push({ offering_key: offeringKey, plan, limit_value: limit });
    else existing.limit_value = limit;
    request.state.offerings = offerings;
    return { offering: { offering_key: offeringKey, plan, limit_value: limit }, live: false };
  }
  try {
    const offering = await supabaseRpc('rebuild_set_offering', {
      p_plan: plan,
      p_offering_key: offeringKey,
      p_limit: limit,
    });
    return { offering, live: true };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'The offering could not be changed.',
      status: 400,
    };
  }
}
