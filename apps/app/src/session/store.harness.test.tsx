import { describe, expect, it, vi } from 'vitest';

import type { SessionStore } from './contract';
import { sessionStore, sessionStoreOn } from './store.harness';

/**
 * The session a phone is photographed behind, and the platform that decides
 * whether it is used at all.
 *
 * The web route seeds a stub session into `localStorage` from outside the app
 * and the real store reads it, so a browser keeps the app's own chunking and its
 * own migration, and a surface that wants no session simply has none seeded. A
 * phone puts those chunks in the keystore, where nothing outside the app can
 * write one, so there the same stub is held in memory instead.
 *
 * What the token itself says is gated in `harness-inertness.test.ts`, which runs
 * in Node and may therefore decode it; this suite runs under the app's own
 * globals, which carry no decoder for the same reason the device has none.
 *
 * It is a drawn test because the file reads `Platform`, and the pure suite has
 * no React Native in it.
 */

/**
 * The store the app really hands `supabase.auth`, replaced so it can be told
 * apart.
 *
 * Hoisted because `vi.mock` is, and because this factory hands the object over
 * rather than closing over it: a plain constant is not initialised by the time
 * the mocked module is first imported.
 */
const app = vi.hoisted<{ readonly store: SessionStore }>(() => ({
  store: {
    getItem: () => Promise.resolve(null),
    setItem: () => Promise.resolve(),
    removeItem: () => Promise.resolve(),
  },
}));

vi.mock('./store.ts', () => ({ sessionStore: app.store }));

/**
 * A key shaped like the one `supabase.auth` derives from the project address.
 *
 * Any key at all would do, and that is the claim: the store places the stub
 * against whichever key the client first asks for rather than against one
 * restated here.
 */
const SESSION_KEY = 'sb-harness-auth-token';

/** How many parts a JSON Web Token has. */
const TOKEN_PARTS = 3;

/** What each of those parts has to be, or the auth client refuses the token. */
const BASE64URL = /^[\w-]+$/u;

/** When the stub session expires. 4 102 444 800 is 2100-01-01T00:00:00Z. */
const EXPIRY_SECONDS = 4_102_444_800;

/** What the store answers with, parsed. */
interface HeldSession {
  readonly access_token: string;
  readonly expires_at: number;
}

describe('which store a run stands on', () => {
  it("keeps the app's own store in a browser, where the harness seeds one", () => {
    expect(sessionStoreOn('web')).toBe(app.store);
  });

  it('holds its own on a phone, whose keystore nothing outside the app can write', () => {
    expect(sessionStoreOn('android')).not.toBe(app.store);
  });

  it('is what a run on this platform is handed', () => {
    expect(sessionStore).not.toBe(app.store);
  });
});

describe('the session held in memory', () => {
  it('answers a signed-in session under whichever key the client asks for', async () => {
    const held = await sessionStoreOn('android').getItem(SESSION_KEY);

    expect(held).not.toBeNull();
    const session = JSON.parse(held ?? '') as HeldSession;
    const parts = session.access_token.split('.');

    // The auth client decodes the access token on its way out of storage, so a
    // token that is not three base64url parts is refused however well shaped
    // the session around it is.
    expect(parts).toHaveLength(TOKEN_PARTS);
    expect(parts.every((part) => BASE64URL.test(part))).toBe(true);
    expect(session.expires_at).toBe(EXPIRY_SECONDS);
  });

  it('does not put the stub back after a sign-out', async () => {
    const store = sessionStoreOn('android');
    await store.getItem(SESSION_KEY);

    await store.removeItem(SESSION_KEY);

    // A sign-out the next read undid would be a control that does not behave.
    expect(await store.getItem(SESSION_KEY)).toBeNull();
  });

  it("keeps the client's own view when it writes one back", async () => {
    const store = sessionStoreOn('android');

    await store.setItem(SESSION_KEY, 'what the client wrote');

    expect(await store.getItem(SESSION_KEY)).toBe('what the client wrote');
  });
});
