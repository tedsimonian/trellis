export type OnboardingRoute =
  | 'Place'
  | 'Grow'
  | 'Heated'
  | 'Thermometer'
  | 'Containers'
  | 'Time'
  | 'Sun'
  | 'Plants'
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
    { routes: ['Place'] },
    { routes: ['Grow', 'Heated', 'Thermometer'] },
    { routes: ['Sun'] },
    { routes: ['Shortlist', 'Plants', 'Route'] },
    { routes: ['Containers'] },
    { routes: ['Time'] },
  ],
  'another-space': [
    { routes: ['Grow', 'Heated', 'Thermometer'] },
    { routes: ['Sun'] },
    { routes: ['Shortlist', 'Plants', 'Route'] },
    { routes: ['Containers'] },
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

export function hasReached(
  kind: FlowKind,
  route: OnboardingRoute,
  target: OnboardingRoute,
): boolean {
  const line = lineOf(kind);
  return line.indexOf(route) >= line.indexOf(target);
}

export function lineOf(kind: FlowKind): readonly OnboardingRoute[] {
  return STEPS[kind].flatMap((phase) => phase.routes);
}
