import { addNote, setRole } from './actions.mjs';
import { autumnConnection, autumnCustomer, autumnCustomerUrl } from './autumn.mjs';
import { clerkConnection, clerkStaffFrom } from './clerk.mjs';
import { chosenAnalytics, listFlags, posthogConnection } from './posthog.mjs';
import { writeAudit } from './audit.mjs';
import { cookieValue, readJson, sendJson } from './http.mjs';
import { gardenerDetail, searchGardeners } from './lookup.mjs';
import { costFrom, failuresFrom, latencyFrom, overviewFrom, usageFrom } from './metrics.mjs';
import { permissionsFor, roleMay, ROLE_PERMISSIONS } from './permissions.mjs';
import { paidPlanPeriods, planLabel } from './plans.mjs';
import { productsFor } from './products.mjs';
import {
  COOKIE,
  clearCookie,
  clerkIdentityFor,
  closeSession,
  openSession,
  sessionCookie,
  staffIdFor,
} from './session.mjs';
import { publicStaff, saveStore, staffById, staffForOauth } from './store.mjs';

function actorFrom(state, request) {
  const token = cookieValue(request, COOKIE);
  const clerkStaff = clerkIdentityFor(token);
  if (clerkStaff !== undefined) return clerkStaff;
  const staffId = staffIdFor(token);
  if (staffId === undefined) return undefined;
  return staffById(state, staffId);
}

function deny(response, status, error) {
  sendJson(response, status, { error });
}

function requireActor(state, request, response) {
  const actor = actorFrom(state, request);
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
  const token = openSession(person.id, person.passwordHash === undefined ? person : undefined);
  writeAudit(state, {
    actorId: person.id,
    actorName: person.name,
    action: 'signin',
    target: person.id,
    before: null,
    after: person.role,
    reason,
  });
  saveStore(state);
  response.writeHead(200, {
    'content-type': 'application/json; charset=utf-8',
    'set-cookie': sessionCookie(token),
  });
  response.end(JSON.stringify(sessionBody(person)));
}

function handleSignOut(state, request, response) {
  const token = cookieValue(request, COOKIE);
  const actor = actorFrom(state, request);
  closeSession(token);
  if (actor !== undefined) {
    writeAudit(state, {
      actorId: actor.id,
      actorName: actor.name,
      action: 'signout',
      target: actor.id,
      before: actor.role,
      after: null,
      reason: 'Staff signed out',
    });
    saveStore(state);
  }
  response.writeHead(200, {
    'content-type': 'application/json; charset=utf-8',
    'set-cookie': clearCookie(),
  });
  response.end(JSON.stringify({ ok: true }));
}

function handleSession(state, request, response) {
  const actor = requireActor(state, request, response);
  if (actor === undefined) return;
  sendJson(response, 200, sessionBody(actor));
}

function sendSample(state, request, response, permission, builder) {
  const actor = requireActor(state, request, response);
  if (actor === undefined) return;
  if (!requirePermission(actor, permission, response)) return;
  sendJson(response, 200, builder(state));
}

async function mutate(state, request, response, permission, run) {
  const actor = requireActor(state, request, response);
  if (actor === undefined) return;
  if (!requirePermission(actor, permission, response)) return;
  const body = await readJson(request);
  const result = run(actor, body);
  if (result.error) {
    deny(response, result.status, result.error);
    return;
  }
  saveStore(state);
  sendJson(response, 200, result);
}

function listUsers(state, request, response, query) {
  const actor = requireActor(state, request, response);
  if (actor === undefined) return;
  if (!requirePermission(actor, 'users.read', response)) return;
  sendJson(response, 200, {
    sample: true,
    notice: state.sampleNotice,
    users: searchGardeners(state.gardeners, query).map(withPlanLabel),
  });
}

async function userDetail(state, request, response, gardenerId) {
  const actor = requireActor(state, request, response);
  if (actor === undefined) return;
  if (!requirePermission(actor, 'users.read', response)) return;
  const detail = gardenerDetail(state, gardenerId);
  if (detail === undefined) {
    deny(response, 404, 'No user matches that id.');
    return;
  }
  const autumn = await autumnCustomer(gardenerId);
  sendJson(response, 200, {
    sample: true,
    notice: state.sampleNotice,
    autumn: publicAutumnCustomer(autumn),
    autumnUrl: autumnCustomerUrl(gardenerId),
    user: withPlanLabel(detail.gardener),
    ...detail,
    gardener: withPlanLabel(detail.gardener),
    payments: detail.payments.map((row) => ({ ...row, kindLabel: planLabel(row.kind) })),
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

function listStaff(state, request, response) {
  const actor = requireActor(state, request, response);
  if (actor === undefined) return;
  if (!requirePermission(actor, 'roles.write', response)) return;
  sendJson(response, 200, {
    staff: state.staff.map(publicStaff),
    roles: ROLE_PERMISSIONS,
    clerk: { rolesUrl: clerkConnection().rolesUrl },
  });
}

function listAudit(state, request, response) {
  const actor = requireActor(state, request, response);
  if (actor === undefined) return;
  if (!requirePermission(actor, 'audit.read', response)) return;
  sendJson(response, 200, { audit: state.audit });
}

function handleMetrics(state, request, response, path, method) {
  if (method !== 'GET') return false;
  const views = {
    '/api/overview': overviewFrom,
    '/api/usage': usageFrom,
    '/api/cost': costFrom,
    '/api/failures': failuresFrom,
    '/api/latency': latencyFrom,
  };
  const builder = views[path];
  if (builder === undefined) return false;
  sendSample(state, request, response, 'metrics.read', builder);
  return true;
}

async function handleUsers(state, request, response, url, method) {
  const path = url.pathname;
  if (path === '/api/users' && method === 'GET') {
    listUsers(state, request, response, url.searchParams.get('q') ?? '');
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
      addNote({ state, actor, gardenerId: noteMatch[1], text: body.text }),
    );
    return true;
  }
  return false;
}

async function handleOps(state, request, response, path, method) {
  if (path === '/api/payments' && method === 'GET') {
    sendSample(state, request, response, 'users.read', paymentsFrom);
    return true;
  }
  if (await handlePosthog(state, request, response, path, method)) return true;
  if (handleAutumn(state, request, response, path, method)) return true;
  return handleStaff(state, request, response, path, method);
}

function handleAutumn(state, request, response, path, method) {
  if (path !== '/api/autumn/status' || method !== 'GET') return false;
  const actor = requireActor(state, request, response);
  if (actor === undefined) return true;
  if (!requirePermission(actor, 'users.read', response)) return true;
  sendJson(response, 200, { connected: autumnConnection().connected });
  return true;
}

async function handleStaff(state, request, response, path, method) {
  if (path === '/api/staff' && method === 'GET') {
    listStaff(state, request, response);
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
    listAudit(state, request, response);
    return true;
  }
  return false;
}

function paymentsFrom(store) {
  return {
    sample: true,
    notice: store.sampleNotice,
    payments: store.payments.map((row) => ({
      ...row,
      kindLabel: planLabel(row.kind),
    })),
    users: store.gardeners.map((row) => ({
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
  const actor = requireActor(state, request, response);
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
    handleSignOut(state, request, response);
    return true;
  }
  if (path === '/api/session' && method === 'GET') {
    handleSession(state, request, response);
    return true;
  }
  return false;
}

/**
 * Dispatches one API request against the sample store.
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
  if (handleMetrics(state, request, response, path, method)) return true;
  if (await handleUsers(state, request, response, url, method)) return true;
  if (await handleOps(state, request, response, path, method)) return true;
  if (path.startsWith('/api/')) {
    deny(response, 404, 'Unknown dashboard route.');
    return true;
  }
  return false;
}
