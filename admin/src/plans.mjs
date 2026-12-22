const PLAN_PERIODS = {
  credits: {
    id: 'credits',
    name: 'Credits',
    period:
      'Top-up for AI use. The price waits on measured cost. Credits fill monthly, every 3 months, and yearly.',
  },
  monthly: {
    id: 'monthly',
    name: 'Trellis Monthly',
    period: 'Runs from the signup day for one month. Credits fill monthly.',
  },
  seasonal: {
    id: 'seasonal',
    name: 'Trellis Seasonally',
    period:
      'Regular 3-month plan. Runs from the signup day for 3 months. There is no proration. Credits fill every 3 months.',
  },
  yearly: {
    id: 'yearly',
    name: 'Trellis Yearly',
    period: 'Runs from the signup day for one year. Credits fill yearly.',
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
  return [PLAN_PERIODS.credits, PLAN_PERIODS.monthly, PLAN_PERIODS.seasonal, PLAN_PERIODS.yearly];
}
