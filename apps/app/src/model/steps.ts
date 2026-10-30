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
  readonly name: string;
  readonly indoorName?: string;
  readonly routes: readonly OnboardingRoute[];
}

const STEPS: Readonly<Record<FlowKind, readonly StepPhase[]>> = {
  'first-garden': [
    { name: 'Where you are', routes: ['Live', 'Town', 'Found'] },
    { name: 'Your space', routes: ['Grow', 'Greenhouse', 'Heated', 'Thermometer'] },
    { name: 'Sunlight', indoorName: 'Light', routes: ['Sun'] },
    { name: 'Your time', routes: ['Time'] },
    { name: 'Your plants', routes: ['Goal', 'Shortlist', 'Plants', 'Route'] },
    { name: 'Your containers', routes: ['Containers'] },
    { name: 'Name', routes: ['Name'] },
  ],
  'another-space': [
    { name: 'Your space', routes: ['Grow', 'Greenhouse', 'Heated', 'Thermometer'] },
    { name: 'Your plants', routes: ['Goal', 'Shortlist', 'Plants', 'Route'] },
    { name: 'Your containers', routes: ['Containers', 'Sun'] },
    { name: 'Name', routes: ['Name'] },
  ],
};

export function phasesOf(kind: FlowKind): readonly StepPhase[] {
  return STEPS[kind];
}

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
