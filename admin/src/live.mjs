import { gardenClerkSecret } from './clerk-http.mjs';
import { listLiveUsers, liveUsersConnected } from './garden.mjs';
import { gardenStoreConnected, readGardenRows, rebuildGardenReady, rebuildRpc } from './persist.mjs';
import { chosenAnalytics, posthogConnection } from './posthog.mjs';

const SAMPLE_NOTICE = 'Sample data. Live usage data not connected.';

/**
 * Says whether any live metrics source is connected.
 *
 * @returns True when garden data, PostHog, or garden Clerk can be read
 */
export function liveMetricsConnected() {
  return gardenStoreConnected() || posthogConnection().connected || gardenClerkSecret() !== '';
}

/**
 * Builds overview figures from live sources, or from the sample store.
 *
 * @param state - Sample dashboard state
 * @returns Overview payload
 */
export async function liveOverview(state) {
  if (!liveMetricsConnected()) return sampleOverview(state);
  const runs = await loadUsage();
  const users = await liveUserCount();
  const analytics = await chosenAnalytics();
  const week = recentRuns(runs, 7);
  const cost = sum(week, 'cost_usd');
  const failures = week.filter((row) => row.degraded_reason).length;
  return {
    sample: false,
    notice: liveNotice(),
    budgetUsd: state.budgetUsd,
    weekCostUsd: roundMoney(cost),
    latestDay: latestDay(runs),
    weekSessions: week.length,
    weekActions: week.length,
    weekTokens: sum(week, 'input_tokens') + sum(week, 'output_tokens'),
    weekFailures: failures,
    failureRate: week.length === 0 ? 0 : failures / week.length,
    openPayments: 0,
    users,
    posthogPeople: analytics.series ?? [],
  };
}

/**
 * Builds usage figures from live coach runs and garden counts.
 *
 * @param state - Sample dashboard state
 * @returns Usage payload
 */
export async function liveUsage(state) {
  if (!liveMetricsConnected()) {
    return { sample: true, notice: SAMPLE_NOTICE, daily: state.daily, byAction: state.byAction, sessions: state.sessions };
  }
  const runs = await loadUsage();
  return {
    sample: false,
    notice: liveNotice(),
    daily: dailyFromRuns(runs),
    byAction: byActionFromRuns(runs),
    sessions: runs.slice(0, 40).map(sessionFromRun),
  };
}

/**
 * Builds cost and token figures from live coach runs.
 *
 * @param state - Sample dashboard state
 * @returns Cost payload
 */
export async function liveCost(state) {
  if (!gardenStoreConnected()) {
    if (!liveMetricsConnected()) {
      return {
        sample: true,
        notice: SAMPLE_NOTICE,
        budgetUsd: state.budgetUsd,
        daily: state.daily,
        byAction: state.byAction,
        byModel: state.byModel,
        sessions: state.sessions,
      };
    }
    return {
      sample: false,
      notice: 'Cost and tokens have no live source connected.',
      budgetUsd: state.budgetUsd,
      daily: [],
      byAction: [],
      byModel: [],
      sessions: [],
    };
  }
  const runs = await loadRuns();
  return {
    sample: false,
    notice: 'Live coach cost and tokens from garden agent runs.',
    budgetUsd: state.budgetUsd,
    daily: dailyFromRuns(runs),
    byAction: byActionFromRuns(runs),
    byModel: byModelFromRuns(runs),
    sessions: [...runs].sort((left, right) => Number(right.cost_usd ?? 0) - Number(left.cost_usd ?? 0)).slice(0, 20).map(sessionFromRun),
  };
}

/**
 * Builds failure figures from live coach runs.
 *
 * @param state - Sample dashboard state
 * @returns Failures payload
 */
export async function liveFailures(state) {
  if (!gardenStoreConnected()) {
    return liveMetricsConnected()
      ? {
          sample: false,
          notice: 'Failures have no live source connected.',
          daily: [],
          byAction: [],
          recent: [],
          actions: 0,
          failures: 0,
          failureRate: 0,
        }
      : {
          sample: true,
          notice: SAMPLE_NOTICE,
          daily: state.daily,
          byAction: state.byAction,
          recent: state.failures,
          actions: 0,
          failures: 0,
          failureRate: 0,
        };
  }
  const runs = await loadRuns();
  const failures = runs.filter((row) => row.degraded_reason);
  return {
    sample: false,
    notice: 'Live coach failures from garden agent runs.',
    daily: dailyFromRuns(runs),
    byAction: byActionFromRuns(runs),
    recent: failures.slice(0, 20).map((row) => ({
      at: row.started_at,
      kind: 'degraded',
      action: row.purpose,
      gardenerId: row.profile_id ?? '',
      requestId: row.id,
    })),
    actions: runs.length,
    failures: failures.length,
    failureRate: runs.length === 0 ? 0 : failures.length / runs.length,
  };
}

/**
 * Builds latency figures from live coach run start and finish times.
 *
 * @param state - Sample dashboard state
 * @returns Latency payload
 */
export async function liveLatency(state) {
  if (!gardenStoreConnected()) {
    return liveMetricsConnected()
      ? { sample: false, notice: 'Latency has no live source connected.', daily: [], byAction: [] }
      : { sample: true, notice: SAMPLE_NOTICE, daily: state.daily, byAction: state.byAction };
  }
  const runs = await loadRuns();
  return {
    sample: false,
    notice: 'Live coach latency from garden agent runs.',
    daily: dailyFromRuns(runs),
    byAction: byActionFromRuns(runs),
  };
}

function sampleOverview(state) {
  const latest = state.daily[state.daily.length - 1];
  const weekCost = sumField(state.daily, 'costUsd');
  const weekFailures = sumField(state.daily, 'failures');
  const weekActions = sumField(state.daily, 'actions');
  return {
    sample: true,
    notice: state.sampleNotice,
    budgetUsd: state.budgetUsd,
    weekCostUsd: roundMoney(weekCost),
    latestDay: latest,
    weekSessions: sumField(state.daily, 'sessions'),
    weekActions,
    weekTokens: sumField(state.daily, 'inputTokens') + sumField(state.daily, 'outputTokens'),
    weekFailures,
    failureRate: weekActions === 0 ? 0 : weekFailures / weekActions,
    openPayments: state.payments.filter((row) => row.status !== 'paid' && row.status !== 'resolved')
      .length,
  };
}

function liveNotice() {
  return 'Live usage from connected sources. Figures come from garden records, coach runs, Clerk, or PostHog.';
}

async function loadUsage() {
  if (!gardenStoreConnected()) return [];
  if (await rebuildGardenReady()) return journalRuns(await rebuildRpc('rebuild_list_journal_usage'));
  return loadRuns();
}

function journalRuns(rows) {
  return (Array.isArray(rows) ? rows : []).map((row) => ({
    id: row.id,
    profile_id: row.person_id,
    purpose: row.action_name ?? row.outcome ?? 'journal',
    model_id: null,
    input_tokens: 0,
    output_tokens: 0,
    cache_read_tokens: 0,
    cost_usd: 0,
    degraded_reason: null,
    started_at: row.answered_at,
    finished_at: row.answered_at,
  }));
}

async function loadRuns() {
  if (!gardenStoreConnected()) return [];
  return readGardenRows(
    '/rest/v1/agent_runs?select=id,profile_id,purpose,model_id,input_tokens,cache_read_tokens,output_tokens,cost_usd,degraded_reason,started_at,finished_at&order=started_at.desc&limit=500',
  );
}

async function liveUserCount() {
  if (liveUsersConnected()) return (await listLiveUsers('')).users.length;
  if (!gardenStoreConnected()) return 0;
  const profiles = await readGardenRows('/rest/v1/profiles?select=id');
  return profiles.length;
}

function recentRuns(runs, days) {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return runs.filter((row) => Date.parse(row.started_at) >= cutoff);
}

function latestDay(runs) {
  const day = runs[0]?.started_at ? String(runs[0].started_at).slice(0, 10) : '';
  return { day, sessions: 0, actions: 0, gardeners: 0 };
}

function dailyFromRuns(runs) {
  const days = new Map();
  for (const run of runs) {
    const day = String(run.started_at ?? '').slice(0, 10);
    if (day === '') continue;
    const current = days.get(day) ?? emptyDay(day);
    current.actions += 1;
    current.sessions += 1;
    current.gardeners = current.gardeners;
    current.inputTokens += Number(run.input_tokens ?? 0);
    current.outputTokens += Number(run.output_tokens ?? 0);
    current.cachedTokens += Number(run.cache_read_tokens ?? 0);
    current.costUsd += Number(run.cost_usd ?? 0);
    if (run.degraded_reason) current.failures += 1;
    const latency = latencyMs(run);
    current.latencies.push(latency);
    days.set(day, current);
  }
  return [...days.values()]
    .map((row) => ({
      ...row,
      costUsd: roundMoney(row.costUsd),
      p50Ms: percentile(row.latencies, 0.5),
      p95Ms: percentile(row.latencies, 0.95),
      latencies: undefined,
    }))
    .sort((left, right) => left.day.localeCompare(right.day));
}

function emptyDay(day) {
  return {
    day,
    sessions: 0,
    actions: 0,
    gardeners: 0,
    inputTokens: 0,
    outputTokens: 0,
    cachedTokens: 0,
    costUsd: 0,
    failures: 0,
    timeouts: 0,
    throttles: 0,
    latencies: [],
  };
}

function byActionFromRuns(runs) {
  const actions = new Map();
  for (const run of runs) {
    const action = run.purpose ?? 'unknown';
    const current = actions.get(action) ?? {
      action,
      calls: 0,
      failures: 0,
      inputTokens: 0,
      outputTokens: 0,
      costUsd: 0,
      latencies: [],
    };
    current.calls += 1;
    if (run.degraded_reason) current.failures += 1;
    current.inputTokens += Number(run.input_tokens ?? 0);
    current.outputTokens += Number(run.output_tokens ?? 0);
    current.costUsd += Number(run.cost_usd ?? 0);
    current.latencies.push(latencyMs(run));
    actions.set(action, current);
  }
  return [...actions.values()].map((row) => ({
    action: row.action,
    calls: row.calls,
    failures: row.failures,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    costUsd: roundMoney(row.costUsd),
    p50Ms: percentile(row.latencies, 0.5),
    p95Ms: percentile(row.latencies, 0.95),
  }));
}

function byModelFromRuns(runs) {
  const models = new Map();
  for (const run of runs) {
    const model = run.model_id ?? 'unknown';
    const current = models.get(model) ?? { model, calls: 0, costUsd: 0, failures: 0 };
    current.calls += 1;
    current.costUsd += Number(run.cost_usd ?? 0);
    if (run.degraded_reason) current.failures += 1;
    models.set(model, current);
  }
  return [...models.values()].map((row) => ({ ...row, costUsd: roundMoney(row.costUsd) }));
}

function sessionFromRun(run) {
  return {
    id: run.id,
    gardenerId: run.profile_id ?? '',
    actions: 1,
    tokens: Number(run.input_tokens ?? 0) + Number(run.output_tokens ?? 0),
    costUsd: Number(run.cost_usd ?? 0),
  };
}

function latencyMs(run) {
  const start = Date.parse(run.started_at);
  const end = Date.parse(run.finished_at);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;
  return Math.round(end - start);
}

function percentile(values, fraction) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * fraction) - 1));
  return sorted[index];
}

function sum(rows, field) {
  return rows.reduce((total, row) => total + Number(row[field] ?? 0), 0);
}

function sumField(daily, field) {
  return daily.reduce((total, row) => total + row[field], 0);
}

function roundMoney(value) {
  return Math.round(Number(value) * 1000000) / 1000000;
}
