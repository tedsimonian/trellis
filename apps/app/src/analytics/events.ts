import type { FlowKind } from '../model/steps';
import { FLOW_KINDS, totalSteps } from '../model/steps';
import type { Answer } from '../model/job-answer';
import { ANSWERS } from '../model/job-answer';

type PropertyShape =
  | { readonly kind: 'one_of'; readonly words: readonly string[] }
  | { readonly kind: 'whole_number'; readonly least: number; readonly most: number }
  | { readonly kind: 'yes_or_no' };

export type PropertyValue = string | number | boolean;

export type AnalyticsEvent =
  | { readonly name: 'app.opened' }
  | {
      readonly name: 'setting.up.reached';
      readonly flow: FlowKind;
      readonly step: number;
      readonly steps: number;
    }
  | { readonly name: 'setting.up.finished'; readonly flow: FlowKind }
  | { readonly name: 'job.answered'; readonly answer: Answer };

type AnalyticsEventName = AnalyticsEvent['name'];

type AnalyticsPropertyName = 'flow' | 'step' | 'steps' | 'answer';

const MOST_STEPS = Math.max(...FLOW_KINDS.map(totalSteps));

const SHAPE_BY_PROPERTY: Readonly<Record<AnalyticsPropertyName, PropertyShape>> = {
  flow: { kind: 'one_of', words: FLOW_KINDS },
  step: { kind: 'whole_number', least: 1, most: MOST_STEPS },
  steps: { kind: 'whole_number', least: 1, most: MOST_STEPS },
  answer: { kind: 'one_of', words: ANSWERS },
};

const PROPERTIES_BY_EVENT: Readonly<Record<AnalyticsEventName, readonly AnalyticsPropertyName[]>> =
  {
    'app.opened': [],
    'setting.up.reached': ['flow', 'step', 'steps'],
    'setting.up.finished': ['flow'],
    'job.answered': ['answer'],
  };

function withinRange(
  shape: { readonly least: number; readonly most: number },
  value: number,
): boolean {
  return Number.isInteger(value) && value >= shape.least && value <= shape.most;
}

function shapeHolds(shape: PropertyShape, value: unknown): value is PropertyValue {
  if (shape.kind === 'yes_or_no') return typeof value === 'boolean';
  if (shape.kind === 'one_of') return typeof value === 'string' && shape.words.includes(value);
  return typeof value === 'number' && withinRange(shape, value);
}

export function propertiesOf(
  event: AnalyticsEvent,
): Readonly<Record<string, PropertyValue>> | null {
  const carried = event as unknown as Readonly<Record<string, unknown>>;
  const spoken: Record<string, PropertyValue> = {};
  for (const name of PROPERTIES_BY_EVENT[event.name]) {
    const value = carried[name];
    if (!shapeHolds(SHAPE_BY_PROPERTY[name], value)) return null;
    spoken[name] = value;
  }
  return spoken;
}
