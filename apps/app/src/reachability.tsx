import { createContext, useContext, useEffect, useState } from 'react';

import { env } from './env';
import type { Reachability } from './notice';

/**
 * Whether the phone can reach anything at all.
 *
 * The design system draws offline as a first-class state, and a state the app
 * cannot honestly enter is decoration. So this asks the one host the app already
 * talks to, and treats any answer at all as signal: a 404 proves the request got
 * out and came back, which is the whole question. Only a network failure or a
 * timeout means there is no signal here.
 *
 * It is deliberately not a weather check. The app has no weather service of its
 * own yet, so how fresh the season is has nothing to do with the network and is
 * answered from the season's own dates instead.
 *
 * Asked once, above the tab bar, because both tabs draw the answer and two
 * probes would let them disagree about it.
 */

/**
 * How long to wait for an answer, in milliseconds.
 *
 * Short, because this decides whether one line of text appears and the screen
 * behind it is already drawn from what the app had. Waiting longer would only
 * make a bad connection look like a working one for longer.
 */
const PROBE_TIMEOUT_MS = 4000;

/**
 * Asks whether the app's own host answers.
 *
 * @param url - The host to ask. Defaults to the Supabase project this build talks to.
 * @returns Whether there is signal.
 */
async function probeReachability(
  url: string = env.EXPO_PUBLIC_SUPABASE_URL,
): Promise<Reachability> {
  try {
    await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
    return 'reachable';
  } catch {
    return 'unreachable';
  }
}

const ReachabilityContext = createContext<Reachability>('unknown');

/**
 * Probes once and holds the answer for the screens under it.
 *
 * @param props.children - The tab shell.
 */
export function ReachabilityProvider({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const [reachability, setReachability] = useState<Reachability>('unknown');

  useEffect(() => {
    let subscribed = true;
    void probeReachability().then((result) => {
      if (subscribed) setReachability(result);
    });
    return () => {
      subscribed = false;
    };
  }, []);

  return (
    <ReachabilityContext.Provider value={reachability}>{children}</ReachabilityContext.Provider>
  );
}

/**
 * What the app knew about the network the last time it looked.
 *
 * @returns The reachability. `unknown` outside the provider and before the first
 *          answer, which draws no notice either way.
 */
export function useReachability(): Reachability {
  return useContext(ReachabilityContext);
}
