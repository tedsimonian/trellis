import { useSyncExternalStore } from 'react';

import { schedule, watchForeground } from './device-signals';
import type { Reachability } from './notice';
import { probeHost } from './probe-host';
import { createReachabilityWatch, type ReachabilitySource } from './reachability';

/**
 * Whether the app can reach anything, asked of the host that served the page.
 *
 * `metro.config.js` resolves this file in place of `use-reachability.ts` when
 * the visual harness asks it to, and never otherwise.
 *
 * **A browser cannot make the request the phone makes.** The real probe is a
 * `HEAD` to the Supabase address, which is another origin, so a page served from
 * the harness's own dev server is refused before the request leaves and the app
 * correctly reports itself offline. Every picture the harness took therefore
 * carried "No signal here" across the top of it, and the picture was wrong about
 * the app rather than the app being wrong: a phone has no such rule.
 *
 * **So the stand-in asks a host rather than stating an answer.** The harness
 * serves a known environment, and the one true thing that environment can say
 * about the network is whether the host this page came from answers. That is the
 * same question `probe-host.ts` puts to Supabase on a phone, put to the host the
 * app is actually talking to here, and it is a real request with a real answer:
 * a run whose dev server has gone draws the offline band, because by then the
 * band is true.
 *
 * Nothing else is stood in for. The watch, its retry, the foreground signal and
 * every sentence the answer produces are the app's own, so a surface that names
 * a notice state still gets it from `notice.harness.ts` and this file has no
 * opinion about which band is drawn.
 */

/**
 * The host that served this page, which is the one the harness can honestly ask
 * about.
 *
 * Read once, at module load, and refused rather than guessed at where there is
 * none. This file is only ever bundled by the harness's own web route, so a page
 * with no origin is a broken run rather than a state to draw: answering
 * `unreachable` would put back the band this stand-in exists to take off, and
 * answering `reachable` would be the instrument inventing a network.
 */
const SERVING_HOST: string = servingHost();

/**
 * Reads that origin, or refuses.
 *
 * The read is guarded rather than checked, because the app's own program carries
 * the DOM library and therefore believes `location` is always there. Hermes has
 * no such thing, which `apps/app/app-globals.test.ts` is the standing note
 * about, so the absence shows up as a throw and not as a nullish value.
 *
 * @returns The origin the page was served from.
 * @throws {Error} Where the page has none, which is a run outside a browser.
 */
function servingHost(): string {
  try {
    return globalThis.location.origin;
  } catch {
    throw new Error('The visual harness reachability stand-in was loaded outside a browser.');
  }
}

const harnessSource: ReachabilitySource = {
  probe: () => probeHost(SERVING_HOST),
  watchForeground,
  schedule,
};

/** The one watch, at module scope for the reason the real edge holds one there. */
const harnessReachability = createReachabilityWatch(harnessSource);

/**
 * What the app knew about the network the last time it looked.
 *
 * @returns The reachability. `unknown` before the first answer, which draws no
 *          notice either way.
 */
export function useReachability(): Reachability {
  return useSyncExternalStore(harnessReachability.subscribe, harnessReachability.read);
}
