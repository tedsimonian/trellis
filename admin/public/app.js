const SAMPLE_ACCOUNTS = [
  ['viewer', 'viewer@sample.trellis.local', 'sample-viewer'],
  ['support', 'support@sample.trellis.local', 'sample-support'],
  ['billing', 'billing@sample.trellis.local', 'sample-billing'],
  ['operator', 'operator@sample.trellis.local', 'sample-operator'],
  ['admin', 'admin@sample.trellis.local', 'sample-admin'],
];

const NAV = [
  ['overview', 'Overview', 'metrics.read'],
  ['usage', 'Usage', 'metrics.read'],
  ['cost', 'Cost and tokens', 'metrics.read'],
  ['failures', 'Failures', 'metrics.read'],
  ['latency', 'Latency', 'metrics.read'],
  ['flags', 'Flags', 'metrics.read'],
  ['users', 'Gardeners', 'users.read'],
  ['payments', 'Payments', 'users.read'],
  ['roles', 'Staff roles', 'roles.write'],
  ['audit', 'Audit trail', 'audit.read'],
];

const state = {
  session: null,
  auth: { clerk: { connected: false }, posthog: { connected: false }, autumn: { connected: false } },
  error: '',
  notice: '',
  view: 'overview',
  gardenerId: null,
  clerk: null,
};

const app = document.querySelector('#app');

async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'include',
    headers: { 'content-type': 'application/json', ...(options.headers ?? {}) },
    ...options,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error ?? 'Request failed');
    error.status = response.status;
    throw error;
  }
  return body;
}

function money(value) {
  return `$${Number(value).toFixed(2)}`;
}

function pct(value) {
  return `${(Number(value) * 100).toFixed(1)}%`;
}

function can(permission) {
  return state.session?.permissions.includes(permission) ?? false;
}

function banner(notice) {
  return `<div class="banner">${notice}</div>`;
}

function card(label, value, numeric) {
  const count = numeric === undefined ? '' : ` data-count="${numeric}"`;
  return `<div class="card"><div class="label">${label}</div><div class="value"${count}>${value}</div></div>`;
}

function table(headers, rows) {
  const head = headers.map((item) => `<th>${item}</th>`).join('');
  const body = rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function sparkline(values) {
  if (values.length === 0) return '';
  const max = Math.max(...values, 1);
  const points = values
    .map((value, index) => {
      const x = 8 + (index / Math.max(values.length - 1, 1)) * 304;
      const y = 78 - (value / max) * 64;
      return `${x},${y}`;
    })
    .join(' ');
  return `<svg class="spark" viewBox="0 0 320 88" preserveAspectRatio="none"><polyline points="${points}"></polyline></svg>`;
}

function bars(rows, labelKey, valueKey) {
  const max = Math.max(...rows.map((row) => Number(row[valueKey])), 1);
  return rows
    .map((row) => {
      const width = `${Math.round((Number(row[valueKey]) / max) * 100)}%`;
      return `<div class="bar-row"><span>${row[labelKey]}</span><div class="bar-track"><div class="bar-fill" style="--bar:${width}"></div></div><span>${row[valueKey]}</span></div>`;
    })
    .join('');
}

function pageHead(title, extra = '') {
  return `<div class="page-head"><div><h2>${title}</h2></div>${extra}</div>`;
}

function connectionChip(name, connected) {
  if (connected) return `<span class="chip live">${name} connected</span>`;
  return `<span class="chip">${name} not connected</span>`;
}

function connectionRow() {
  return `<div class="chips">${connectionChip('Clerk', state.auth.clerk.connected)}${connectionChip('PostHog', state.auth.posthog.connected)}${connectionChip('Autumn', state.auth.autumn.connected)}</div>`;
}

function signInView() {
  if (state.auth.clerk.connected) return clerkSignInView();
  return sampleSignInView();
}

function clerkSignInView() {
  return `
    <div class="signin">
      <div class="signin-card">
        <div class="brand"><span class="mark"></span><h1>Trellis staff</h1></div>
        <p class="muted">Sign in with Clerk. Staff roles come from the Trellis organization: viewer, support, billing, operator, and admin.</p>
        <p class="error" id="signin-error">${state.error}</p>
        <div id="clerk-signin"></div>
      </div>
    </div>
  `;
}

function sampleSignInView() {
  const buttons = SAMPLE_ACCOUNTS.map(
    ([role, email]) =>
      `<button type="button" class="secondary" data-fill="${email}">Fill ${role} sample account</button>`,
  ).join('');
  return `
    <div class="signin">
      <form class="signin-card" id="signin-form">
        <div class="brand"><span class="mark"></span><h1>Trellis staff</h1></div>
        <p class="muted">Clerk is not connected. The staff server needs CLERK_SECRET_KEY and CLERK_PUBLISHABLE_KEY. Sample accounts below are labeled sample and are not production credentials.</p>
        <label for="email">Email</label>
        <input id="email" name="email" type="email" autocomplete="username" required />
        <label for="password">Password</label>
        <input id="password" name="password" type="password" autocomplete="current-password" required />
        <p class="error" id="signin-error">${state.error}</p>
        <button type="submit">Sign in</button>
        <div class="sample-accounts">
          <strong>Sample staff accounts</strong>
          <p>Use these only on this local dashboard while Clerk is not connected.</p>
          ${buttons}
        </div>
      </form>
    </div>
  `;
}

function navView() {
  const links = NAV.filter(([, , permission]) => can(permission))
    .map(([id, label]) => {
      const active = state.view === id || (id === 'users' && state.view === 'gardener') ? 'active' : '';
      return `<a href="#${id}" class="${active}" data-view="${id}">${label}</a>`;
    })
    .join('');
  const staff = state.session.staff;
  return `
    <aside class="nav">
      <div class="brand"><span class="mark"></span><h1>Trellis</h1></div>
      <div class="who">${staff.name}<br />${staff.role}</div>
      ${links}
      <button class="signout" type="button" id="signout">Sign out</button>
    </aside>
  `;
}

function denied(message) {
  return `<div class="denied"><h2>Not allowed</h2><p>${message}</p></div>`;
}

function autumnLink(url, label = 'Open in Autumn') {
  return `<a class="autumn-link" href="${url}" target="_blank" rel="noreferrer">${label}</a>`;
}

async function overviewPage() {
  const [data, posthog] = await Promise.all([api('/api/overview'), api('/api/posthog/analytics')]);
  const daily = await api('/api/usage');
  return `
    ${banner(data.notice)}
    ${pageHead('Overview', connectionRow())}
    <div class="cards">
      ${card('Sample week cost', money(data.weekCostUsd), data.weekCostUsd)}
      ${card('Sample budget', money(data.budgetUsd), data.budgetUsd)}
      ${card('Sample sessions', data.weekSessions, data.weekSessions)}
      ${card('Sample failure rate', pct(data.failureRate), data.failureRate * 100)}
      ${card('Open sample payments', data.openPayments, data.openPayments)}
    </div>
    <div class="split">
      <div class="panel">
        <h3>Sample sessions this week</h3>
        ${sparkline(daily.daily.map((row) => row.sessions))}
      </div>
      <div class="panel">
        <h3>PostHog product analytics</h3>
        <p class="muted">${posthog.notice}</p>
        ${posthog.series.length === 0 ? '' : sparkline(posthog.series.map((row) => row.people))}
      </div>
    </div>
    <p class="muted">Latest sample day: ${data.latestDay.day}. These figures are not live traffic.</p>
  `;
}

async function usagePage() {
  const data = await api('/api/usage');
  const daily = data.daily.map((row) => [row.day, row.sessions, row.actions, row.gardeners]);
  const actions = data.byAction.map((row) => [row.action, row.calls, row.failures]);
  const sessions = data.sessions.map((row) => [row.id, row.gardenerId, row.actions, row.tokens]);
  return `
    ${banner(data.notice)}
    ${pageHead('Usage')}
    <div class="panel"><h3>Sample sessions</h3>${sparkline(data.daily.map((row) => row.sessions))}</div>
    ${table(['Day', 'Sessions', 'Coach actions', 'Gardeners'], daily)}
    <div class="panel"><h3>Sample coach actions</h3>${bars(data.byAction, 'action', 'calls')}</div>
    ${table(['Coach action', 'Calls', 'Failures'], actions)}
    ${table(['Session', 'Gardener', 'Actions', 'Tokens'], sessions)}
  `;
}

async function costPage() {
  const data = await api('/api/cost');
  const daily = data.daily.map((row) => [
    row.day,
    row.inputTokens,
    row.outputTokens,
    row.cachedTokens,
    money(row.costUsd),
  ]);
  const actions = data.byAction.map((row) => [
    row.action,
    row.inputTokens,
    row.outputTokens,
    money(row.costUsd),
  ]);
  const models = data.byModel.map((row) => [row.model, row.calls, money(row.costUsd), row.failures]);
  const sessions = data.sessions.map((row) => [row.id, row.gardenerId, row.tokens, money(row.costUsd)]);
  return `
    ${banner(data.notice)}
    ${pageHead('Cost and tokens')}
    <p class="muted">Sample budget ${money(data.budgetUsd)}. Cost is an invented sample estimate, not an invoice.</p>
    <div class="panel"><h3>Sample daily cost</h3>${sparkline(data.daily.map((row) => row.costUsd))}</div>
    ${table(['Day', 'Input tokens', 'Output tokens', 'Cached tokens', 'Cost'], daily)}
    ${table(['Action', 'Input tokens', 'Output tokens', 'Cost'], actions)}
    ${table(['Model', 'Calls', 'Cost', 'Failures'], models)}
    ${table(['Heavy sample sessions', 'Gardener', 'Tokens', 'Cost'], sessions)}
  `;
}

async function failuresPage() {
  const data = await api('/api/failures');
  const daily = data.daily.map((row) => [row.day, row.actions, row.failures, row.timeouts, row.throttles]);
  const recent = data.recent.map((row) => [row.at, row.kind, row.action, row.gardenerId, row.requestId]);
  return `
    ${banner(data.notice)}
    ${pageHead('Failures')}
    <div class="cards">
      ${card('Sample actions', data.actions, data.actions)}
      ${card('Sample failures', data.failures, data.failures)}
      ${card('Sample failure rate', pct(data.failureRate), data.failureRate * 100)}
    </div>
    <div class="panel"><h3>Sample daily failures</h3>${sparkline(data.daily.map((row) => row.failures))}</div>
    ${table(['Day', 'Actions', 'Failures', 'Timeouts', 'Throttles'], daily)}
    ${table(['When', 'Kind', 'Action', 'Gardener', 'Request'], recent)}
  `;
}

async function latencyPage() {
  const data = await api('/api/latency');
  const daily = data.daily.map((row) => [row.day, `${row.p50Ms} ms`, `${row.p95Ms} ms`, row.outputTokens]);
  const actions = data.byAction.map((row) => [
    row.action,
    `${row.p50Ms} ms`,
    `${row.p95Ms} ms`,
    row.outputTokens,
  ]);
  return `
    ${banner(data.notice)}
    ${pageHead('Latency')}
    <p class="muted">Sample times sit beside sample output tokens, so a longer answer is not treated as a slowdown.</p>
    <div class="panel"><h3>Sample p95 latency</h3>${sparkline(data.daily.map((row) => row.p95Ms))}</div>
    ${table(['Day', 'p50', 'p95', 'Output tokens'], daily)}
    ${table(['Action', 'p50', 'p95', 'Output tokens'], actions)}
  `;
}

async function flagsPage() {
  const data = await api('/api/posthog/flags');
  const rows = data.flags.map((row) => [
    row.key,
    row.name,
    row.active ? 'On' : 'Off',
    row.description ?? '—',
  ]);
  const label = data.sample
    ? 'Sample flags. PostHog is not connected. These rows are labeled sample and are not live flags.'
    : data.notice;
  return `
    ${banner(label)}
    ${pageHead('Flags', connectionChip('PostHog', data.connected))}
    <p class="muted">${data.notice} Change flags in PostHog. This dashboard only reads them.</p>
    ${rows.length === 0 ? '<p class="muted">No flags to show.</p>' : table(['Key', 'Name', 'State', 'Note'], rows)}
  `;
}

async function usersPage() {
  const query = new URLSearchParams(location.hash.split('?')[1] ?? '').get('q') ?? '';
  const data = await api(`/api/users?q=${encodeURIComponent(query)}`);
  const rows = data.gardeners.map((row) => [
    `<a href="#gardener/${row.id}">${row.name}</a>`,
    row.email,
    row.plan,
    row.status,
    row.credits,
  ]);
  return `
    ${banner(data.notice)}
    ${pageHead('Gardeners')}
    <form id="user-search" class="row-actions">
      <input name="q" value="${query}" placeholder="Search name, email, or id" />
      <button type="submit">Search</button>
    </form>
    ${table(['Name', 'Email', 'Plan', 'Status', 'Sample credits'], rows)}
  `;
}

function gardenerForms() {
  if (!can('users.note')) return '';
  return `<div class="form-grid"><form id="note-form"><label>Support note</label><textarea name="text" required></textarea><button type="submit">Add note</button></form></div>`;
}

async function gardenerPage() {
  const data = await api(`/api/users/${state.gardenerId}`);
  const person = data.gardener;
  const notes = data.notes.map((row) => [row.at, row.text]);
  const payments = data.payments.map((row) => [row.id, row.kind, money(row.amountUsd), row.status]);
  const autumnCredits =
    data.autumn.creditsRemaining === undefined || data.autumn.creditsRemaining === null
      ? 'Autumn not connected'
      : data.autumn.creditsRemaining;
  return `
    ${banner(data.notice)}
    <p><a href="#users">Back to gardeners</a></p>
    ${pageHead(person.name, autumnLink(data.autumnUrl))}
    <div class="cards">
      ${card('Plan', person.plan)}
      ${card('Status', person.status)}
      ${card('Sample credits', person.credits, person.credits)}
      ${card('Autumn credits', autumnCredits)}
      ${card('Country', person.country)}
    </div>
    <p class="muted">${person.email} · ${person.id} · last seen ${person.lastSeen}</p>
    <p class="muted">${data.autumn.notice} Credits, monthly, seasonal, and yearly billing live in Autumn. This dashboard does not retry charges, restore credits, or fix payments.</p>
    ${gardenerForms()}
    <h3>Notes</h3>
    ${table(['When', 'Note'], notes)}
    <h3>Sample payments</h3>
    ${table(['Id', 'Kind', 'Sample amount', 'Status'], payments)}
  `;
}

async function paymentsPage() {
  if (!can('users.read')) return denied('This role cannot open gardener payments.');
  const data = await api('/api/payments');
  const names = Object.fromEntries(data.gardeners.map((row) => [row.id, row.name]));
  const rows = data.payments.map((row) => [
    row.id,
    names[row.gardenerId] ?? row.gardenerId,
    row.kind,
    money(row.amountUsd),
    `<span class="pill ${row.status === 'paid' ? 'good' : 'bad'}">${row.status}</span>`,
    autumnLink(data.gardeners.find((person) => person.id === row.gardenerId)?.autumnUrl ?? data.autumn.dashboardUrl),
  ]);
  const people = data.gardeners.map((row) => [
    `<a href="#gardener/${row.id}">${row.name}</a>`,
    row.plan,
    row.status,
    autumnLink(row.autumnUrl),
  ]);
  return `
    ${banner(data.notice)}
    ${pageHead('Payments', connectionChip('Autumn', data.autumn.connected))}
    <p class="muted">Look up a gardener and open Autumn for billing. This dashboard does not retry charges, restore credits, or fix payments. Sample amounts are labeled sample, not live prices.</p>
    ${data.autumn.connected ? '' : `<p class="muted">Autumn is not connected. The staff server needs AUTUMN_SECRET_KEY.</p>`}
    <h3>Gardeners</h3>
    ${table(['Gardener', 'Plan', 'Status', 'Billing'], people)}
    <h3>Sample payment rows</h3>
    ${table(['Id', 'Gardener', 'Kind', 'Sample amount', 'Status', 'Autumn'], rows)}
  `;
}

async function rolesPage() {
  if (!can('roles.write')) return denied('Only an admin can change staff roles.');
  const data = await api('/api/staff');
  const rows = data.staff.map((row) => [
    row.name,
    row.email,
    row.role,
    data.clerk.connected
      ? 'Change this role in Clerk'
      : `<select data-role-for="${row.id}">${roleOptions(row.role)}</select>
     <button type="button" data-save-role="${row.id}">Save role</button>`,
  ]);
  const clerkNote = data.clerk.connected
    ? 'Clerk is connected. Live staff roles are viewer, support, billing, operator, and admin on the Trellis organization.'
    : 'Clerk is not connected. Role changes below stay on the sample staff list.';
  return `
    ${banner('Sample staff list. Role changes stay on this local dashboard while Clerk is not connected.')}
    ${pageHead('Staff roles', connectionChip('Clerk', data.clerk.connected))}
    <p class="muted">${clerkNote}</p>
    ${table(['Name', 'Email', 'Role', 'Change'], rows)}
  `;
}

function roleOptions(current) {
  return ['viewer', 'support', 'billing', 'operator', 'admin']
    .map((role) => `<option value="${role}" ${role === current ? 'selected' : ''}>${role}</option>`)
    .join('');
}

async function auditPage() {
  if (!can('audit.read')) return denied('This role cannot read the audit trail.');
  const data = await api('/api/audit');
  const rows = data.audit.map((row) => [
    row.at,
    row.actorName,
    row.action,
    row.target,
    String(row.before),
    String(row.after),
    row.reason,
  ]);
  return `
    ${banner('Sample audit trail. Rows record staff actions on this local dashboard.')}
    ${pageHead('Audit trail')}
    <p class="muted">Who changed what. Rows are append-only on this dashboard.</p>
    ${table(['When', 'Who', 'Action', 'Target', 'Before', 'After', 'Reason'], rows)}
  `;
}

async function pageHtml() {
  if (state.view === 'overview') return overviewPage();
  if (state.view === 'usage') return usagePage();
  if (state.view === 'cost') return costPage();
  if (state.view === 'failures') return failuresPage();
  if (state.view === 'latency') return latencyPage();
  if (state.view === 'flags') return flagsPage();
  if (state.view === 'users') return can('users.read') ? usersPage() : denied('This role cannot look up gardeners.');
  if (state.view === 'gardener') return can('users.read') ? gardenerPage() : denied('This role cannot look up gardeners.');
  if (state.view === 'payments') return paymentsPage();
  if (state.view === 'roles') return rolesPage();
  if (state.view === 'audit') return auditPage();
  return overviewPage();
}

function readRoute() {
  const hash = location.hash.replace(/^#/u, '') || 'overview';
  const [path] = hash.split('?');
  if (path.startsWith('gardener/')) {
    state.view = 'gardener';
    state.gardenerId = path.slice('gardener/'.length);
    return;
  }
  state.view = path;
  state.gardenerId = null;
}

async function render() {
  if (state.session === null) {
    app.innerHTML = signInView();
    bindSignIn();
    await mountClerkSignIn();
    return;
  }
  readRoute();
  let body = '';
  try {
    body = await pageHtml();
    state.error = '';
  } catch (error) {
    body = `<p class="error">${error.message}</p>`;
  }
  app.innerHTML = `<div class="shell">${navView()}<main class="main">${state.notice ? `<p class="ok">${state.notice}</p>` : ''}${body}</main></div>`;
  bindShell();
  animateCounts();
}

function animateCounts() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('[data-count]').forEach((node) => {
    const target = Number(node.getAttribute('data-count'));
    const started = performance.now();
    const moneyLike = node.textContent.startsWith('$');
    const pctLike = node.textContent.endsWith('%');
    const tick = (now) => {
      const progress = Math.min((now - started) / 700, 1);
      const value = target * (1 - (1 - progress) ** 3);
      if (moneyLike) node.textContent = money(value);
      else if (pctLike) node.textContent = `${value.toFixed(1)}%`;
      else node.textContent = String(Math.round(value));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function bindSignIn() {
  const form = document.querySelector('#signin-form');
  if (form === null) return;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    try {
      state.session = await api('/api/signin', {
        method: 'POST',
        body: JSON.stringify({ email: data.get('email'), password: data.get('password') }),
      });
      state.error = '';
      location.hash = '#overview';
      await render();
    } catch (error) {
      state.error = error.message;
      await render();
    }
  });
  document.querySelectorAll('[data-fill]').forEach((button) => {
    button.addEventListener('click', () => {
      const email = button.getAttribute('data-fill');
      const account = SAMPLE_ACCOUNTS.find((row) => row[1] === email);
      document.querySelector('#email').value = account[1];
      document.querySelector('#password').value = account[2];
    });
  });
}

async function mountClerkSignIn() {
  if (!state.auth.clerk.connected || state.session !== null) return;
  try {
    const clerk = await loadClerk();
    if (clerk.isSignedIn) {
      await finishClerkSession(clerk);
      return;
    }
    clerk.mountSignIn(document.querySelector('#clerk-signin'));
    clerk.addListener(async ({ session }) => {
      if (session) await finishClerkSession(clerk);
    });
  } catch (error) {
    state.error = error.message;
    const node = document.querySelector('#signin-error');
    if (node) node.textContent = state.error;
  }
}

async function finishClerkSession(clerk) {
  const token = await clerk.session.getToken();
  state.session = await api('/api/clerk/session', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
    body: '{}',
  });
  location.hash = '#overview';
  await render();
}

async function loadClerk() {
  if (state.clerk) return state.clerk;
  const key = state.auth.clerk.publishableKey;
  const domain = state.auth.clerk.frontendApi;
  if (!key || !domain) throw new Error('Clerk publishable key is missing.');
  await loadScript(`https://${domain}/npm/@clerk/ui@1/dist/ui.browser.js`);
  await loadScript(`https://${domain}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`, key);
  const clerk = window.Clerk;
  await clerk.load({ ui: { ClerkUI: window.__internal_ClerkUICtor } });
  state.clerk = clerk;
  return clerk;
}

function loadScript(src, publishableKey) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.crossOrigin = 'anonymous';
    if (publishableKey) script.setAttribute('data-clerk-publishable-key', publishableKey);
    script.onload = resolve;
    script.onerror = () => reject(new Error('Clerk scripts could not load.'));
    document.head.appendChild(script);
  });
}

function bindShell() {
  document.querySelector('#signout')?.addEventListener('click', async () => {
    await api('/api/signout', { method: 'POST', body: '{}' });
    if (state.clerk?.isSignedIn) await state.clerk.signOut();
    state.session = null;
    state.notice = '';
    await render();
  });
  document.querySelector('#user-search')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const query = new FormData(event.target).get('q');
    location.hash = `#users?q=${encodeURIComponent(String(query))}`;
  });
  document.querySelector('#note-form')?.addEventListener('submit', onNote);
  document.querySelectorAll('[data-save-role]').forEach((button) => {
    button.addEventListener('click', () => onRole(button));
  });
}

async function onNote(event) {
  event.preventDefault();
  const text = new FormData(event.target).get('text');
  await api(`/api/users/${state.gardenerId}/notes`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
  state.notice = 'Support note saved.';
  await render();
}

async function onRole(button) {
  const staffId = button.getAttribute('data-save-role');
  const role = document.querySelector(`[data-role-for="${staffId}"]`).value;
  const reason = prompt('Reason for this role change');
  if (reason === null) return;
  try {
    await api(`/api/staff/${staffId}/role`, {
      method: 'POST',
      body: JSON.stringify({ role, reason }),
    });
    state.notice = 'Staff role updated.';
    await render();
  } catch (error) {
    alert(error.message);
  }
}

async function boot() {
  try {
    state.auth = await api('/api/auth/config');
  } catch {
    state.auth = { clerk: { connected: false }, posthog: { connected: false }, autumn: { connected: false } };
  }
  try {
    state.session = await api('/api/session');
  } catch {
    state.session = null;
  }
  await render();
}

window.addEventListener('hashchange', () => {
  void render();
});

void boot();
