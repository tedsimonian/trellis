const PLAN_PERIODS = {
  credits: {
    id: 'credits',
    name: 'Credits',
    period: 'Top-up for AI use. The price waits on measured cost.',
  },
  monthly: {
    id: 'monthly',
    name: 'Trellis Monthly',
    period: 'Runs from the signup day for one month.',
  },
  seasonal: {
    id: 'seasonal',
    name: 'Trellis Seasonally',
    period:
      '3-month plan. There are 4 seasons in a year. The plan renews when the season ends. A signup in the middle of a season is prorated for the time left, then charged again when the next season starts.',
  },
  yearly: {
    id: 'yearly',
    name: 'Trellis Yearly',
    period: 'Runs from the signup day for one year.',
  },
};

/**
 * Returns the billing period copy for one plan name.
 *
 * @param plan - Stored plan name
 * @returns Plan period facts, or undefined when the name is not a paid period
 */
export function planPeriod(plan) {
  return PLAN_PERIODS[plan];
}

/**
 * Labels a stored plan for the Trellis staff dashboard.
 *
 * @param plan - Stored plan name
 * @returns Display label, with Trellis Seasonally shown as a 3-month plan
 */
export function planLabel(plan) {
  if (plan === 'seasonal') return 'Trellis Seasonally · 3-month plan';
  const known = PLAN_PERIODS[plan];
  return known === undefined ? String(plan) : known.name;
}

/**
 * Lists the Trellis payment plans this dashboard describes. No prices are included.
 *
 * @returns Plan period rows for the Trellis payments page
 */
export function paidPlanPeriods() {
  return [PLAN_PERIODS.monthly, PLAN_PERIODS.seasonal, PLAN_PERIODS.yearly];
}
