export type OnboardingRoute =
  | 'Live'
  | 'Town'
  | 'Found'
  | 'Grow'
  | 'Greenhouse'
  | 'Heated'
  | 'Thermometer'
  | 'Containers'
  | 'Time'
  | 'Sun'
  | 'Plants'
  | 'Goal'
  | 'Shortlist'
  | 'Route'
  | 'Name';

export const FLOW_KINDS = ['first-garden', 'another-space'] as const;

export type FlowKind = (typeof FLOW_KINDS)[number];

export interface StepPhase {
  readonly routes: readonly OnboardingRoute[];
}

const STEPS: Readonly<Record<FlowKind, readonly StepPhase[]>> = {
  'first-garden': [
    { routes: ['Live', 'Town', 'Found'] },
    { routes: ['Grow', 'Greenhouse', 'Heated', 'Thermometer'] },
    { routes: ['Sun'] },
    { routes: ['Time'] },
    { routes: ['Goal', 'Shortlist', 'Plants', 'Route'] },
    { routes: ['Containers'] },
    { routes: ['Name'] },
  ],
  'another-space': [
    { routes: ['Grow', 'Greenhouse', 'Heated', 'Thermometer'] },
    { routes: ['Goal', 'Shortlist', 'Plants', 'Route'] },
    { routes: ['Containers', 'Sun'] },
    { routes: ['Name'] },
  ],
};

export function totalSteps(kind: FlowKind): number {
  return STEPS[kind].length;
}

export function stepOf(kind: FlowKind, route: OnboardingRoute): number {
  const at = STEPS[kind].findIndex((phase) => phase.routes.includes(route));
  return at < 0 ? 1 : at + 1;
}

export function lineOf(kind: FlowKind): readonly OnboardingRoute[] {
  return STEPS[kind].flatMap((phase) => phase.routes);
}
