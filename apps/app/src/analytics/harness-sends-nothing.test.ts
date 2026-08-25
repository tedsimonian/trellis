import { describe, expect, it } from 'vitest';

import { analyticsConfiguration } from './configuration.harness';

/**
 * That the visual harness measures nothing, which is the one claim about this
 * boundary a source-reading gate cannot make.
 *
 * `apps/app/harness-inertness.test.ts` proves a stand-in is out of a shipped
 * bundle's reach. This is the other direction: that the stand-in the harness
 * does get answers in a way that leaves the whole boundary cold.
 *
 * It matters because the harness walks every surface this app has, twice, in
 * both palettes, on every run. A machine pressing every control in the product
 * recorded as gardeners doing so is worse than no measurement at all.
 *
 * Null is the whole of it: with no configuration the store queues nothing, asks
 * nothing, arms no timer and holds every flag off, which `analytics.test.ts`
 * proves in its own first two cases.
 */

describe('the visual harness', () => {
  it('is configured to send nowhere, on every route', () => {
    expect(analyticsConfiguration()).toBeNull();
  });
});
