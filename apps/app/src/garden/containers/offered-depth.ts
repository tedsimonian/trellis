import {
  formatMeasurement,
  type ContainerType,
  type LengthMeasurement,
  type UnitPreferences,
} from '@trellis/domain';

import { CONTAINER_TYPE_LABEL, usuallyThisDeep } from '../setup/onboarding-copy';

interface SourcedDepth {
  readonly from: LengthMeasurement;
  readonly to: LengthMeasurement;
}

const SOURCED_DEPTH: Readonly<Partial<Record<ContainerType, SourcedDepth>>> = {
  tray: { from: { value: 2, unit: 'in' }, to: { value: 3, unit: 'in' } },
};

/**
 * Words the usual depth of a container type for the gardener to confirm, or returns null for a type
 * no published source gives a depth for.
 */
export function depthOfferFor(type: ContainerType | null, units: UnitPreferences): string | null {
  const sourced = type === null ? undefined : SOURCED_DEPTH[type];
  if (type === null || sourced === undefined) return null;
  return usuallyThisDeep(
    CONTAINER_TYPE_LABEL[type],
    formatMeasurement(sourced.from, units),
    formatMeasurement(sourced.to, units),
  );
}
