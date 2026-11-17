import type { AnalyticsEvent, PropertyValue } from './events';
import { propertiesOf } from './events';

const INSTALLATION_PROPERTY = 'distinct_id';

// PostHog builds a person out of the events it receives unless this is false.
const NO_PERSON_PROPERTY = '$process_person_profile';

// Stops PostHog working a place out of the address a request arrived from. The address itself is
// still recorded, and only a project setting on PostHog's own side changes that.
const NO_PLACE_PROPERTY = '$geoip_disable';

// PostHog's own convention: a property named this way joins a measurement to the experiment it was
// taken under.
const ARM_PROPERTY_PREFIX = '$feature/';

export interface CaptureItem {
  readonly event: string;
  readonly properties: Readonly<Record<string, PropertyValue>>;
  readonly timestamp: string;
}

export interface CaptureBatch {
  readonly api_key: string;
  readonly batch: readonly CaptureItem[];
}

/**
 * Shapes one event for PostHog, marked so it builds no person and works out no place. PostHog
 * still records the address a request came from; only a setting on its own side stops that.
 * Answers null when the event carries a value its declaration does not allow.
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

export function captureBatch(key: string, items: readonly CaptureItem[]): CaptureBatch {
  return { api_key: key, batch: items };
}
