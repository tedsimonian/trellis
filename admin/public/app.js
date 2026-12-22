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

function signInView() {
  const buttons = SAMPLE_ACCOUNTS.map(
    ([role, email]) =>
      `<button type="button" class="secondary" data-fill="${email}">Fill ${role} sample account</button>`,
  ).join('');
  return `
    <div class="signin">
      <form class="signin-card" id="signin-form">
        <div class="brand"><span class="mark"></span><h1>Trellis staff</h1></div>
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

function posthogChip(status) {
  if (status.connected) return `<span class="chip live">PostHog connected</span>`;
  return `<span class="chip">PostHog not connected</span>`;
}

async function overviewPage() {
  const [data, posthog] = await Promise.all([api('/api/overview'), api('/api/posthog/analytics')]);
  const daily = await api('/api/usage');
  return `
    ${banner(data.notice)}
    ${pageHead('Overview', posthogChip(posthog))}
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
    ${table(['Name', 'Email', 'Plan', 'Status', 'Credits'], rows)}
  `;
}

function gardenerForms() {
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
    ${pageHead(person.name)}
    <div class="cards">
      ${card('Plan', person.plan)}
      ${card('Status', person.status)}
      ${card('Credits', person.credits, person.credits)}
      ${card('Country', person.country)}
    </div>
    <p class="muted">${person.email} · ${person.id} · last seen ${person.lastSeen}</p>
    ${gardenerForms()}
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
    `<span class="pill ${row.status === 'paid' ? 'good' : 'bad'}">${row.status}</span>`,
    paymentActions(row),
  ]);
  return `
    ${banner(data.notice)}
    ${pageHead('Payments')}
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
    ${pageHead('Staff roles')}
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
  state.view = path === 'flags' ? 'overview' : path;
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
