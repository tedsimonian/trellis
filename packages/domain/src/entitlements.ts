import type { CalendarDay } from './brands.js';

import type { GardenSpace } from './garden.js';

export type PlanTier = 'free' | 'paid';

export type Ceiling = number | null;

export interface GardenCeilings {
  readonly spaces: Ceiling;
  readonly containers: Ceiling;
  readonly plantings: Ceiling;
}

export type AllowanceWindow =
  { readonly kind: 'calendar_month' } | { readonly kind: 'rolling_days'; readonly days: number };

export interface MeteredAllowance {
  readonly count: number;
  readonly window: AllowanceWindow;
}

export interface DiagnosisGrant {
  readonly lifetime: Ceiling;
  readonly healthyVerdicts: Ceiling;
}

export interface PlanAllowances {
  readonly garden: GardenCeilings;
  readonly aiReviewCycles: MeteredAllowance | null;
  readonly photoDiagnoses: MeteredAllowance | null;
  readonly diagnosisGrant: DiagnosisGrant;
}

// The app stores enforce trial eligibility per account, so nothing here has to stop a second trial.
export const TRIAL_DAYS = 14;

export const LIFETIME_FREE_DIAGNOSES = 1;

export const FREE_HEALTHY_VERDICTS = 1;

export const FREE_GARDEN_SPACES = 3;

export const PLAN_ALLOWANCES: Readonly<Record<PlanTier, PlanAllowances>> = {
  free: {
    garden: { spaces: FREE_GARDEN_SPACES, containers: 3, plantings: 10 },
    aiReviewCycles: { count: 4, window: { kind: 'rolling_days', days: 30 } },
    photoDiagnoses: null,
    diagnosisGrant: { lifetime: LIFETIME_FREE_DIAGNOSES, healthyVerdicts: FREE_HEALTHY_VERDICTS },
  },
  paid: {
    garden: { spaces: null, containers: null, plantings: null },
    aiReviewCycles: null,
    photoDiagnoses: { count: 8, window: { kind: 'calendar_month' } },
    diagnosisGrant: { lifetime: LIFETIME_FREE_DIAGNOSES, healthyVerdicts: FREE_HEALTHY_VERDICTS },
  },
};

export const MVP_ALLOWANCES: PlanAllowances = {
  garden: { spaces: null, containers: null, plantings: null },
  aiReviewCycles: null,
  photoDiagnoses: null,
  diagnosisGrant: { lifetime: null, healthyVerdicts: null },
};

export function allowancesInForce(tier: PlanTier, plansAreInForce: boolean): PlanAllowances {
  return plansAreInForce ? PLAN_ALLOWANCES[tier] : MVP_ALLOWANCES;
}

export interface GardenScale {
  readonly spaces: number;
  readonly containers: number;
  readonly plantings: number;
}

export function containerCount(space: GardenSpace): number {
  return space.containers.reduce((total, container) => total + container.quantity, 0);
}

export function gardenScale(spaces: readonly GardenSpace[]): GardenScale {
  let containers = 0;
  let plantings = 0;
  for (const space of spaces) {
    containers += containerCount(space);
    plantings += space.plantings.length;
  }
  return { spaces: spaces.length, containers, plantings };
}

export type GardenCap = keyof GardenCeilings;

export interface CapState {
  readonly held: number;
  readonly ceiling: Ceiling;
  readonly left: number | null;
  readonly reached: boolean;
}

export function capState(scale: GardenScale, allowances: PlanAllowances, cap: GardenCap): CapState {
  const held = scale[cap];
  const ceiling = allowances.garden[cap];
  if (ceiling === null) return { held, ceiling, left: null, reached: false };
  const left = Math.max(0, ceiling - held);
  return { held, ceiling, left, reached: left === 0 };
}

export interface Subscription {
  readonly plan: PlanTier;
  readonly trialStartedOn: string | null;
}

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MILLISECONDS_PER_DAY,
  );
}

export function trialDaysLeft(subscription: Subscription, today: CalendarDay): number {
  const started = subscription.trialStartedOn;
  if (started === null) return 0;
  return Math.max(0, TRIAL_DAYS - daysBetween(started, today));
}

export function tierOn(subscription: Subscription, today: CalendarDay): PlanTier {
  return trialDaysLeft(subscription, today) > 0 ? 'paid' : subscription.plan;
}

export type DiagnosisPayer = 'plan' | 'grant' | 'none';

export interface DiagnosisLedger {
  readonly tier: PlanTier;
  readonly usedInWindow: number;
  readonly grantSpent: number;
}

function fitsUnder(spent: number, ceiling: Ceiling): boolean {
  return ceiling === null || spent < ceiling;
}

export function payerForDiagnosis(
  ledger: DiagnosisLedger,
  allowances: PlanAllowances,
): DiagnosisPayer {
  const metered = allowances.photoDiagnoses;
  if (metered !== null && ledger.usedInWindow < metered.count) return 'plan';
  return fitsUnder(ledger.grantSpent, allowances.diagnosisGrant.lifetime) ? 'grant' : 'none';
}

export type DiagnosisVerdict = 'healthy' | 'problem';

export function grantSurvives(
  verdict: DiagnosisVerdict,
  healthyVerdictsSoFar: number,
  allowances: PlanAllowances,
): boolean {
  return (
    verdict === 'healthy' &&
    fitsUnder(healthyVerdictsSoFar, allowances.diagnosisGrant.healthyVerdicts)
  );
}
