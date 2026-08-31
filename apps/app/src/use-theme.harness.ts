import { type ColorScheme } from '@trellis/design-tokens';
import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';

import { resolveScheme, type AmbientOverride } from './ambient-scheme';
import { themeChoiceFrom, type ThemeChoice } from './theme-choice';
import { useTheme as realUseTheme, type ThemeHandle } from './use-theme.ts';

/**
 * The palette settings, with the palette itself switchable while the app runs.
 *
 * `metro.config.js` resolves this file in place of `use-theme.ts` when the
 * visual harness asks it to, and never otherwise.
 *
 * **It exists so that a surface is reached once and photographed twice.** The
 * browser route used to reach every screen a second time to photograph it in the
 * other palette: it cleared device storage, wrote the other theme, reloaded,
 * waited for the app to paint and pressed the same steps again. That is the same
 * screen twice, and across the catalogue it was a fifth of the whole run. The
 * real hook reads the stored choice once, in an effect with an empty dependency
 * list, so a theme written into storage underneath a running app changes nothing
 * and a reload was the only way to move it.
 *
 * **Nothing about a picture changes, which is the whole point.** The choice this
 * answers with is the same choice the harness seeds, so the You tab's theme row
 * still states `Light` in a light picture and `Dark` in a dark one, and every
 * check the shutter makes is still made once per palette. What goes is the
 * second reload, not a second check.
 *
 * **The real hook is still called and still owns everything else.** The stored
 * read, the ambient light subscription, both setters and `ready` are the app's
 * own, so the sensor rule is exercised exactly as it is on a phone and only the
 * answer is replaced. Where the harness has named no palette this returns the
 * real handle untouched, which is what a phone gets: the device route sets the
 * palette by pressing the You tab's own theme row, and nothing outside the app
 * can write the store `harness-device-storage.harness.ts` puts there.
 *
 * **The import above names its own file, and every stand-in does.** See
 * `namesItsOwnFile` in `metro.config.js` for why the rule is written against
 * the request rather than against the file that wrote it.
 */

/**
 * Where the harness names the palette to draw. Device storage, as the others are.
 *
 * Its own key rather than the app's `trellis.theme-choice.v1`, because that one
 * is the gardener's stored answer and the real hook owns it. The harness writes
 * both: this one is what a running app follows, and that one is what a reload
 * would land on.
 */
export const HARNESS_THEME_KEY = 'trellis.harness.theme.v1';

/**
 * The event the harness fires once it has written that key.
 *
 * A same-document write raises no `storage` event, so there has to be something
 * to say the mark moved. A window event rather than polling, because a poll is a
 * timer running for the whole life of a capture to catch two writes.
 */
export const HARNESS_THEME_EVENT = 'trellis.harness.theme';

/** Whatever the harness wrote, or null where it wrote nothing. */
type Asked = ThemeChoice | null;

/**
 * The palette the harness has named, or null.
 *
 * `localStorage` and not `AsyncStorage`, for the reason every other stand-in
 * reads it: the answer decides the first frame, and an asynchronous read would
 * draw the other palette first. On a phone the store is the one
 * `harness-device-storage.harness.ts` put there, and it holds no mark of this
 * kind, so this answers null and the real handle stands.
 *
 * @returns The named palette, or null.
 */
function markRead(): Asked {
  let stored: string | null = null;
  try {
    stored = globalThis.localStorage.getItem(HARNESS_THEME_KEY);
  } catch {
    return null;
  }
  return stored === null ? null : themeChoiceFrom(stored);
}

/** What a subscriber does to stop listening. */
type Unlisten = () => void;

/** A target that can be listened to, which a browser is and Hermes may not be. */
interface Listenable {
  readonly addEventListener?: (type: string, listener: () => void) => void;
  readonly removeEventListener?: (type: string, listener: () => void) => void;
}

/**
 * Follows the mark for as long as anything is reading it.
 *
 * @param onChange - Called each time the harness says the mark moved.
 * @returns The way to stop.
 */
function subscribe(onChange: () => void): Unlisten {
  const target = globalThis as Listenable;
  const add = target.addEventListener;
  const remove = target.removeEventListener;
  if (typeof add !== 'function' || typeof remove !== 'function') return () => undefined;
  add.call(globalThis, HARNESS_THEME_EVENT, onChange);
  return () => {
    remove.call(globalThis, HARNESS_THEME_EVENT, onChange);
  };
}

/**
 * Whatever the light had forced, read back off what the real hook answered.
 *
 * `resolveScheme` is the only thing between the two, and the override it takes
 * has one value: a palette that does not match the setting's own resolution is
 * the light rule having its say. Derived rather than assumed to be absent,
 * because a stand-in that quietly dropped the bright-light rule would draw a
 * dark picture of a screen the app would draw light.
 *
 * @param real - What the real hook answered.
 * @param systemScheme - What the phone's own appearance setting says.
 * @returns The override that produced it.
 */
function overrideBehind(real: ThemeHandle, systemScheme: ColorScheme): AmbientOverride {
  return real.scheme === resolveScheme(real.choice, systemScheme, null) ? null : 'light';
}

/**
 * The gardener's theme setting, the light around the phone, and the palette the
 * two of them come to.
 *
 * @returns The real handle, with the palette the harness named where it named one.
 */
export function useTheme(): ThemeHandle {
  const real = realUseTheme();
  const asked = useSyncExternalStore(subscribe, markRead, markRead);
  const systemScheme: ColorScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  if (asked === null) return real;
  return {
    ...real,
    choice: asked,
    scheme: resolveScheme(asked, systemScheme, overrideBehind(real, systemScheme)),
  };
}

export type { ThemeHandle } from './use-theme.ts';
