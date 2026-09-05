import type { FlowKind } from '../onboarding/steps';
import { FLOW_KINDS, totalSteps } from '../onboarding/steps';
import type { Answer } from '../record/answers';
import { ANSWERS } from '../record/answers';

/**
 * Everything this product may measure about itself, and what each measurement
 * is allowed to carry.
 *
 * **A garden is the gardener's, and nothing about one is in this file.** No
 * crop, no place, no coordinate, no bed, no name they chose and nothing they
 * typed. What is measured is the product: whether setting up finishes, whether
 * the day's work gets answered, and whether anybody comes back. Those are
 * questions about what this repository built, and they can be answered without
 * knowing a single thing about the garden it was built for.
 *
 * **The vocabulary is closed in the type system, and that is what makes the
 * promise above a property rather than a rule somebody keeps.** `AnalyticsEvent`
 * is the union a caller writes, `PROPERTIES_BY_EVENT` says which properties each
 * one travels with, and `SHAPE_BY_PROPERTY` says what each of those may hold.
 * Both are a `Record` over the closed list beside them, in the shape
 * `REPEAT_BY_FAMILY` and its neighbours in `@trellis/domain` already use, so a
 * measurement added to the union fails to typecheck until somebody has said what
 * it carries, and a property added to the list fails until somebody has said
 * what values it may take.
 *
 * **There is deliberately no shape for free text.** A `PropertyShape` is a word
 * off a named list, a whole number inside a stated range, or yes and no. That is
 * the whole of it. A container label, a town, a crop name and a diary line are
 * all strings, and any rule that let one kind of string through would let all
 * four. So no string that was not already one of a handful of words this
 * repository wrote can be expressed here at all, and `analytics/payload.ts`
 * builds a wire payload from these declarations rather than from the event
 * object, so a field nobody declared cannot travel even when a caller puts one
 * on the object.
 *
 * Pure, and it stays pure. Nothing here reads a clock, a device or a network.
 */

/** What one property of a measurement is allowed to hold. */
export type PropertyShape =
  /** One word off a named list, and never a word from anywhere else. */
  | { readonly kind: 'one_of'; readonly words: readonly string[] }
  /** A whole number inside a stated range, both ends included. */
  | { readonly kind: 'whole_number'; readonly least: number; readonly most: number }
  /** Yes or no. */
  | { readonly kind: 'yes_or_no' };

/** A value a property may carry, once its shape has accepted it. */
export type PropertyValue = string | number | boolean;

/**
 * Every measurement this product takes, by name.
 *
 * Four, chosen rather than swept up. Each answers a question the product cannot
 * answer any other way, and each is raised from exactly one place in the app.
 *
 * The step of setting up is the one worth stating outright: it is the longest
 * thing this product asks of anybody before it has given them anything, and
 * nothing else says which step a gardener stops at. How many steps that is is
 * `steps.ts`'s own answer and is deliberately not written down here.
 */
export const ANALYTICS_EVENT_NAMES = [
  /** The app came back into the gardener's hand, which includes the launch. */
  'app.opened',
  /** A step of setting up was reached, whichever of the two flows it belongs to. */
  'setting.up.reached',
  /** Setting up ended with a garden. */
  'setting.up.finished',
  /** A job on the day was answered, whichever of the four answers was given. */
  'job.answered',
] as const;

/** The name of one measurement. */
export type AnalyticsEventName = (typeof ANALYTICS_EVENT_NAMES)[number];

/**
 * One measurement, as the caller writes it.
 *
 * A discriminated union rather than a name and a bag of properties, so a caller
 * that forgets a property or writes a value off the list fails to compile at the
 * call site rather than being refused at the boundary hours later.
 */
export type AnalyticsEvent =
  | { readonly name: 'app.opened' }
  | { readonly name: 'setting.up.reached'; readonly flow: FlowKind; readonly step: number }
  | { readonly name: 'setting.up.finished'; readonly flow: FlowKind }
  | { readonly name: 'job.answered'; readonly answer: Answer };

/** Every property any measurement may carry. Three, and each is a closed set. */
export const ANALYTICS_PROPERTY_NAMES = ['flow', 'step', 'answer'] as const;

/** The name of one property. */
export type AnalyticsPropertyName = (typeof ANALYTICS_PROPERTY_NAMES)[number];

/**
 * The largest step number either flow can put a gardener on.
 *
 * Read off `steps.ts` rather than written down, because that module is the only
 * thing that knows how many steps a flow has and this range would otherwise stop
 * matching it the day an eighth screen lands.
 */
const MOST_STEPS = Math.max(...FLOW_KINDS.map(totalSteps));

/**
 * What each property may hold.
 *
 * Every word list is read off the module that owns it rather than written out
 * here, so the measurement cannot come to disagree with the product about what
 * the words are.
 */
export const SHAPE_BY_PROPERTY: Readonly<Record<AnalyticsPropertyName, PropertyShape>> = {
  /** Which of the two flows, off `onboarding/steps.ts`. */
  flow: { kind: 'one_of', words: FLOW_KINDS },
  /** Which step of that flow, counting from one, off the same module's own table. */
  step: { kind: 'whole_number', least: 1, most: MOST_STEPS },
  /** Which of the four answers, off `record/answers.ts`. */
  answer: { kind: 'one_of', words: ANSWERS },
};

/**
 * Which properties each measurement travels with.
 *
 * Exhaustive over the names, so a measurement added to the union above fails to
 * typecheck here until somebody has said what it carries. A measurement that
 * carries nothing says so with an empty list rather than by being left out.
 */
export const PROPERTIES_BY_EVENT: Readonly<
  Record<AnalyticsEventName, readonly AnalyticsPropertyName[]>
> = {
  'app.opened': [],
  'setting.up.reached': ['flow', 'step'],
  'setting.up.finished': ['flow'],
  'job.answered': ['answer'],
};

/**
 * Whether a number is the whole number this shape asks for.
 *
 * @param shape - The range.
 * @param value - What the property held.
 * @returns True where it is inside the range and has no fractional part.
 */
function withinRange(
  shape: { readonly least: number; readonly most: number },
  value: number,
): boolean {
  return Number.isInteger(value) && value >= shape.least && value <= shape.most;
}

/**
 * Whether a value is one this property may hold.
 *
 * @param shape - What the property may hold.
 * @param value - What it was given.
 * @returns True where the shape accepts it.
 */
export function shapeHolds(shape: PropertyShape, value: unknown): value is PropertyValue {
  if (shape.kind === 'yes_or_no') return typeof value === 'boolean';
  if (shape.kind === 'one_of') return typeof value === 'string' && shape.words.includes(value);
  return typeof value === 'number' && withinRange(shape, value);
}

/**
 * The properties a measurement may travel with, or null where it may not travel.
 *
 * Built from `PROPERTIES_BY_EVENT` rather than from the event object, which is
 * the whole of why a field nobody declared cannot reach the wire: an object
 * carrying an extra key is read for the keys this module named and for nothing
 * else, so the extra key is not stripped so much as never looked at.
 *
 * A value outside its own shape refuses the whole measurement rather than
 * travelling without that property, because a measurement missing a property is
 * a measurement that says something untrue about the product. The union above
 * makes that unreachable from a call site, so it is a floor rather than a path,
 * and `analytics/analytics.ts` writes the reason to the log when it is reached.
 *
 * @param event - The measurement, as the caller wrote it.
 * @returns Its properties, or null where any value is outside its declared shape.
 */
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
