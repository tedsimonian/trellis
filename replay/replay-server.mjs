// Replays pages the real local API and engine wrote, for a machine that cannot run local Supabase.
// Serves Supabase sign-in and the product API on port 3020. State lives in memory.
//   GET /set?day=2026-12-30      what day the account thinks it is (default: today in Melbourne)
//   GET /set?write=ben           writes Ben's page for that day
//   GET /state                   what each account holds, with every answer received
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

const PORT = 3020;
const PASSWORD = 'local-garden-1';
const recorded = JSON.parse(readFileSync(new URL('./recorded.json', import.meta.url)));
const melbourneToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Australia/Melbourne' });
let fixedDay = null;
const today = () => fixedDay ?? melbourneToday();
const STATUS_OF = { done: 'completed' };

const accounts = Object.fromEntries(
  Object.entries(recorded).map(([name, held]) => [name, { garden: held.garden, limits: held.limits, pages: [], answers: [] }]),
);

function writePage(name) {
  const page = structuredClone(recorded.ava.page);
  const shift = `${accounts[name].pages.length}${name === 'ava' ? 'a' : 'b'}`;
  page.id = page.id.slice(0, -2) + shift;
  page.local_date = today();
  page.tasks.forEach((task) => Object.assign(task, { status: 'released', id: task.id.slice(0, -2) + shift }));
  accounts[name].pages.push(page);
}
writePage('ava');

const pageToday = (account) => account.pages.find((page) => page.local_date === today()) ?? null;

function answeredDays(account, before) {
  const days = account.pages.map((page) => ({
    id: page.id, local_date: page.local_date, weather_word: page.weather_word, temperature_c: page.temperature_c, notes: [],
    answers: account.answers.filter((answer) => page.tasks.some((task) => task.id === answer.task_id)),
  }));
  return days.filter((day) => day.answers.length > 0 && (!before || day.local_date < before));
}

function answer(account, body) {
  const task = account.pages.flatMap((page) => page.tasks).find((held) => held.id === body.task_id);
  if (!task) return [400, { error: 'no such task' }];
  task.status = STATUS_OF[body.outcome] ?? 'cancelled';
  account.answers.push({ ...body, wording: task.wording, plant_id: task.plant_id, answered_at: new Date().toISOString() });
  return [200, { ok: true }];
}

function signIn(body) {
  const name = String(body.email ?? '').split('@')[0];
  const known = body.refresh_token ?? (body.password === PASSWORD && accounts[name] ? name : null);
  if (!known) return [400, { error: 'invalid_grant' }];
  const user = { id: recorded[known].garden.person.auth_user_id, email: `${known}@trellis.test` };
  return [200, { access_token: `token-${known}`, refresh_token: known, token_type: 'bearer', expires_in: 604800, user }];
}

function reply(method, url, token, body) {
  if (url.pathname.startsWith('/auth/v1/token')) return signIn(body);
  if (url.pathname === '/state') return [200, accounts];
  if (url.pathname === '/set') {
    fixedDay = url.searchParams.get('day') ?? fixedDay;
    if (url.searchParams.has('write')) writePage(url.searchParams.get('write'));
    return [200, { today: today() }];
  }
  const account = accounts[token?.replace('Bearer token-', '')];
  if (!account) return [401, { error: 'sign in' }];
  const route = `${method} ${url.pathname}`;
  if (route === 'GET /garden') return [200, account.garden];
  if (route === 'GET /account/limits') return [200, account.limits];
  if (route === 'GET /journal/today') return [200, { page: pageToday(account) }];
  if (route === 'GET /journal/days') return [200, { days: answeredDays(account, url.searchParams.get('before')) }];
  if (route === 'POST /journal/answers') return answer(account, body);
  return [404, { error: 'not recorded' }];
}

createServer(async (request, response) => {
  let text = '';
  for await (const chunk of request) text += chunk;
  const url = new URL(request.url, 'http://local');
  const [status, body] = reply(request.method, url, request.headers.authorization, text ? JSON.parse(text) : {});
  console.log(new Date().toISOString(), request.method, request.url, status, request.method === 'POST' && !url.pathname.startsWith('/auth') ? text : '');
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(body));
}).listen(PORT, '127.0.0.1');
