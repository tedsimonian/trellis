import { addNote, setRole } from './actions.mjs';
import {
  addOnsLive,
  listAccountAddOns,
  listOfferings,
  raiseAccountLimit,
  readAccountAddOns,
  setOffering,
} from './addons.mjs';
import { autumnConnection, autumnCustomer, autumnCustomerUrl } from './autumn.mjs';
import { clerkConnection, clerkStaffFrom, listClerkStaff } from './clerk.mjs';
import { liveUserDetail, listLiveUsers, liveUsersConnected } from './garden.mjs';
import { liveCost, liveFailures, liveLatency, liveMetricsConnected, liveOverview, liveUsage } from './live.mjs';
import { chosenAnalytics, listFlags, posthogConnection } from './posthog.mjs';
import { loadAudit, writeAudit } from './audit.mjs';
import { cookieValue, readJson, sendJson } from './http.mjs';
import { gardenerDetail, searchGardeners } from './lookup.mjs';
import { permissionsFor, roleMay, ROLE_PERMISSIONS } from './permissions.mjs';
import { readNotes } from './persist.mjs';
import { paidPlanPeriods, planLabel } from './plans.mjs';
import { productsFor } from './products.mjs';
import {
  COOKIE,
  actorFromToken,
  clearCookie,
  closeSession,
  openSession,
  sessionCookie,
} from './session.mjs';
import { publicStaff, staffById, staffForOauth } from './store.mjs';

async function actorFrom(state, request) {
  const token = cookieValue(request, COOKIE);
  return actorFromToken(token, (staffId) => staffById(state, staffId));
}

function deny(response, status, error) {
  sendJson(response, status, { error });
}

async function requireActor(state, request, response) {
  const actor = await actorFrom(state, request);
  if (actor === undefined) {
    deny(response, 401, 'Sign in required.');
    return undefined;
  }
  return actor;
}

function requirePermission(actor, permission, response) {
  if (roleMay(actor.role, permission)) return true;
  deny(response, 403, 'This role cannot do that.');
  return false;
}

function sessionBody(actor) {
  const permissions = permissionsFor(actor.role);
  return {
    staff: publicStaff(actor),
    permissions,
    products: productsFor(permissions),
  };
}

function publicAuthConfig() {
  const clerk = clerkConnection();
  const posthog = posthogConnection();
  const autumn = autumnConnection();
  return {
    clerk: {
      connected: true,
      live: clerk.live,
      publishableKey: clerk.publishableKey,
      frontendApi: clerk.frontendApi,
      rolesUrl: clerk.rolesUrl,
    },
    posthog: { connected: posthog.connected },
    autumn: { connected: autumn.connected, dashboardUrl: autumn.dashboardUrl },
  };
}

async function handleOauth(state, request, response) {
  if (clerkConnection().live) {
    deny(response, 409, 'Use Google or Apple to sign in.');
    return;
  }
  const body = await readJson(request);
  const provider = String(body.provider ?? '');
  if (provider !== 'google' && provider !== 'apple') {
    deny(response, 400, 'Sign in with Google or Apple.');
    return;
  }
  const person = staffForOauth(state, provider);
  if (person === undefined) {
    deny(response, 403, 'That staff account does not exist.');
    return;
  }
  await finishSignIn(state, response, person, `${provider} staff signed in`);
}

async function handleClerkSession(state, request, response) {
  const identity = await clerkStaffFrom(request);
  if (identity.error) {
    deny(response, identity.status, identity.error);
    return;
  }
  await finishSignIn(state, response, identity, 'Clerk staff signed in');
}

async function finishSignIn(state, response, person, reason) {
  const token = await openSession(person.id, person.passwordHash === undefined ? person : undefined);
  await writeAudit(state, {
    actorId: person.id,
    actorName: person.name,
    action: 'signin',
    target: person.id,
    before: null,
    after: person.role,
    reason,
  });
  response.writeHead(200, {
    'content-type': 'application/json; charset=utf-8',
    'set-cookie': sessionCookie(token),
  });
  response.end(JSON.stringify(sessionBody(person)));
}

async function handleSignOut(state, request, response) {
  const token = cookieValue(request, COOKIE);
  const actor = await actorFrom(state, request);
  await closeSession(token);
  if (actor !== undefined) {
    await writeAudit(state, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'signout',
      target: actor.id,
      before: actor.role,
      after: null,
      reason: 'Staff signed out',
    });
  }
  response.writeHead(200, {
    'content-type': 'application/json; charset=utf-8',
    'set-cookie': clearCookie(),
  });
  response.end(JSON.stringify({ ok: true }));
}

async function handleSession(state, request, response) {
  const actor = await requireActor(state, request, response);
  if (actor === undefined) return;
  sendJson(response, 200, sessionBody(actor));
}

async function sendMetrics(state, request, response, builder) {
  const actor = await requireActor(state, request, response);
  if (actor === undefined) return;
  if (!requirePermission(actor, 'metrics.read', response)) return;
  sendJson(response, 200, await builder(state));
}

async function mutate(state, request, response, permission, run) {
  const actor = await requireActor(state, request, response);
  if (actor === undefined) return;
  if (!requirePermission(actor, permission, response)) return;
  const body = await readJson(request);
  const result = await run(actor, body);
  if (result.error) {
    deny(response, result.status, result.error);
    return;
  }
  sendJson(response, 200, result);
}

async function listUsers(state, request, response, query) {
  const actor = await requireActor(state, request, response);
  if (actor === undefined) return;
  if (!requirePermission(actor, 'users.read', response)) return;
  const listed = await listAccountAddOns(state);
  if (liveUsersConnected()) {
    const live = await listLiveUsers(query);
    sendJson(response, 200, {
      ...live,
      users: live.users.map((row) => withPlanLabel(withAccountAddOns(row, listed.accounts))),
    });
    return;
  }
  const users = searchGardeners(
    listed.accounts.map((row) => withPlanLabel(row)),
    query,
  );
  sendJson(response, 200, {
    sample: !listed.live,
    notice: listed.live
      ? 'Live rebuild accounts are listed with sample users.'
      : state.sampleNotice,
    users,
  });
}

function withAccountAddOns(user, accounts) {
  const match = accounts.find(
    (row) =>
      row.id === user.id ||
      row.id === user.clerkUserId ||
      row.id === user.garden?.personId,
  );
  if (match === undefined) return user;
  return {
    ...user,
    plan: match.plan ?? user.plan,
    credits: match.credits ?? user.credits,
    plantsLimit: match.plantsLimit,
    spacesLimit: match.spacesLimit,
    addOns: match.addOns,
  };
}

async function userDetail(state, request, response, gardenerId) {
  const actor = await requireActor(state, request, response);
  if (actor === undefined) return;
  if (!requirePermission(actor, 'users.read', response)) return;
  const live = liveUsersConnected() ? await liveUserDetail(gardenerId) : undefined;
  const sample = gardenerDetail(state, gardenerId);
  const personId = live?.gardener?.garden?.personId ?? gardenerId;
  const addOns =
    sample?.gardener.addOns ??
    (await readAccountAddOns(state, personId)) ??
    (await readAccountAddOns(state, gardenerId));
  const detail = live ?? sample;
  if (detail === undefined && addOns === undefined) {
    deny(response, 404, 'No user matches that id.');
    return;
  }
  const gardener =
    detail === undefined
      ? {
          id: gardenerId,
          name: gardenerId,
          email: gardenerId,
          plan: addOns.plan,
          status: 'active',
          credits: addOns.credits,
          country: '—',
          lastSeen: '—',
          addOns,
        }
      : { ...detail.gardener, addOns: addOns ?? detail.gardener.addOns };
  const notes = liveUsersConnected() ? await readNotes(gardenerId) : (detail?.notes ?? []);
  const autumn = await autumnCustomer(gardenerId);
  sendJson(response, 200, {
    sample: detail?.sample ?? (!liveUsersConnected() && !addOnsLive()),
    notice: detail?.notice ?? (detail === undefined ? 'Live rebuild account.' : state.sampleNotice),
    autumn: publicAutumnCustomer(autumn),
    autumnUrl: autumnCustomerUrl(gardenerId),
    user: withPlanLabel(gardener),
    notes: notes.length > 0 ? notes : (detail?.notes ?? []),
    ledger: detail?.ledger ?? [],
    sessions: detail?.sessions ?? [],
    failures: detail?.failures ?? [],
    gardener: withPlanLabel(gardener),
    payments: (detail?.payments ?? []).map((row) => ({ ...row, kindLabel: planLabel(row.kind) })),
    addOns: gardener.addOns ?? addOns,
    garden: detail?.garden ?? gardener.garden,
  });
}

function withPlanLabel(row) {
  return { ...row, planLabel: planLabel(row.plan) };
}

function publicAutumnCustomer(autumn) {
  return {
    connected: autumn.connected,
    creditsRemaining: autumn.creditsRemaining ?? null,
    plans: autumn.plans ?? [],
  };
}

async function listStaff(state, request, response) {
  const actor = await requireActor(state, request, response);
  if (actor === undefined) return;
  if (!requirePermission(actor, 'roles.write', response)) return;
  const staff = clerkConnection().live ? await listClerkStaff() : state.staff.map(publicStaff);
  sendJson(response, 200, {
    staff,
    roles: ROLE_PERMISSIONS,
    clerk: { rolesUrl: clerkConnection().rolesUrl },
  });
}

async function listAudit(state, request, response) {
  const actor = await requireActor(state, request, response);
  if (actor === undefined) return;
  if (!requirePermission(actor, 'audit.read', response)) return;
  sendJson(response, 200, { audit: await loadAudit(state), sample: false });
}

async function handleMetrics(state, request, response, path, method) {
  if (method !== 'GET') return false;
  const views = {
    '/api/overview': liveOverview,
    '/api/usage': liveUsage,
    '/api/cost': liveCost,
    '/api/failures': liveFailures,
    '/api/latency': liveLatency,
  };
  const builder = views[path];
  if (builder === undefined) return false;
  await sendMetrics(state, request, response, builder);
  return true;
}

async function handleUsers(state, request, response, url, method) {
  const path = url.pathname;
  if (path === '/api/users' && method === 'GET') {
    await listUsers(state, request, response, url.searchParams.get('q') ?? '');
    return true;
  }
  const userMatch = path.match(/^\/api\/users\/([^/]+)$/u);
  if (userMatch && method === 'GET') {
    await userDetail(state, request, response, userMatch[1]);
    return true;
  }
  const noteMatch = path.match(/^\/api\/users\/([^/]+)\/notes$/u);
  if (noteMatch && method === 'POST') {
    await mutate(state, request, response, 'users.note', (actor, body) =>
      addNote({
        state,
        actor,
        gardenerId: noteMatch[1],
        text: body.text,
        liveUser: liveUsersConnected(),
      }),
    );
    return true;
  }
  const raiseMatch = path.match(/^\/api\/users\/([^/]+)\/addons$/u);
  if (raiseMatch && method === 'POST') {
    await raiseAddOn(state, request, response, raiseMatch[1]);
    return true;
  }
  return false;
}

async function raiseAddOn(state, request, response, accountId) {
  const actor = await requireActor(state, request, response);
  if (actor === undefined) return;
  if (!requirePermission(actor, 'addons.write', response)) return;
  const body = await readJson(request);
  const live = liveUsersConnected() ? await liveUserDetail(accountId) : undefined;
  const personId = live?.gardener?.garden?.personId ?? accountId;
  const before = await readAccountAddOns(state, personId);
  const result = await raiseAccountLimit({
    state,
    accountId: personId,
    offeringKey: body.offering,
    limit: body.limit,
  });
  if (result.error) {
    deny(response, result.status, result.error);
    return;
  }
  await writeAudit(state, {
    actorId: actor.id,
    actorName: actor.name,
    action: 'addons.raise',
    target: accountId,
    before,
    after: result.addOns,
    reason: `Raised ${String(body.offering)} with no payment and no plan upgrade`,
  });
  sendJson(response, 200, result);
}

async function handleOfferings(state, request, response, path, method) {
  if (path === '/api/offerings' && method === 'GET') {
    const actor = await requireActor(state, request, response);
    if (actor === undefined) return true;
    if (!requirePermission(actor, 'users.read', response)) return true;
    sendJson(response, 200, await listOfferings(state));
    return true;
  }
  if (path === '/api/offerings' && method === 'POST') {
    const actor = await requireActor(state, request, response);
    if (actor === undefined) return true;
    if (!requirePermission(actor, 'offerings.write', response)) return true;
    const body = await readJson(request);
    const result = await setOffering({
      state,
      plan: body.plan,
      offeringKey: body.offering,
      limit: body.limit,
    });
    if (result.error) {
      deny(response, result.status, result.error);
      return true;
    }
    await writeAudit(state, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'offerings.write',
      target: `${String(body.plan)}:${String(body.offering)}`,
      before: null,
      after: result.offering,
      reason: 'Changed an offering limit',
    });
    sendJson(response, 200, result);
    return true;
  }
  return false;
}

async function handleOps(state, request, response, path, method) {
  if (path === '/api/payments' && method === 'GET') {
    await sendPayments(state, request, response);
    return true;
  }
  if (await handlePosthog(state, request, response, path, method)) return true;
  if (await handleAutumn(state, request, response, path, method)) return true;
  return handleStaff(state, request, response, path, method);
}

async function sendPayments(state, request, response) {
  const actor = await requireActor(state, request, response);
  if (actor === undefined) return;
  if (!requirePermission(actor, 'users.read', response)) return;
  sendJson(response, 200, await paymentsFrom(state));
}

async function handleAutumn(state, request, response, path, method) {
  if (path !== '/api/autumn/status' || method !== 'GET') return false;
  const actor = await requireActor(state, request, response);
  if (actor === undefined) return true;
  if (!requirePermission(actor, 'users.read', response)) return true;
  sendJson(response, 200, { connected: autumnConnection().connected });
  return true;
}

async function handleStaff(state, request, response, path, method) {
  if (path === '/api/staff' && method === 'GET') {
    await listStaff(state, request, response);
    return true;
  }
  const roleMatch = path.match(/^\/api\/staff\/([^/]+)\/role$/u);
  if (roleMatch && method === 'POST') {
    await mutate(state, request, response, 'roles.write', (actor, body) =>
      setRole({ state, actor, staffId: roleMatch[1], role: body.role, reason: body.reason }),
    );
    return true;
  }
  if (path === '/api/audit' && method === 'GET') {
    await listAudit(state, request, response);
    return true;
  }
  return false;
}

async function paymentsFrom(store) {
  const live = liveUsersConnected();
  const users = live ? (await listLiveUsers('')).users : store.gardeners;
  return {
    sample: !live,
    notice: live
      ? 'Payments are read-only. Charges and refunds stay on Autumn.'
      : store.sampleNotice,
    payments: live
      ? []
      : store.payments.map((row) => ({
          ...row,
          kindLabel: planLabel(row.kind),
        })),
    users: users.map((row) => ({
      ...withPlanLabel(row),
      autumnUrl: autumnCustomerUrl(row.id),
    })),
    plans: paidPlanPeriods(),
    autumn: { connected: autumnConnection().connected, dashboardUrl: autumnConnection().dashboardUrl },
  };
}

async function handlePosthog(state, request, response, path, method) {
  if (method !== 'GET') return false;
  if (path !== '/api/posthog/status' && path !== '/api/posthog/analytics' && path !== '/api/posthog/flags') {
    return false;
  }
  const actor = await requireActor(state, request, response);
  if (actor === undefined) return true;
  if (!requirePermission(actor, 'metrics.read', response)) return true;
  if (path === '/api/posthog/status') {
    sendJson(response, 200, { connected: posthogConnection().connected });
    return true;
  }
  if (path === '/api/posthog/analytics') {
    sendJson(response, 200, await chosenAnalytics());
    return true;
  }
  sendJson(response, 200, await listFlags(state.flags ?? []));
  return true;
}

async function handleAuth(state, request, response, path, method) {
  if (path === '/api/auth/config' && method === 'GET') {
    sendJson(response, 200, publicAuthConfig());
    return true;
  }
  if (path === '/api/oauth' && method === 'POST') {
    await handleOauth(state, request, response);
    return true;
  }
  if (path === '/api/signin' && method === 'POST') {
    deny(response, 404, 'Unknown dashboard route.');
    return true;
  }
  if (path === '/api/clerk/session' && method === 'POST') {
    await handleClerkSession(state, request, response);
    return true;
  }
  if (path === '/api/signout' && method === 'POST') {
    await handleSignOut(state, request, response);
    return true;
  }
  if (path === '/api/session' && method === 'GET') {
    await handleSession(state, request, response);
    return true;
  }
  return false;
}

/**
 * Dispatches one API request against the dashboard store.
 *
 * @param state - Dashboard state
 * @param request - Node HTTP request
 * @param response - Node HTTP response
 * @param url - Parsed request URL
 * @returns True when the path was an API route
 */
export async function handleApi(state, request, response, url) {
  const path = url.pathname;
  const method = request.method ?? 'GET';
  if (await handleAuth(state, request, response, path, method)) return true;
  if (await handleMetrics(state, request, response, path, method)) return true;
  if (await handleUsers(state, request, response, url, method)) return true;
  if (await handleOfferings(state, request, response, path, method)) return true;
  if (await handleOps(state, request, response, path, method)) return true;
  if (path.startsWith('/api/')) {
    deny(response, 404, 'Unknown dashboard route.');
    return true;
  }
  return false;
}

export { liveMetricsConnected };
