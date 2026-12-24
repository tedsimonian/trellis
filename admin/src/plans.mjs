const PLAN_PERIODS = {
  credits: {
    id: 'credits',
    name: 'Credits',
    period: 'Pay-as-you-go for AI use. The price waits on measured cost.',
  },
  monthly: {
    id: 'monthly',
    name: 'Trellis Monthly',
    period:
      'Runs from the signup day for one month. Includes a set usage amount for that month. When that usage runs out, the user waits until the next month, when usage resets.',
  },
  seasonal: {
    id: 'seasonal',
    name: 'Trellis Seasonally',
    period:
      'Regular 3-month plan. Runs from the signup day for 3 months. There is no proration. Includes a set usage amount for those 3 months. When that usage runs out, the user waits until the next period, when usage resets.',
  },
  yearly: {
    id: 'yearly',
    name: 'Trellis Yearly',
    period:
      'Runs from the signup day for one year. Includes a set usage amount for that year. When that usage runs out, the user waits until the next year, when usage resets.',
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
