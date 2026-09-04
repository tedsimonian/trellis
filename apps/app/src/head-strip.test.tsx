import { render, screen } from '@testing-library/react-native';
import { color, type ColorScheme } from '@trellis/design-tokens';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { describe, expect, it, vi } from 'vitest';

import App, { APP_FRAME_ID, HEAD_STRIP_ID } from './app';
import { TabShell } from './navigation';
import { ThemeProvider } from './theme';
import { drawn, flatten, styleOf } from './ui/drawn.test-helper';

/**
 * Who keeps the strip at the head of the glass, now that the rail runs the whole
 * height of it.
 *
 * The captain hit this on a wide screen on 17 August 2026: "the side bar
 * navigation does not reach all the way to the top. It has an approx 20px gap
 * from the top of the side nav to the top of the screen." The gap was the
 * design system's own 34dp status-bar strip, kept by the shell in `app.tsx` for
 * the whole app. That is right while every arrangement stacks under the strip
 * and wrong from `layout.bandMediumFrom`, where the bottom bar stands on its
 * leading edge: chrome on that edge is beside the strip rather than under it,
 * and a strip paid above the whole app is one the rail cannot get out of.
 *
 * **A pure module cannot hold this.** The rule is which view carries one number,
 * and the whole of the defect was the wrong view carrying it, which is the same
 * shape as the have-or-need mark on 2026-08-10: the table was right and the card
 * ignored it. So both halves are read off what the components actually produce.
 *
 * The two halves are asserted differently because they are drawn differently.
 * The frame and the surface inside it are views this app owns, so they are read
 * off the rendered tree. The content region beside the rail is React
 * Navigation's own view, and `sceneStyle` is the only place this app states what
 * it must be, so that option is read back off the real navigator; rendering it
 * for real would mount four screens to check one number.
 */

/** The palette, stated rather than resolved, so no sensor and no storage is read. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** What the phone reserved, which is nothing once both system bars are hidden. */
const device = vi.hoisted<{ insets: EdgeInsets }>(() => ({
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
}));

/** What the real navigator was configured with, recorded rather than rendered. */
const navigator = vi.hoisted<{ screenOptions: unknown }>(() => ({ screenOptions: null }));

/**
 * The phone's own insets, stated rather than measured.
 *
 * `vitest-native` replaces this module wholesale and its `useSafeAreaInsets`
 * answers from its own fixed state rather than from the context, so a provider
 * around the tree changes nothing. The provider is replaced along with the hook
 * because `safe-area.tsx` reaches for it and the mock is the whole module.
 */
vi.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }: { readonly children: React.ReactNode }) => children,
  useSafeAreaInsets: () => device.insets,
}));

vi.mock('./use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/**
 * The build's own environment, which is read out of the Expo manifest at import
 * time and is not there under a test runner. Nothing under test reads a value
 * from it; `env-contract.test.ts` is what holds the contract itself.
 */
vi.mock('./env', () => ({ env: {} }));

/**
 * The Supabase client, which reaches a network and pulls a URL polyfill that
 * `vitest-native` cannot load. Nothing under test writes or reads through it.
 */
vi.mock('./supabase', () => ({ supabase: {} }));

/** No session, which is the state that draws the sign-in surface and nothing else. */
vi.mock('./use-session', () => ({ useSession: () => ({ status: 'signed-out' }) }));

/**
 * Play Services, which a test runner has none of.
 *
 * Three exports, which are the three the tree under test really names:
 * `app.tsx` reads the first two and `navigation.tsx` hands the third to the
 * Account screen. The unbounded `signOut` stood here too until 5 September 2026,
 * and nothing had imported it since the wait bound moved inside
 * `google-auth.ts`; a key nobody reaches is a key nobody reads, which is how all
 * three of these came to state a shape that cannot occur.
 *
 * **The module is named as an `import` rather than as a path, and that is what
 * types the factory.** Vitest's own overload reads the module's exports off that
 * expression and holds the returned object to `Partial` of them, so a mock
 * answering the wrong shape fails the typecheck rather than handing `undefined`
 * to whatever reads the discriminant. Written as a path the factory is `any`,
 * which is how these three came to be discriminated on `status`: `useSession`
 * above really is, and this was mirrored from it. Vitest hoists this call and
 * never evaluates the import, so nothing about Play Services is loaded.
 */
vi.mock(import('./google-auth'), () => ({
  hasSignedInBefore: () => false,
  signInWithGoogle: () => Promise.resolve({ kind: 'signed-in' }),
  signOutWithinTheBudget: () => Promise.resolve({ kind: 'signed-out', note: null }),
}));

/**
 * A device location fix, which a test runner has none of. Onboarding asks for
 * one, and the module that does is reached from the navigator's own route table.
 */
vi.mock('expo-location', () => ({
  Accuracy: { Low: 1 },
  getCurrentPositionAsync: () => Promise.resolve({ coords: { latitude: 0, longitude: 0 } }),
  requestForegroundPermissionsAsync: () => Promise.resolve({ status: 'denied' }),
  reverseGeocodeAsync: () => Promise.resolve([]),
}));

/** Push registration, which is the platform's own permission dialog and draws nothing. */
vi.mock('./notify/use-push', () => ({ usePushRegistration: () => undefined }));

/**
 * The notification permission, which is `expo-notifications` and an `AppState`
 * subscription. The module cannot be loaded in this runner at all, which is why
 * `notify/use-push` is replaced beside it, and the You tab's daily-message row
 * draws this answer. `notify/permission-watch.test.ts` holds the rule.
 */
vi.mock('./notify/use-permission', () => ({
  useNotificationPermission: () => 'granted',
  refreshNotificationPermission: () => undefined,
}));

/** The system bars, which are the platform rather than a drawn surface. */
vi.mock('./system-bars', () => ({ SystemBars: () => null }));

/** The bundled faces, which are a file read and are proved in `bundled-fonts.test.tsx`. */
vi.mock('./bundled-fonts', () => ({
  BUNDLED_FONT_WAIT_ID: 'bundled-font-wait',
  BundledFontGate: ({ children }: { readonly children: React.ReactNode }) => children,
  GOOGLE_SANS_FAMILY: 'GoogleSans-Medium',
}));

/**
 * The navigator, replaced by something that records how it was configured.
 *
 * Only `createBottomTabNavigator` is replaced because it is the only value this
 * module exports that `navigation.tsx` uses; the rest of its imports are types
 * and are gone by the time anything runs.
 */
vi.mock('@react-navigation/bottom-tabs', () => ({
  createBottomTabNavigator: () => ({
    Navigator: ({ screenOptions }: { readonly screenOptions: unknown }) => {
      navigator.screenOptions = screenOptions;
      return null;
    },
    Screen: () => null,
  }),
}));

vi.mock('@react-navigation/native', () => ({
  NavigationContainer: ({ children }: { readonly children: React.ReactNode }) => children,
  useNavigation: () => ({ navigate: () => undefined }),
}));

/**
 * Every native stack, of which only the root one is walked into.
 *
 * `TabShell` is a root stack now, because the confirmation is presented over
 * the bar and the rail, so the tab navigator this test is about sits one screen
 * inside it. The screen carrying the tabs is therefore rendered and every other
 * screen is left alone: a stack registered inside a tab would otherwise pull
 * the whole app in behind it, and this test is about one navigator's options.
 */
vi.mock('@react-navigation/native-stack', () => ({
  createNativeStackNavigator: () => ({
    Navigator: ({ children }: { readonly children: React.ReactNode }) => children,
    Screen: ({
      name,
      component: Screen,
    }: {
      readonly name: string;
      readonly component: () => React.JSX.Element;
    }) => (name === ROOT_TABS_ROUTE ? <Screen /> : null),
  }),
}));

/** What the root stack calls the screen the four destinations are on. */
const ROOT_TABS_ROUTE = 'Tabs';

/**
 * The strip the design system draws every screen under, in dp.
 *
 * `.statusbar` in `ds-shared.css` is `height: 34px`. Restated here rather than
 * imported, for the reason `ui/screen-edges.test.tsx` restates it: the modules
 * under test are what must agree with the design system, and a test that read
 * the same constant would agree with itself.
 */
const STATUS_BAR_STRIP = 34;

/** Both palettes, because the surface that keeps the strip also paints it. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

describe.each(SCHEMES)('in the %s palette', (scheme) => {
  it('the app’s own frame keeps nothing clear of the top of the glass', async () => {
    palette.scheme = scheme;
    await render(<App />);

    const frame = styleOf(drawn(screen.getByTestId(APP_FRAME_ID), 'app frame'));

    // Undefined rather than nought: the frame states no top padding at all, so
    // a rail inside it starts where the window does. Anything here is the gap
    // the captain measured.
    expect(frame['paddingTop']).toBeUndefined();
  });

  it('the surface the four destinations are not beside keeps the strip itself', async () => {
    palette.scheme = scheme;
    await render(<App />);

    const strip = styleOf(drawn(screen.getByTestId(HEAD_STRIP_ID), 'head strip'));

    expect(strip['paddingTop']).toBe(STATUS_BAR_STRIP);
    expect(strip['backgroundColor']).toBe(color('bg.canvas', scheme));
  });

  it('the content region beside the rail keeps the strip in the shell’s place', async () => {
    palette.scheme = scheme;
    navigator.screenOptions = null;
    await render(
      <ThemeProvider>
        <TabShell />
      </ThemeProvider>,
    );

    const options = navigator.screenOptions as { readonly sceneStyle?: unknown } | null;
    if (options === null) throw new Error('The tab navigator was never configured.');
    const sceneStyle = flatten(options.sceneStyle);

    expect(sceneStyle['paddingTop']).toBe(STATUS_BAR_STRIP);
    // The canvas, because the strip is the one part of this region no screen
    // paints over and React Navigation's own default theme paints a grey there
    // that is in neither palette.
    expect(sceneStyle['backgroundColor']).toBe(color('bg.canvas', scheme));
  });
});
