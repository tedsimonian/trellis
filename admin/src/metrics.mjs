/**
 * Sums one numeric field across the sample daily rows.
 *
 * @param daily - Sample daily metric rows
 * @param field - Field name to add
 * @returns The total
 */
export function sumField(daily, field) {
  return daily.reduce((total, row) => total + row[field], 0);
}

/**
 * Builds the morning overview from the labeled sample store.
 *
 * @param state - Dashboard state
 * @returns Overview figures marked as sample data
 */
export function overviewFrom(state) {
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

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

/**
 * Builds the usage view from sample daily rows and coach actions.
 *
 * @param state - Dashboard state
 * @returns Usage figures marked as sample data
 */
export function usageFrom(state) {
  return {
    sample: true,
    notice: state.sampleNotice,
    daily: state.daily,
    byAction: state.byAction,
    sessions: state.sessions,
  };
}

/**
 * Builds the cost and token views from the same sample store.
 *
 * @param state - Dashboard state
 * @returns Cost and token figures marked as sample data
 */
export function costFrom(state) {
  return {
    sample: true,
    notice: state.sampleNotice,
    budgetUsd: state.budgetUsd,
    daily: state.daily,
    byAction: state.byAction,
    byModel: state.byModel,
    sessions: [...state.sessions].sort((left, right) => right.costUsd - left.costUsd),
  };
}

/**
 * Builds the failure view, including a denominator of sample coach actions.
 *
 * @param state - Dashboard state
 * @returns Failure figures marked as sample data
 */
export function failuresFrom(state) {
  const actions = sumField(state.daily, 'actions');
  const failures = sumField(state.daily, 'failures');
  return {
    sample: true,
    notice: state.sampleNotice,
    daily: state.daily,
    byAction: state.byAction,
    recent: state.failures,
    actions,
    failures,
    failureRate: actions === 0 ? 0 : failures / actions,
  };
}

/**
 * Builds the latency view, paired with sample token counts.
 *
 * @param state - Dashboard state
 * @returns Latency figures marked as sample data
 */
export function latencyFrom(state) {
  return {
    sample: true,
    notice: state.sampleNotice,
    daily: state.daily,
    byAction: state.byAction,
  };
}
