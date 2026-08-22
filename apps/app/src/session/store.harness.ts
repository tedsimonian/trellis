import { Platform } from 'react-native';

import type { SessionStore } from './contract';
import { sessionStore as realSessionStore } from './store.ts';

/**
 * The signed-in session, held in memory so a phone can be photographed behind
 * the sign-in screen.
 *
 * `metro.config.js` resolves this file in place of `store.ts` when the visual
 * harness asks it to, and never otherwise.
 *
 * **This is the one stand-in whose browser answer is the real module.** The web
 * route seeds a stub session into `localStorage`, which is where the web build's
 * chunks land, and the real store's own migration then reads it: the chunking,
 * the migration and the client are all the app's own on that route, and the
 * signed-out surfaces stay reachable because a surface that wants none simply
 * has none seeded. A phone puts those chunks in the keystore, where nothing
 * outside the app can write one and nothing outside the app can clear one
 * either, so there the same stub is held here instead.
 *
 * **It is safe because nothing behind a restored session claims a profile.**
 * `ensureProfile` has one call site, `claimProfile` in `google-auth.ts`, and it
 * is reached only from the ID-token exchange at the sign-in edge. A session read
 * back out of storage never passes through it, so this stub cannot write a
 * profile row for a user that does not exist.
 *
 * **Nothing here is durable.** The session lives for one launch, which is what
 * a stand-in should be: a harness build that was really signed in would lose
 * that too, and losing it is better than a phone quietly holding a session no
 * project would accept.
 *
 * **The import above names its own file, and every stand-in does.** See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against
 * the request rather than against the file that wrote it.
 */

/**
 * The header of the stub access token, base64url encoded.
 *
 * `{"alg":"HS256","typ":"JWT"}`. Encoded here rather than at start-up because
 * Hermes ships no base64 encoder and neither does React Native, so the choice
 * is a literal or a hand-rolled one; `store.harness.test.tsx` decodes both parts
 * and asserts the object, which is what keeps the literal readable.
 */
const STUB_TOKEN_HEADER = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9';

/**
 * The payload of the stub access token, base64url encoded.
 *
 * `{"sub":"00000000-0000-4000-8000-000000000000","email":"harness@trellis.invalid",`
 * `"aud":"authenticated","role":"authenticated","exp":4102444800,"iat":0}`.
 *
 * The expiry is 2100-01-01T00:00:00Z, which is a fixed instant far enough ahead
 * that it never arrives rather than one counted off the clock, so two runs of
 * this harness hold a byte-identical session.
 */
const STUB_TOKEN_PAYLOAD =
  'eyJzdWIiOiIwMDAwMDAwMC0wMDAwLTQwMDAtODAwMC0wMDAwMDAwMDAwMDAiLCJlbWFpbCI6Imhhcm5lc3NAdHJlbGxpcy5pbnZhbGlkIiwiYXVkIjoiYXV0aGVudGljYXRlZCIsInJvbGUiOiJhdXRoZW50aWNhdGVkIiwiZXhwIjo0MTAyNDQ0ODAwLCJpYXQiOjB9';

/**
 * What stands where a signature would.
 *
 * Shaped rather than signed. Nothing verifies it, and nothing behind the tab bar
 * asks the database for anything the seeded season does not already carry. It
 * still has to be base64url, because the auth client refuses a token whose third
 * part is not.
 */
const STUB_TOKEN_SIGNATURE = 'trellis-visual-harness';

/** When the stub session expires, as a Unix timestamp in seconds. 2100-01-01. */
const STUB_SESSION_EXPIRY_SECONDS = 4_102_444_800;

/** Who the stub session says is signed in. Obviously not a person, on purpose. */
const STUB_USER = {
  id: '00000000-0000-4000-8000-000000000000',
  email: 'harness@trellis.invalid',
  name: 'Visual harness',
} as const;

/**
 * The session this store answers with, in the shape `supabase-js` files.
 *
 * The same one `stubSession` in `tools/visual-harness/src/app-web.ts` writes
 * into a browser, restated rather than shared: that file is a Node tool outside
 * this app's TypeScript program, and reaching across the boundary for one
 * fixture would cost a package dependency in each direction.
 */
const STUB_SESSION = JSON.stringify({
  access_token: `${STUB_TOKEN_HEADER}.${STUB_TOKEN_PAYLOAD}.${STUB_TOKEN_SIGNATURE}`,
  token_type: 'bearer',
  expires_in: STUB_SESSION_EXPIRY_SECONDS,
  expires_at: STUB_SESSION_EXPIRY_SECONDS,
  refresh_token: STUB_TOKEN_SIGNATURE,
  user: {
    id: STUB_USER.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: STUB_USER.email,
    app_metadata: { provider: 'google', providers: ['google'] },
    user_metadata: { email: STUB_USER.email, full_name: STUB_USER.name },
    identities: [],
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  },
});

/** Everything this store holds, keyed as `supabase.auth` keys it. */
const held = new Map<string, string>();

/**
 * Whether the stub has been put where the client will look for it.
 *
 * The key is `supabase-js`'s to choose and it derives it from the project
 * address, so the stub is placed against whichever key the client first asks
 * for rather than against one restated here. Once placed, it is never placed
 * again: signing out empties the store, and a sign-out the next read undid
 * would be a control that does not behave.
 */
let placed = false;

/** The session, for one launch, in memory. */
const stubSessionStore: SessionStore = {
  getItem: async (key) => {
    if (!placed) {
      held.set(key, STUB_SESSION);
      placed = true;
    }
    return await Promise.resolve(held.get(key) ?? null);
  },
  setItem: async (key, value) => {
    placed = true;
    held.set(key, value);
    await Promise.resolve();
  },
  removeItem: async (key) => {
    placed = true;
    held.delete(key);
    await Promise.resolve();
  },
};

/**
 * Which store this run stands on, given the platform.
 *
 * Exported so the rule can be read at both platforms without a bundler; the
 * browser keeps the app's own store and everything else gets the stub.
 *
 * @param os - The platform the app is running on.
 * @returns The store to hand `supabase.auth`.
 */
export function sessionStoreOn(os: typeof Platform.OS): SessionStore {
  return os === 'web' ? realSessionStore : stubSessionStore;
}

/** The store `supabase.auth` is handed. */
export const sessionStore: SessionStore = sessionStoreOn(Platform.OS);
