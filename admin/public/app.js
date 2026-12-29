const NAV = [
  ['overview', 'Overview', 'metrics.read'],
  ['usage', 'Usage', 'metrics.read'],
  ['cost', 'Cost and tokens', 'metrics.read'],
  ['failures', 'Failures', 'metrics.read'],
  ['latency', 'Latency', 'metrics.read'],
  ['flags', 'Flags', 'metrics.read'],
  ['users', 'Users', 'users.read'],
  ['offerings', 'Offerings', 'users.read'],
  ['payments', 'Payments', 'users.read'],
  ['roles', 'Staff roles', 'roles.write'],
  ['audit', 'Audit trail', 'audit.read'],
];

const PRODUCT_KEY = 'trellis_admin_product';

const state = {
  session: null,
  auth: { auth: { connected: true, live: false }, posthog: { connected: false }, autumn: { connected: false } },
  error: '',
  notice: '',
  view: 'overview',
  userId: null,
  productId: 'trellis',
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

function disconnectedBadge(name, connected) {
  if (connected) return '';
  return `<span class="chip">${name} not connected</span>`;
}

function planText(row) {
  return row.planLabel ?? row.plan;
}

function signInView() {
  return `
    <div class="signin">
      <div class="signin-card">
        <div class="brand">${productMark({ id: 'trellis' })}<h1>Admin dashboard</h1></div>
        <p class="muted">Sign in with Google or Apple. The staff account must already exist. This page does not create accounts.</p>
        <p class="error" id="signin-error">${state.error}</p>
        <div class="oauth-actions">
          <button type="button" id="signin-google">Continue with Google</button>
          <button type="button" class="secondary" id="signin-apple">Continue with Apple</button>
        </div>
      </div>
    </div>
  `;
}

function currentProduct() {
  const products = state.session?.products ?? [];
  return products.find((row) => row.id === state.productId) ?? products[0];
}

function productMark(product) {
  if (product?.id === 'trellis') {
    return `<img class="mark product-mark" src="/mark.svg" alt="" />`;
  }
  return `<span class="mark"></span>`;
}

function productSwitch() {
  const products = state.session.products ?? [];
  if (products.length === 0) return '';
  const options = products
    .map((product) => {
      const label = product.live ? product.name : `${product.name} (not live)`;
      const selected = product.id === currentProduct()?.id ? 'selected' : '';
      return `<option value="${product.id}" ${selected}>${label}</option>`;
    })
    .join('');
  return `<div class="product-switch"><label for="product-switch">Product</label><div class="product-switch-row">${productMark(currentProduct())}<select id="product-switch">${options}</select></div></div>`;
}

function navView() {
  const links = NAV.filter(([, , permission]) => can(permission))
    .map(([id, label]) => {
      const active = state.view === id || (id === 'users' && state.view === 'user') ? 'active' : '';
      return `<a href="#${id}" class="${active}" data-view="${id}">${label}</a>`;
    })
    .join('');
  const staff = state.session.staff;
  return `
    <aside class="nav">
      <div class="brand">${productMark(currentProduct())}<h1>${currentProduct()?.name ?? 'Trellis'}</h1></div>
      <div class="who">${staff.name}<br />${staff.role}</div>
      ${productSwitch()}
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

function sampleProductPage() {
  return `
    ${pageHead('Sample product')}
    <div class="denied">
      <h2>Not live</h2>
      <p>This product is only a switch target. It has no live usage, users, or billing. Trellis payment plans do not appear here.</p>
    </div>
  `;
}

async function overviewPage() {
  const [data, posthog] = await Promise.all([api('/api/overview'), api('/api/posthog/analytics')]);
  const daily = await api('/api/usage');
  const analytics =
    posthog.connected && posthog.series.length > 0
      ? sparkline(posthog.series.map((row) => row.people))
      : `<p class="muted">PostHog not connected</p>`;
  return `
    ${banner(data.notice)}
    ${pageHead('Overview')}
    <div class="cards">
      ${card('Week cost', money(data.weekCostUsd), data.weekCostUsd)}
      ${card('Budget', money(data.budgetUsd), data.budgetUsd)}
      ${card('Sessions', data.weekSessions, data.weekSessions)}
      ${card('Failure rate', pct(data.failureRate), data.failureRate * 100)}
      ${card('Open payments', data.openPayments, data.openPayments)}
    </div>
    <div class="split">
      <div class="panel">
        <h3>Sessions this week</h3>
        ${sparkline(daily.daily.map((row) => row.sessions))}
      </div>
      <div class="panel">
        <h3>Phones that opened the app each day</h3>
        ${analytics}
      </div>
    </div>
    <p class="muted">Latest day: ${data.latestDay?.day || 'none'}.</p>
    ${data.users === undefined ? '' : `<p class="muted">Users: ${data.users}.</p>`}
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
    <div class="panel"><h3>Sessions</h3>${sparkline(data.daily.map((row) => row.sessions))}</div>
    ${table(['Day', 'Sessions', 'Coach actions', 'Users'], daily)}
    <div class="panel"><h3>Coach actions</h3>${bars(data.byAction, 'action', 'calls')}</div>
    ${table(['Coach action', 'Calls', 'Failures'], actions)}
    ${table(['Session', 'User', 'Actions', 'Tokens'], sessions)}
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
    <p class="muted">Budget ${money(data.budgetUsd)}. Cost is an observed estimate, not an invoice.</p>
    <div class="panel"><h3>Daily cost</h3>${sparkline(data.daily.map((row) => row.costUsd))}</div>
    ${table(['Day', 'Input tokens', 'Output tokens', 'Cached tokens', 'Cost'], daily)}
    ${table(['Action', 'Input tokens', 'Output tokens', 'Cost'], actions)}
    ${table(['Model', 'Calls', 'Cost', 'Failures'], models)}
    ${table(['Heavy sessions', 'User', 'Tokens', 'Cost'], sessions)}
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
      ${card('Actions', data.actions, data.actions)}
      ${card('Failures', data.failures, data.failures)}
      ${card('Failure rate', pct(data.failureRate), data.failureRate * 100)}
    </div>
    <div class="panel"><h3>Daily failures</h3>${sparkline(data.daily.map((row) => row.failures))}</div>
    ${table(['Day', 'Actions', 'Failures', 'Timeouts', 'Throttles'], daily)}
    ${table(['When', 'Kind', 'Action', 'User', 'Request'], recent)}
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
    <p class="muted">Times sit beside output tokens, so a longer answer is not treated as a slowdown.</p>
    <div class="panel"><h3>p95 latency</h3>${sparkline(data.daily.map((row) => row.p95Ms))}</div>
    ${table(['Day', 'p50', 'p95', 'Output tokens'], daily)}
    ${table(['Action', 'p50', 'p95', 'Output tokens'], actions)}
  `;
}

async function flagsPage() {
  const data = await api('/api/posthog/flags');
  const rows = data.flags.map((row) => [
    `<a href="${row.url}" target="_blank" rel="noreferrer">${row.key}</a>`,
    row.name,
    row.active ? 'On' : 'Off',
    row.description ?? '—',
  ]);
  return `
    ${pageHead('Flags', `${disconnectedBadge('PostHog', data.connected)}${data.flagsUrl ? `<a class="autumn-link" href="${data.flagsUrl}" target="_blank" rel="noreferrer">Open flags in PostHog</a>` : ''}`)}
    ${rows.length === 0 ? '<p class="muted">No flags to show.</p>' : table(['Key', 'Name', 'State', 'Note'], rows)}
  `;
}

async function usersPage() {
  const query = new URLSearchParams(location.hash.split('?')[1] ?? '').get('q') ?? '';
  const data = await api(`/api/users?q=${encodeURIComponent(query)}`);
  const rows = data.users.map((row) => [
    `<a href="#user/${row.id}">${row.name}</a>`,
    row.email,
    planText(row),
    row.status ?? '—',
    limitText(row.addOns?.plants ?? row.plantsLimit),
    limitText(row.addOns?.spaces ?? row.spacesLimit),
    limitText(row.addOns?.credits ?? row.credits),
  ]);
  return `
    ${banner(data.notice)}
    ${pageHead('Users')}
    <form id="user-search" class="row-actions">
      <input name="q" value="${query}" placeholder="Search name, email, or id" />
      <button type="submit">Search</button>
    </form>
    ${table(['Name', 'Email', 'Plan', 'Status', 'Plants', 'Spaces', 'Credits'], rows)}
  `;
}

function limitText(value) {
  return value === null || value === undefined ? '—' : String(value);
}

function otherLimitRows(other) {
  const entries = Object.entries(other ?? {});
  if (entries.length === 0) return '<p class="muted">No other offering limit is stored on this account.</p>';
  return table(
    ['Offering', 'Limit'],
    entries.map(([key, value]) => [key, limitText(value)]),
  );
}

function userForms() {
  const note = can('users.note')
    ? `<form id="note-form"><label>Support note</label><textarea name="text" required></textarea><button type="submit">Add note</button></form>`
    : '';
  const raise = can('addons.write')
    ? `<form id="addon-form"><label>Raise a limit</label><select name="offering"><option value="plants">Plants</option><option value="spaces">Garden spaces</option><option value="credits">Credits</option><option value="other">Another offering</option></select><input name="otherOffering" placeholder="Other offering name" /><input name="limit" type="number" min="0" step="1" required placeholder="New higher limit" /><button type="submit">Raise limit</button><p class="muted">Raises this account with no payment and no plan upgrade.</p></form>`
    : '';
  if (note === '' && raise === '') return '';
  return `<div class="form-grid">${note}${raise}</div>`;
}

async function userPage() {
  const data = await api(`/api/users/${state.userId}`);
  const person = data.user ?? data.gardener;
  const notes = data.notes.map((row) => [row.at, row.text]);
  const payments = data.payments.map((row) => [row.id, row.kindLabel ?? row.kind, money(row.amountUsd), row.status]);
  const autumnCredits = data.autumn.connected ? (data.autumn.creditsRemaining ?? '—') : '—';
  return `
    ${banner(data.notice)}
    <p><a href="#users">Back to users</a></p>
    ${pageHead(person.name, `${disconnectedBadge('Autumn', data.autumn.connected)}${autumnLink(data.autumnUrl)}`)}
    <div class="cards">
      ${card('Plan', planText(person))}
      ${card('Status', person.status)}
      ${card('Plants', limitText(data.addOns?.plants ?? person.plantsLimit))}
      ${card('Spaces', limitText(data.addOns?.spaces ?? person.spacesLimit))}
      ${card('Credits', limitText(data.addOns?.credits ?? person.credits))}
      ${card('Autumn credits', autumnCredits)}
      ${card('Country', person.country || '—')}
      ${card('Garden spaces', person.garden?.spaces ?? '—')}
      ${card('Plantings', person.garden?.plantings ?? '—')}
    </div>
    <p class="muted">${person.email} · ${person.id} · last seen ${person.lastSeen || '—'}</p>
    ${userForms()}
    <h3>Account limits</h3>
    ${otherLimitRows(data.addOns?.other ?? person.otherLimits)}
    <h3>Notes</h3>
    ${table(['When', 'Note'], notes)}
    <h3>Payments</h3>
    ${table(['Id', 'Kind', 'Amount', 'Status'], payments)}
  `;
}

async function offeringsPage() {
  if (!can('users.read')) return denied('This role cannot look up offerings.');
  const data = await api('/api/offerings');
  const rows = data.offerings.map((row) => [
    row.plan,
    row.offering_key,
    limitText(row.limit_value),
    can('offerings.write')
      ? `<input data-offering-limit="${row.plan}:${row.offering_key}" type="number" min="0" step="1" value="${row.limit_value ?? ''}" placeholder="Unset" />
         <button type="button" data-save-offering="${row.plan}" data-offering-key="${row.offering_key}">Save</button>`
      : '—',
  ]);
  const addForm = can('offerings.write')
    ? `<form id="offering-form" class="row-actions"><input name="plan" placeholder="Plan" required /><input name="offering" placeholder="Offering" required /><input name="limit" type="number" min="0" step="1" placeholder="Limit or leave empty" /><button type="submit">Add offering</button></form>`
    : '';
  return `
    ${pageHead('Offerings')}
    <p class="muted">An empty limit is unset. Changing an offering does not lower a limit an account already holds. A later upgrade keeps the higher of the new plan and the account.</p>
    ${addForm}
    ${table(['Plan', 'Offering', 'Limit', 'Change'], rows)}
  `;
}

async function paymentsPage() {
  if (!can('users.read')) return denied('This role cannot open user payments.');
  const data = await api('/api/payments');
  const names = Object.fromEntries(data.users.map((row) => [row.id, row.name]));
  const rows = data.payments.map((row) => [
    row.id,
    names[row.gardenerId] ?? row.gardenerId,
    row.kindLabel ?? row.kind,
    money(row.amountUsd),
    `<span class="pill ${row.status === 'paid' ? 'good' : 'bad'}">${row.status}</span>`,
    autumnLink(data.users.find((person) => person.id === row.gardenerId)?.autumnUrl ?? data.autumn.dashboardUrl),
  ]);
  const people = data.users.map((row) => [
    `<a href="#user/${row.id}">${row.name}</a>`,
    planText(row),
    row.status,
    autumnLink(row.autumnUrl),
  ]);
  const periods = data.plans.map((row) => [row.name, row.period]);
  return `
    ${pageHead('Payments', `${disconnectedBadge('Autumn', data.autumn.connected)}${autumnLink(data.autumn.dashboardUrl)}`)}
    <p class="muted">Look up a user and open Autumn for billing. This dashboard is read-only for payments. Trellis Monthly, Trellis Yearly, and Trellis Seasonally belong only to Trellis and are set up on the payment side. Each of those plans includes a set usage amount for its period. Credits are pay-as-you-go only. This dashboard does not create plans.</p>
    <h3>Plans</h3>
    ${table(['Plan', 'Period'], periods)}
    <h3>Users</h3>
    ${table(['User', 'Plan', 'Status', 'Billing'], people)}
    <h3>Payment rows</h3>
    ${rows.length === 0 ? '<p class="muted">No payment rows on this dashboard. Open Autumn to look up a charge or refund.</p>' : table(['Id', 'User', 'Kind', 'Amount', 'Status', 'Autumn'], rows)}
  `;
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
    ${pageHead('Staff roles')}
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
    ${pageHead('Audit trail')}
    <p class="muted">Who changed what. Rows are append-only on this dashboard.</p>
    ${table(['When', 'Who', 'Action', 'Target', 'Before', 'After', 'Reason'], rows)}
  `;
}

async function pageHtml() {
  if (currentProduct() && currentProduct().live === false) return sampleProductPage();
  if (state.view === 'overview') return overviewPage();
  if (state.view === 'usage') return usagePage();
  if (state.view === 'cost') return costPage();
  if (state.view === 'failures') return failuresPage();
  if (state.view === 'latency') return latencyPage();
  if (state.view === 'flags') return flagsPage();
  if (state.view === 'users') return can('users.read') ? usersPage() : denied('This role cannot look up users.');
  if (state.view === 'user') return can('users.read') ? userPage() : denied('This role cannot look up users.');
  if (state.view === 'offerings') return offeringsPage();
  if (state.view === 'payments') return paymentsPage();
  if (state.view === 'roles') return rolesPage();
  if (state.view === 'audit') return auditPage();
  return overviewPage();
}

function readRoute() {
  const hash = location.hash.replace(/^#/u, '') || 'overview';
  const [path] = hash.split('?');
  if (path.startsWith('user/')) {
    state.view = 'user';
    state.userId = path.slice('user/'.length);
    return;
  }
  if (path.startsWith('gardener/')) {
    location.hash = `#user/${path.slice('gardener/'.length)}`;
    return;
  }
  state.view = path;
  state.userId = null;
}

function restoreProduct() {
  const products = state.session?.products ?? [];
  const stored = localStorage.getItem(PRODUCT_KEY);
  const allowed = products.some((row) => row.id === stored);
  state.productId = allowed ? stored : (products[0]?.id ?? 'trellis');
}

async function render() {
  if (state.session === null) {
    app.innerHTML = signInView();
    bindSignIn();
    await finishStaffRedirect();
    return;
  }
  restoreProduct();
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
  document.querySelector('#signin-google')?.addEventListener('click', () => startOauth('google'));
  document.querySelector('#signin-apple')?.addEventListener('click', () => startOauth('apple'));
}

async function startOauth(provider) {
  try {
    if (state.auth.auth.live) {
      await startStaffOauth(provider);
      return;
    }
    state.session = await api('/api/oauth', {
      method: 'POST',
      body: JSON.stringify({ provider }),
    });
    state.error = '';
    location.hash = '#overview';
    await render();
  } catch (error) {
    state.error = error.message;
    await render();
  }
}

async function startStaffOauth(provider) {
  const verifier = randomVerifier();
  sessionStorage.setItem('trellis_staff_verifier', verifier);
  const challenge = await pkceChallenge(verifier);
  const redirect = `${location.origin}/sso-callback`;
  const url = new URL(`${state.auth.auth.supabaseUrl.replace(/\/$/u, '')}/auth/v1/authorize`);
  url.searchParams.set('provider', provider);
  url.searchParams.set('redirect_to', redirect);
  url.searchParams.set('code_challenge', challenge);
  url.searchParams.set('code_challenge_method', 'S256');
  location.assign(url.toString());
}

async function finishStaffRedirect() {
  if (!state.auth.auth.live || location.pathname !== '/sso-callback') return;
  try {
    const code = new URLSearchParams(location.search).get('code');
    const verifier = sessionStorage.getItem('trellis_staff_verifier');
    if (!code || !verifier) throw new Error('That sign-in could not be completed.');
    const token = await exchangeStaffCode(code, verifier);
    sessionStorage.removeItem('trellis_staff_verifier');
    await finishStaffSession(token);
  } catch (error) {
    state.error = error.message ?? 'That staff account does not exist.';
    const node = document.querySelector('#signin-error');
    if (node) node.textContent = state.error;
  }
}

async function exchangeStaffCode(code, verifier) {
  const response = await fetch(
    `${state.auth.auth.supabaseUrl.replace(/\/$/u, '')}/auth/v1/token?grant_type=pkce`,
    {
      method: 'POST',
      headers: {
        apikey: state.auth.auth.publishableKey,
        authorization: `Bearer ${state.auth.auth.publishableKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ auth_code: code, code_verifier: verifier }),
    },
  );
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.access_token) {
    throw new Error('That sign-in could not be completed.');
  }
  return payload.access_token;
}

async function finishStaffSession(token) {
  state.session = await api('/api/staff/session', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}` },
    body: '{}',
  });
  history.replaceState({}, '', '/');
  location.hash = '#overview';
  await render();
}

function randomVerifier() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
}

async function pkceChallenge(verifier) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

function base64Url(bytes) {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function bindShell() {
  document.querySelector('#signout')?.addEventListener('click', async () => {
    await api('/api/signout', { method: 'POST', body: '{}' });
    state.session = null;
    state.notice = '';
    await render();
  });
  document.querySelector('#product-switch')?.addEventListener('change', async (event) => {
    state.productId = event.target.value;
    localStorage.setItem(PRODUCT_KEY, state.productId);
    await render();
  });
  document.querySelector('#user-search')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const query = new FormData(event.target).get('q');
    location.hash = `#users?q=${encodeURIComponent(String(query))}`;
  });
  document.querySelector('#note-form')?.addEventListener('submit', onNote);
  document.querySelector('#addon-form')?.addEventListener('submit', onRaiseLimit);
  document.querySelector('#offering-form')?.addEventListener('submit', onAddOffering);
  document.querySelectorAll('[data-save-offering]').forEach((button) => {
    button.addEventListener('click', () => onSaveOffering(button));
  });
  document.querySelectorAll('[data-save-role]').forEach((button) => {
    button.addEventListener('click', () => onRole(button));
  });
}

async function onRaiseLimit(event) {
  event.preventDefault();
  const form = new FormData(event.target);
  const chosen = String(form.get('offering') ?? '');
  const offering = chosen === 'other' ? String(form.get('otherOffering') ?? '').trim() : chosen;
  try {
    await api(`/api/users/${state.userId}/addons`, {
      method: 'POST',
      body: JSON.stringify({ offering, limit: Number(form.get('limit')) }),
    });
    state.notice = 'Account limit raised. No payment and no plan upgrade.';
    await render();
  } catch (error) {
    alert(error.message);
  }
}

async function onAddOffering(event) {
  event.preventDefault();
  const form = new FormData(event.target);
  const raw = String(form.get('limit') ?? '').trim();
  try {
    await api('/api/offerings', {
      method: 'POST',
      body: JSON.stringify({
        plan: form.get('plan'),
        offering: form.get('offering'),
        limit: raw === '' ? null : Number(raw),
      }),
    });
    state.notice = 'Offering saved.';
    await render();
  } catch (error) {
    alert(error.message);
  }
}

async function onSaveOffering(button) {
  const plan = button.getAttribute('data-save-offering');
  const offering = button.getAttribute('data-offering-key');
  const input = document.querySelector(`[data-offering-limit="${plan}:${offering}"]`);
  const raw = input.value.trim();
  try {
    await api('/api/offerings', {
      method: 'POST',
      body: JSON.stringify({ plan, offering, limit: raw === '' ? null : Number(raw) }),
    });
    state.notice = 'Offering saved.';
    await render();
  } catch (error) {
    alert(error.message);
  }
}

async function onNote(event) {
  event.preventDefault();
  const text = new FormData(event.target).get('text');
  try {
    await api(`/api/users/${state.userId}/notes`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
    state.notice = 'Support note saved.';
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
    state.auth = await api('/api/auth/config');
  } catch {
    state.auth = { auth: { connected: true, live: false }, posthog: { connected: false }, autumn: { connected: false } };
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
