import { render, screen } from '@testing-library/react-native';
import type React from 'react';
import { Platform, Text, type PlatformOSType } from 'react-native';
import { describe, expect, it, vi } from 'vitest';

import type { BuildIdentity } from './build-identity';
import { buildIdentityOn, readBuildIdentity } from './read-build-identity.harness';
import { permissionAsked, useNotificationPermission } from './notify/use-permission.harness';
import { pinnedSafeAreaOn, SafeArea } from './safe-area.harness';
import { reducedMotionOn, useReducedMotion } from './use-reduced-motion.harness';
import { reachAsked, readReach, writeReach } from './you/reach-account.harness';
import { wants, type Reach } from './you/reach';

/**
 * The stand-ins that must delegate on a phone, and the platform condition that
 * makes them.
 *
 * Most of the visual harness's stand-ins ask device storage which state to draw
 * and fall through to the real module where it says nothing, which is right on
 * either platform. **The ones gathered here answer for a browser outright, and
 * every one of them that carried no platform condition made a device picture
 * less true rather than more**: two carried none at all, and two answered out of
 * their own `catch`, which on Hermes is the only branch that ever ran because
 * there is no `globalThis.localStorage` for the `try` to reach.
 *
 * So each of them reads the platform as well. This suite is that condition, at
 * both platforms, plus the claim that matters more than either: on the platform
 * it really runs on, which is Android, the real module is what answers. Every
 * real module is replaced here, so what is proved is which module the question
 * reaches rather than the reading behind it.
 *
 * It is a drawn test because every one of these files imports React Native for
 * `Platform`, and the pure suite has none. Platform wiring is the case
 * `AGENTS.md` names for earning a place here.
 */

/** The build a phone would answer with, which is none of the harness's figures. */
const PHONE_BUILD: BuildIdentity = { version: '4.1.2', versionCode: '412', commit: 'c0ffee' };

/** What the account would answer with, which is neither of the two named states. */
const ACCOUNT_HOLDS: Reach = { answers: { daily_message: false }, hourLocal: 19 };

/** What a phone would say about being allowed to reach it. */
const PHONE_PERMISSION = 'denied';

/** What a phone would say about movement, which is the opposite of the browser's answer. */
const PHONE_WANTS_MOVEMENT = false;

/** How the two answers about movement are told apart in a drawn tree. */
const STILL = 'still';
const MOVING = 'moving';

/** How the app's own safe-area provider is found in a drawn tree. */
const REAL_SAFE_AREA = 'real-safe-area';

/** What the real write was handed, so a swallowed one can be told from a passed-on one. */
const written = vi.hoisted<{ reach: Reach | null }>(() => ({ reach: null }));

/**
 * Every real module the stand-ins here delegate to, replaced.
 *
 * Replaced rather than run, for two reasons. Each of them reaches a platform
 * this runner does not have, and one reaches the Supabase client, which reads
 * the Expo manifest at module load and refuses a build without one. What is
 * under test is which module answers, and a stand-in that hands the question on
 * has answered it.
 */
vi.mock('./read-build-identity.ts', () => ({ readBuildIdentity: () => PHONE_BUILD }));

/**
 * The app's own safe-area provider, named so a rendered tree can be asked which
 * one it got.
 *
 * `vitest-native` replaces `react-native-safe-area-context` wholesale and its
 * `useSafeAreaInsets` answers from the preset's own fixed state, so the two
 * contexts the browser branch fills cannot be read back off the tree. What can
 * be read back is which component drew, which is the whole of the claim.
 */
vi.mock('./safe-area.tsx', () => ({
  SafeArea: ({ children }: { readonly children: React.ReactNode }) => (
    <Text testID={REAL_SAFE_AREA}>{children}</Text>
  ),
}));

vi.mock('./notify/use-permission.ts', () => ({
  useNotificationPermission: () => PHONE_PERMISSION,
  refreshNotificationPermission: () => undefined,
}));

vi.mock('./use-reduced-motion.ts', () => ({ useReducedMotion: () => PHONE_WANTS_MOVEMENT }));

vi.mock('./you/reach-account.ts', () => ({
  readReach: () => Promise.resolve(ACCOUNT_HOLDS),
  writeReach: (reach: Reach) => {
    written.reach = reach;
    return Promise.resolve();
  },
}));

/** The platform this suite runs on, which `vitest.config.ts` pins to Android. */
const RUNNING_ON: PlatformOSType = 'android';

/** The platform the harness was written for, and the only one that cannot measure. */
const BROWSER: PlatformOSType = 'web';

/** The status bar the design system's own frame reserves, in dp. */
const DRAWN_STATUS_BAR = 34;

/** The gesture pill the same frame reserves, in dp. */
const DRAWN_HOME_BAR = 24;

/** How long a commit is, at the full length the reader hands on. */
const COMMIT_LENGTH = 40;

/** The hour a fresh account is reached at, which `NOTIFICATION_POLICY` states. */
const DEFAULT_HOUR = 7;

describe('the safe area', () => {
  it('states the drawing it is being compared against in a browser', () => {
    const pinned = pinnedSafeAreaOn(BROWSER);

    // A browser measures neither edge, so a capture without these is a picture
    // of an app that was told the phone reserved nothing.
    expect(pinned?.insets.top).toBe(DRAWN_STATUS_BAR);
    expect(pinned?.insets.bottom).toBe(DRAWN_HOME_BAR);
    expect(pinned?.frame.height).toBeGreaterThan(0);
  });

  it('leaves a phone to state its own', () => {
    expect(pinnedSafeAreaOn(RUNNING_ON)).toBeNull();
  });

  it("draws the app's own provider on the platform it is running on", async () => {
    await render(
      <SafeArea>
        <Text>a garden</Text>
      </SafeArea>,
    );

    expect(screen.getByTestId(REAL_SAFE_AREA)).toBeTruthy();
  });
});

describe('the build identity', () => {
  it('draws figures nobody can read as a fact in a browser', () => {
    const identity = buildIdentityOn(BROWSER);

    expect(identity.version).toBe('0.0.0');
    expect(identity.versionCode).toBe('0');
    expect(identity.commit).toBe('0'.repeat(COMMIT_LENGTH));
  });

  it('reads the phone on a phone', () => {
    expect(buildIdentityOn(RUNNING_ON)).toStrictEqual(PHONE_BUILD);
  });

  it('is what the app asks for on the platform it is running on', () => {
    expect(Platform.OS).toBe(RUNNING_ON);
    expect(readBuildIdentity()).toStrictEqual(PHONE_BUILD);
  });
});

describe('the notification permission', () => {
  it('answers the resting state in a browser, which cannot be asked', () => {
    expect(permissionAsked(BROWSER, null)).toBe('granted');
  });

  it('asks a phone on a phone', () => {
    expect(permissionAsked(RUNNING_ON, null)).toBeNull();
  });

  it('answers a named state on either platform', () => {
    expect(permissionAsked(BROWSER, 'off')).toBe('denied');
    expect(permissionAsked(RUNNING_ON, 'off')).toBe('denied');
  });

  it('is the platform that answers where nothing named a state', async () => {
    const Row = (): React.JSX.Element => <Text>{useNotificationPermission()}</Text>;
    await render(<Row />);

    expect(screen.getByText(PHONE_PERMISSION)).toBeTruthy();
  });
});

describe('the answer about movement', () => {
  it('asks for none in a browser, because a picture is a still frame', () => {
    // The browser is about to be photographed, so it wants the end state of
    // every animation whatever the machine underneath it says.
    expect(reducedMotionOn(BROWSER, false)).toBe(true);
  });

  it('takes a phone at its word, either way', () => {
    // Reduced motion is a real accessibility answer, so overwriting it here
    // would be a stand-in drawing a phone that nobody has.
    expect(reducedMotionOn(RUNNING_ON, false)).toBe(false);
    expect(reducedMotionOn(RUNNING_ON, true)).toBe(true);
  });

  it('is the platform that answers on the platform it is running on', async () => {
    const Row = (): React.JSX.Element => <Text>{useReducedMotion() ? STILL : MOVING}</Text>;
    await render(<Row />);

    expect(screen.getByText(MOVING)).toBeTruthy();
  });
});

describe('the reach setting', () => {
  it('answers the account default in a browser, whose session is a stub', () => {
    expect(reachAsked(BROWSER, null)).toStrictEqual({ answers: {}, hourLocal: DEFAULT_HOUR });
  });

  it('reads the account on a phone', () => {
    expect(reachAsked(RUNNING_ON, null)).toBeNull();
  });

  it('answers a named state on either platform', () => {
    // The two named states are read through the domain's own reading of a
    // stored answer, because a kind nobody has answered is an absent row rather
    // than a false one and the harness may not spell that out a second way.
    expect(wants(reachAsked(BROWSER, 'off') ?? ACCOUNT_HOLDS, 'daily_message')).toBe(false);
    expect(wants(reachAsked(RUNNING_ON, 'off') ?? ACCOUNT_HOLDS, 'daily_message')).toBe(false);
    expect(wants(reachAsked(RUNNING_ON, 'on') ?? ACCOUNT_HOLDS, 'daily_message')).toBe(true);
  });

  it('reads and writes the real account where nothing named a state', async () => {
    expect(await readReach()).toStrictEqual(ACCOUNT_HOLDS);

    await writeReach(ACCOUNT_HOLDS);

    // A write that reached the account rather than being swallowed, which is
    // what a phone owes: the answer lives on the account and the server is what
    // sends, so a preference the phone kept to itself turns nothing off.
    expect(written.reach).toStrictEqual(ACCOUNT_HOLDS);
  });
});
