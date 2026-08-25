import type { AnalyticsConfiguration } from './analytics';

/**
 * Where the measurements go under the visual harness, which is nowhere.
 *
 * The harness walks every surface this app has, twice, in both palettes, on
 * every run. Letting that reach a real project would fill it with a machine
 * pressing every control in the product, which is worse than useless: it is a
 * measurement of the harness recorded as a measurement of gardeners.
 *
 * It answers null on both routes rather than reading the platform, which is
 * where this parts from the stand-ins that do. Those state something a browser
 * cannot measure and leave a phone to answer for itself; here the browser and
 * the phone want the same answer, because the reason is what is driving the app
 * rather than what is drawing it.
 *
 * Nothing else in the boundary needs standing down. With no configuration the
 * store queues nothing, asks nothing, arms no timer and holds every flag off, so
 * one null is the whole of it.
 */

/**
 * Where to send, which under the harness is nowhere at all.
 *
 * @returns Null, always.
 */
export function analyticsConfiguration(): AnalyticsConfiguration | null {
  return null;
}
