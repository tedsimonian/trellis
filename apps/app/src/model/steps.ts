export type OnboardingRoute =
  | 'Live'
  | 'Town'
  | 'Found'
  | 'Grow'
  | 'Greenhouse'
  | 'Question'
  | 'Time'
  | 'Sun'
  | 'Plants'
  | 'Shortlist'
  | 'Route'
  | 'Name';

export const FLOW_KINDS = ['first-garden', 'another-space'] as const;

export type FlowKind = (typeof FLOW_KINDS)[number];

const STEPS: Readonly<Record<FlowKind, readonly (readonly OnboardingRoute[])[]>> = {
  'first-garden': [
    ['Live', 'Town', 'Found'],
    ['Grow', 'Greenhouse'],
    ['Question'],
    ['Time'],
    ['Sun'],
    ['Plants', 'Shortlist', 'Route'],
  ],
  'another-space': [
    ['Grow', 'Greenhouse'],
    ['Question'],
    ['Sun'],
    ['Plants', 'Shortlist', 'Route'],
    ['Name'],
  ],
};

export function totalSteps(kind: FlowKind): number {
  return STEPS[kind].length;
}

export function stepOf(kind: FlowKind, route: OnboardingRoute): number {
  const at = STEPS[kind].findIndex((step) => step.includes(route));
  return at < 0 ? 1 : at + 1;
}

export function progressOf(kind: FlowKind, route: OnboardingRoute): number {
  return stepOf(kind, route) / totalSteps(kind);
}

export function lineOf(kind: FlowKind): readonly OnboardingRoute[] {
  return STEPS[kind].flat();
}
