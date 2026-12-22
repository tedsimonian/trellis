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
  ['users', 'Gardeners', 'users.read'],
  ['payments', 'Payments', 'users.read'],
  ['flags', 'Feature flags', 'metrics.read'],
  ['roles', 'Staff roles', 'roles.write'],
  ['audit', 'Audit trail', 'audit.read'],
];

const state = {
  session: null,
  error: '',
  notice: '',
  view: 'overview',
  gardenerId: null,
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

function card(label, value) {
  return `<div class="card"><div class="label">${label}</div><div class="value">${value}</div></div>`;
}

function table(headers, rows) {
  const head = headers.map((item) => `<th>${item}</th>`).join('');
  const body = rows.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function signInView() {
  const buttons = SAMPLE_ACCOUNTS.map(
    ([role, email]) =>
      `<button type="button" class="secondary" data-fill="${email}">Fill ${role} sample account</button>`,
  ).join('');
  return `
    <div class="signin">
      <form class="signin-card" id="signin-form">
        <h1>Trellis staff</h1>
        <p class="muted">Sign in with a named staff account. Sample accounts are listed below. They are not production credentials.</p>
        <label for="email">Email</label>
        <input id="email" name="email" type="email" autocomplete="username" required />
        <label for="password">Password</label>
        <input id="password" name="password" type="password" autocomplete="current-password" required />
        <p class="error" id="signin-error">${state.error}</p>
        <button type="submit">Sign in</button>
        <div class="sample-accounts">
          <strong>Sample staff accounts</strong>
          <p>Use these only on this local dashboard. Live staff sign-in is not connected yet.</p>
          ${buttons}
        </div>
      </form>
    </div>
  `;
}

function navView() {
  const links = NAV.filter(([, , permission]) => can(permission) || permission === 'users.read' && can('users.read'))
    .filter(([, , permission]) => can(permission))
    .map(([id, label]) => {
      const active = state.view === id || (id === 'users' && state.view === 'gardener') ? 'active' : '';
      return `<a href="#${id}" class="${active}" data-view="${id}">${label}</a>`;
    })
    .join('');
  const staff = state.session.staff;
  return `
    <aside class="nav">
      <h1>Trellis staff</h1>
      <div class="who">${staff.name}<br />${staff.role}</div>
      ${links}
      <button class="signout" type="button" id="signout">Sign out</button>
    </aside>
  `;
}

function denied(message) {
  return `<div class="denied"><h2>Not allowed</h2><p>${message}</p></div>`;
}

async function overviewPage() {
  const data = await api('/api/overview');
  return `
    ${banner(data.notice)}
    <h2>Overview</h2>
    <div class="cards">
      ${card('Sample week cost', money(data.weekCostUsd))}
      ${card('Sample budget', money(data.budgetUsd))}
      ${card('Sample sessions', data.weekSessions)}
      ${card('Sample failure rate', pct(data.failureRate))}
      ${card('Open sample payments', data.openPayments)}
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
    <h2>Usage</h2>
    ${table(['Day', 'Sessions', 'Coach actions', 'Gardeners'], daily)}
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
    <h2>Cost and tokens</h2>
    <p class="muted">Sample budget ${money(data.budgetUsd)}. Cost is an invented sample estimate, not an invoice.</p>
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
    <h2>Failures</h2>
    <div class="cards">
      ${card('Sample actions', data.actions)}
      ${card('Sample failures', data.failures)}
      ${card('Sample failure rate', pct(data.failureRate))}
    </div>
    ${table(['Day', 'Actions', 'Failures', 'Timeouts', 'Throttles'], daily)}
    ${table(['When', 'Kind', 'Action', 'Gardener', 'Request'], recent)}
  `;
}

async function latencyPage() {
  const data = await api('/api/latency');
  const daily = data.daily.map((row) => [
    row.day,
    `${row.p50Ms} ms`,
    `${row.p95Ms} ms`,
    row.outputTokens,
  ]);
  const actions = data.byAction.map((row) => [
    row.action,
    `${row.p50Ms} ms`,
    `${row.p95Ms} ms`,
    row.outputTokens,
  ]);
  return `
    ${banner(data.notice)}
    <h2>Latency</h2>
    <p class="muted">Sample times sit beside sample output tokens, so a longer answer is not treated as a slowdown.</p>
    ${table(['Day', 'p50', 'p95', 'Output tokens'], daily)}
    ${table(['Action', 'p50', 'p95', 'Output tokens'], actions)}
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
    <h2>Gardeners</h2>
    <form id="user-search" class="row-actions">
      <input name="q" value="${query}" placeholder="Search name, email, or id" />
      <button type="submit">Search</button>
    </form>
    ${table(['Name', 'Email', 'Plan', 'Status', 'Credits'], rows)}
  `;
}

function gardenerForms(detail) {
  const note = can('users.note')
    ? `<form id="note-form"><label>Support note</label><textarea name="text" required></textarea><button type="submit">Add note</button></form>`
    : '';
  const credits =
    can('credits.grant') || can('credits.grant.capped')
      ? `<form id="credit-form"><label>Credit change</label><input name="amount" type="number" required /><label>Reason</label><input name="reason" required /><button type="submit">Apply credits</button></form>`
      : '';
  return `<div class="form-grid">${note}${credits}</div>`;
}

async function gardenerPage() {
  const data = await api(`/api/users/${state.gardenerId}`);
  const person = data.gardener;
  const notes = data.notes.map((row) => [row.at, row.text]);
  const ledger = data.ledger.map((row) => [row.at, row.delta, row.balance, row.reason]);
  const payments = data.payments.map((row) => [row.id, row.kind, money(row.amountUsd), row.status]);
  return `
    ${banner(data.notice)}
    <p><a href="#users">Back to gardeners</a></p>
    <h2>${person.name}</h2>
    <div class="cards">
      ${card('Plan', person.plan)}
      ${card('Status', person.status)}
      ${card('Credits', person.credits)}
      ${card('Country', person.country)}
    </div>
    <p class="muted">${person.email} · ${person.id} · last seen ${person.lastSeen}</p>
    ${gardenerForms(data)}
    <h3>Notes</h3>
    ${table(['When', 'Note'], notes)}
    <h3>Credit ledger</h3>
    ${table(['When', 'Delta', 'Balance', 'Reason'], ledger)}
    <h3>Payments</h3>
    ${table(['Id', 'Kind', 'Amount', 'Status'], payments)}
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
    row.status,
    paymentActions(row),
  ]);
  return `
    ${banner(data.notice)}
    <h2>Payments</h2>
    <p class="muted">Fixes change the sample store only. No payment provider is connected.</p>
    ${table(['Id', 'Gardener', 'Kind', 'Amount', 'Status', 'Fix'], rows)}
  `;
}

function paymentActions(row) {
  if (!can('payments.fix')) return 'Read only';
  if (row.status === 'failed') {
    return `<button type="button" data-pay="${row.id}" data-kind="retry">Retry sample charge</button>`;
  }
  if (row.status === 'captured_ungranted') {
    return `<button type="button" data-pay="${row.id}" data-kind="restore-credits">Restore missing credits</button>`;
  }
  return '—';
}

async function flagsPage() {
  const data = await api('/api/flags');
  const rows = data.flags.map((row) => [
    row.name,
    row.description,
    row.enabled ? '<span class="pill good">On</span>' : '<span class="pill">Off</span>',
    flagButton(row),
  ]);
  return `
    ${banner(data.notice)}
    <h2>Feature flags</h2>
    <p class="muted">A flag change stays in the sample store. It does not update the phone app.</p>
    ${table(['Flag', 'What it does', 'State', 'Change'], rows)}
  `;
}

function flagButton(row) {
  if (!can('flags.write')) return 'Read only';
  const next = row.enabled ? 'Turn off' : 'Turn on';
  return `<button type="button" data-flag="${row.id}" data-enabled="${row.enabled ? 'false' : 'true'}">${next}</button>`;
}

async function rolesPage() {
  if (!can('roles.write')) return denied('Only an admin can change staff roles.');
  const data = await api('/api/staff');
  const rows = data.staff.map((row) => [
    row.name,
    row.email,
    row.role,
    `<select data-role-for="${row.id}">${roleOptions(row.role)}</select>
     <button type="button" data-save-role="${row.id}">Save role</button>`,
  ]);
  return `
    ${banner('Sample staff list. Role changes stay on this local dashboard.')}
    <h2>Staff roles</h2>
    <p class="muted">Role changes apply to the sample staff list and are written to the audit trail.</p>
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
    <h2>Audit trail</h2>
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
  if (state.view === 'users') return can('users.read') ? usersPage() : denied('This role cannot look up gardeners.');
  if (state.view === 'gardener') return can('users.read') ? gardenerPage() : denied('This role cannot look up gardeners.');
  if (state.view === 'payments') return paymentsPage();
  if (state.view === 'flags') return flagsPage();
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
}

function bindSignIn() {
  const form = document.querySelector('#signin-form');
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

function bindShell() {
  document.querySelector('#signout')?.addEventListener('click', async () => {
    await api('/api/signout', { method: 'POST', body: '{}' });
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
  document.querySelector('#credit-form')?.addEventListener('submit', onCredit);
  document.querySelectorAll('[data-pay]').forEach((button) => {
    button.addEventListener('click', () => onPay(button));
  });
  document.querySelectorAll('[data-flag]').forEach((button) => {
    button.addEventListener('click', () => onFlag(button));
  });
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

async function onCredit(event) {
  event.preventDefault();
  const data = new FormData(event.target);
  try {
    await api(`/api/users/${state.gardenerId}/credits`, {
      method: 'POST',
      body: JSON.stringify({ amount: Number(data.get('amount')), reason: data.get('reason') }),
    });
    state.notice = 'Credit ledger updated.';
    await render();
  } catch (error) {
    state.notice = '';
    alert(error.message);
  }
}

async function onPay(button) {
  const reason = prompt('Reason for this payment fix');
  if (reason === null) return;
  try {
    await api(`/api/payments/${button.getAttribute('data-pay')}`, {
      method: 'POST',
      body: JSON.stringify({ kind: button.getAttribute('data-kind'), reason }),
    });
    state.notice = 'Sample payment updated.';
    await render();
  } catch (error) {
    alert(error.message);
  }
}

async function onFlag(button) {
  const reason = prompt('Reason for this flag change');
  if (reason === null) return;
  try {
    await api(`/api/flags/${button.getAttribute('data-flag')}`, {
      method: 'POST',
      body: JSON.stringify({
        enabled: button.getAttribute('data-enabled') === 'true',
        reason,
      }),
    });
    state.notice = 'Sample flag updated.';
    await render();
  } catch (error) {
    alert(error.message);
  }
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
