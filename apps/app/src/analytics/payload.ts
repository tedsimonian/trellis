import type { AnalyticsEvent, PropertyValue } from './events';
import { propertiesOf } from './events';

/**
 * What actually goes on the wire, built from the declarations rather than from
 * the object a caller handed over.
 *
 * **This is the boundary the privacy promise is kept at.** `events.ts` closes
 * the vocabulary in the type system, which stops a call site writing something
 * it should not; this stops anything undeclared travelling even where a caller
 * got past the compiler, because the payload is assembled by walking the
 * declared property list and reading those names off the event. A key nobody
 * declared is not stripped so much as never looked at.
 *
 * Four things are added to every measurement and each is doing a job:
 *
 * - `distinct_id` is the installation, which names nobody. See
 *   `installation.ts` for why it is derived from nothing and kept where a
 *   deleted account cannot take it with it.
 * - `$process_person_profile: false` tells the service not to build a person
 *   out of these events at all. Without it a service that is designed to join
 *   events into people would do exactly that, and the whole point of an
 *   anonymous name is that there is nobody to join them into.
 * - `$geoip_disable: true` stops the service working a place out of the address
 *   the request arrived from. **It does not stop the address being recorded**,
 *   and nothing this app can send does: that is a project setting on the
 *   service's own side, and it is named in the pull request as the captain's to
 *   turn on rather than quietly left out of this comment.
 * - `$feature/<key>` names which arm of an experiment this installation was
 *   served, which is the property form the service already reads. An arm is a
 *   property of the measurement and never a name of its own, so two arms of one
 *   experiment are one installation seen twice and not two installations.
 *
 * Pure. The request itself is `posthog.ts`.
 */

/** The property naming the installation a measurement came from. */
const INSTALLATION_PROPERTY = 'distinct_id';

/** The property that refuses a person profile being built out of these events. */
const NO_PERSON_PROPERTY = '$process_person_profile';

/** The property that refuses a place being worked out from the request. */
const NO_PLACE_PROPERTY = '$geoip_disable';

/**
 * What an experiment arm's property name opens with.
 *
 * The service's own convention rather than a choice made here: a property named
 * this way is what joins a measurement to the experiment it was taken under.
 */
const ARM_PROPERTY_PREFIX = '$feature/';

/** One measurement, in the shape the capture endpoint takes. */
export interface CaptureItem {
  /** The measurement's own name. */
  readonly event: string;
  /** Everything it carries, the installation included. */
  readonly properties: Readonly<Record<string, PropertyValue>>;
  /** When it was recorded, which is not when it is sent. */
  readonly timestamp: string;
}

/** A batch of measurements, in the shape the capture endpoint takes. */
export interface CaptureBatch {
  /** The public project key. */
  readonly api_key: string;
  /** The measurements. */
  readonly batch: readonly CaptureItem[];
}

/**
 * One measurement, ready for the wire, or null where it may not travel.
 *
 * Null is unreachable from a call site, because the union in `events.ts` refuses
 * a value outside its own shape at compile time. It is a floor under that rather
 * than a path, and the caller writes the reason to the log.
 *
 * @param event - The measurement, as the caller wrote it.
 * @param at - When it was recorded.
 * @param installation - The name this installation is measured under.
 * @param arms - Which arm of each experiment was served, by experiment key.
 * @returns The item, or null.
 */
export function captureItem(
  event: AnalyticsEvent,
  at: Date,
  installation: string,
  arms: Readonly<Record<string, string>>,
): CaptureItem | null {
  const declared = propertiesOf(event);
  if (declared === null) return null;
  const properties: Record<string, PropertyValue> = {
    ...declared,
    [INSTALLATION_PROPERTY]: installation,
    [NO_PERSON_PROPERTY]: false,
    [NO_PLACE_PROPERTY]: true,
  };
  for (const [key, arm] of Object.entries(arms)) properties[`${ARM_PROPERTY_PREFIX}${key}`] = arm;
  return { event: event.name, properties, timestamp: at.toISOString() };
}

/**
 * A batch of measurements, ready for the wire.
 *
 * @param key - The public project key.
 * @param items - The measurements.
 * @returns The batch.
 */
export function captureBatch(key: string, items: readonly CaptureItem[]): CaptureBatch {
  return { api_key: key, batch: items };
}
