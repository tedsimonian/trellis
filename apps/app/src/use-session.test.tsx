import { act, render } from '@testing-library/react-native';
import { Text } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { clearLandingNote, recordLandingNote, takeLandingNote } from './sign-in/landing-note';
import { ACCOUNT_STILL_CACHED } from './sign-out';
import { useSession } from './use-session';

/**
 * The seam where a sentence nobody read stops being said.
 *
 * `sign-in/landing-note.ts` holds one sentence for the screen an act on the way
 * out lands on, and a sentence already waiting stands, so an act that could not
 * end its session at all leaves one that no screen ever takes and that then
 * refuses every later act's for the life of the process. What ends it is a
 * session being established, and this hook is the one place that is observed.
 *
 * **No pure module can hold this.** The claim is about which of the events the
 * client emits clears the band, and the answer is read off a real subscription
 * driven through a real effect rather than off the body of the listener.
 *
 * Only the client is stood in for. The hook, its two effects and the band are
 * the real ones.
 */

/** The listener the hook registers, captured so this file can be the client. */
const client = vi.hoisted<{
  listener: null | ((event: string, session: Session | null) => void);
}>(() => ({ listener: null }));

/**
 * The Supabase client, which reaches a network and pulls a URL polyfill that
 * `vitest-native` cannot load.
 *
 * `getSession` answers null, which is a phone opening with nobody signed in, so
 * every session in these cases arrives through the subscription.
 */
vi.mock('./supabase', () => ({
  supabase: {
    auth: {
      onAuthStateChange: (listener: (event: string, session: Session | null) => void) => {
        client.listener = listener;
        return { data: { subscription: { unsubscribe: () => undefined } } };
      },
      getSession: () => Promise.resolve({ data: { session: null } }),
      startAutoRefresh: () => Promise.resolve(),
      stopAutoRefresh: () => Promise.resolve(),
    },
  },
}));

/**
 * A session that has been established, narrowed to what the hook reads.
 *
 * Only its presence is read: the hook compares it against null and hands it on.
 */
const SESSION = { user: { id: 'gardener' } } as unknown as Session;

/** The sentence a sign-out leaves, taken from the module that owns it. */
const NOTE = ACCOUNT_STILL_CACHED;

/** A probe on the real hook, drawing the one thing it answers. */
function Watching(): React.JSX.Element {
  const state = useSession();
  return <Text>{state.status}</Text>;
}

/**
 * Mounts the hook and lets the stored session be read.
 *
 * @returns Nothing.
 */
async function watching(): Promise<void> {
  await render(<Watching />);
  await act(async () => {
    await Promise.resolve();
  });
}

/**
 * Says what the client would say.
 *
 * @param event - Which of the client's own events this is.
 * @param session - What it carries.
 * @returns Nothing.
 */
async function announce(event: string, session: Session | null): Promise<void> {
  const { listener } = client;
  if (listener === null) throw new Error('Nothing subscribed to the session.');
  await act(() => {
    listener(event, session);
  });
}

beforeEach(() => {
  client.listener = null;
  clearLandingNote();
});

describe('a session arriving', () => {
  it('clears a sentence nobody took', async () => {
    recordLandingNote(NOTE);
    await watching();

    await announce('SIGNED_IN', SESSION);

    // Whatever the last act could not finish, this gardener is signed in now and
    // it is not about them. Leaving it there is what made the first-note-wins
    // rule permanent rather than a precedence between two sentences of one act.
    expect(takeLandingNote()).toBeNull();
  });
});

describe('a session ending', () => {
  it('leaves the sentence the act on the way out just left', async () => {
    await watching();
    recordLandingNote(NOTE);

    await announce('SIGNED_OUT', null);

    // This is the event the sign-in screen mounts on, so the sentence has to
    // survive it: clearing on every event rather than on an arrival would empty
    // the band a moment before the one screen that reads it is drawn.
    expect(takeLandingNote()).toBe(NOTE);
  });
});

describe('a token refreshing under a session already established', () => {
  it('leaves a sentence a later act left alone', async () => {
    await watching();
    await announce('SIGNED_IN', SESSION);

    recordLandingNote(NOTE);
    await announce('TOKEN_REFRESHED', SESSION);

    // A refresh carries a session too, and it can land in the seconds between an
    // act leaving its sentence and the screen that says it being drawn, so what
    // clears is a session arriving rather than every event carrying one.
    expect(takeLandingNote()).toBe(NOTE);
  });
});
