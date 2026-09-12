import { render, screen, within } from '@testing-library/react-native';
import { Text } from 'react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';
import { describe, expect, it, vi } from 'vitest';

import { CALL_IT_THAT } from '../garden/copy';
import type { NameRow } from '../garden/naming';
import { NamingScreen } from '../screens/naming-screen';
import { ThemeProvider } from '../theme';
import {
  KEYBOARD_COVERS,
  KEYBOARD_TOP,
  layOutTheColumn,
  PHONE_HEIGHT,
  theKeyboard,
  whatTheColumnGaveUp,
} from './keyboard.test-helper';
import { ONBOARDING_COLUMN_ID, ONBOARDING_PAGE_ID, OnboardingFrame } from './onboarding';
import { PUSHED_SCREEN_COLUMN_ID } from './pushed-screen';
import { TextField } from './text-field';

/**
 * What a field gives up to the keyboard, on the two frames that draw one.
 *
 * The claim is arithmetic rather than appearance, and it is the same claim on
 * both: **the room given up is exactly the part of the column the keyboard
 * stands over, and it comes back whole.** That is what the captain's intent
 * rests on, because a lift short of the overlap leaves the control behind the
 * keyboard and a lift past it pushes the question off the top of the screen.
 *
 * **What can be proved here and what cannot.** This drives React Native's own
 * keyboard events through the real `KeyboardAvoidingView` the frames draw, so
 * the arithmetic, the composition against each frame's own padding and the
 * return to nought are all measured. Whether an Android phone really reports
 * those events for an edge-to-edge window, and therefore whether the control is
 * on the glass in a gardener's hand, only a real phone can confirm.
 *
 * The onboarding frame is the one with a second question to answer, because its
 * page keeps the phone's own strip where no control is pinned: the lift is
 * composed after the style the column is given, so a column carrying that strip
 * would have it wiped to nought while the keyboard was down. Both halves are
 * read here.
 */

/** What the phone reserves for its own navigation, swapped per test. */
const device = vi.hoisted<{ insets: EdgeInsets }>(() => ({
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
}));

/**
 * The phone's own insets, stated rather than measured.
 *
 * `vitest-native` replaces this module wholesale and its `useSafeAreaInsets`
 * answers from its own fixed state rather than from the context, so a provider
 * around the tree changes nothing. Replacing the hook is the only way a test can
 * say what the device reserved, and the strip it reserved is exactly what the
 * onboarding page owes it.
 */
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => device.insets,
}));

/**
 * The theme, stated rather than resolved, so no sensor and no storage is read.
 *
 * `ThemeProvider` reaches the ambient light sensor through `use-theme`, and that
 * module's own chain loads the Expo runtime, which this runner cannot. Nothing
 * about a lift depends on which palette is drawn, so the answer is stated.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** What the phone reserves at the foot, on the one test that needs a strip. */
const NAVIGATION_STRIP = 48;

/** The thing being named, which the naming screen needs one of. */
const ROW: NameRow = {
  target: { thing: 'space', spaceId: 'space-1' },
  label: 'Back beds',
  caption: 'What you call it',
  hint: 'Change what you call it',
  question: 'What do you want to call this bed?',
};

/**
 * Draws the naming screen, which is the surface the captain's intent is about.
 *
 * @returns Nothing.
 */
async function theNamingScreen(): Promise<void> {
  await render(
    <ThemeProvider>
      <NamingScreen onBack={() => undefined} onName={() => undefined} row={ROW} />
    </ThemeProvider>,
  );
}

/**
 * Draws the onboarding frame around a field, with or without a pinned control.
 *
 * @param foot - What is pinned under the stage, or null for a screen that pins
 *        nothing and so owes the phone its own strip.
 * @returns Nothing.
 */
async function theOnboardingFrame(foot: React.ReactNode = null): Promise<void> {
  await render(
    <ThemeProvider>
      <OnboardingFrame count="1 of 6" foot={foot} onBack={() => undefined} progress={0.5}>
        <TextField
          label={ROW.question}
          onChange={() => undefined}
          onSubmit={() => undefined}
          value=""
        />
      </OnboardingFrame>
    </ThemeProvider>,
  );
}

/** What the onboarding page is keeping for the phone, in dp. */
function whatThePageKept(): number {
  return whatTheColumnGaveUp(ONBOARDING_PAGE_ID);
}

describe('a column that holds itself clear of the keyboard', () => {
  it('gives up exactly what the keyboard covers on the naming screen, and gives it back', async () => {
    device.insets = { top: 0, left: 0, right: 0, bottom: 0 };
    await theNamingScreen();
    await layOutTheColumn(PUSHED_SCREEN_COLUMN_ID);

    expect(whatTheColumnGaveUp(PUSHED_SCREEN_COLUMN_ID)).toBe(0);

    await theKeyboard('keyboardDidShow');

    expect(whatTheColumnGaveUp(PUSHED_SCREEN_COLUMN_ID)).toBe(KEYBOARD_COVERS);

    await theKeyboard('keyboardDidHide');

    expect(whatTheColumnGaveUp(PUSHED_SCREEN_COLUMN_ID)).toBe(0);
  });

  it('lifts the whole naming column, so the field and the control under it both move', async () => {
    // The room is given up by the column rather than by the field, which is
    // what keeps the pinned control clear as well: on this screen it is the
    // control the keyboard reaches first. So both are read back out of the
    // column that carried the lift rather than off the screen, where a field
    // left behind the keyboard would be found just as readily.
    device.insets = { top: 0, left: 0, right: 0, bottom: 0 };
    await theNamingScreen();
    await layOutTheColumn(PUSHED_SCREEN_COLUMN_ID);
    await theKeyboard('keyboardDidShow');
    const column = within(screen.getByTestId(PUSHED_SCREEN_COLUMN_ID));

    expect(whatTheColumnGaveUp(PUSHED_SCREEN_COLUMN_ID)).toBe(KEYBOARD_COVERS);
    expect(column.getByLabelText(ROW.question)).toBeTruthy();
    expect(column.getByText(CALL_IT_THAT)).toBeTruthy();
  });

  it('gives up exactly what the keyboard covers on an onboarding screen that pins a control', async () => {
    device.insets = { top: 0, left: 0, right: 0, bottom: 0 };
    await theOnboardingFrame(<Text>Next</Text>);
    await layOutTheColumn(ONBOARDING_COLUMN_ID);

    expect(whatTheColumnGaveUp(ONBOARDING_COLUMN_ID)).toBe(0);

    await theKeyboard('keyboardDidShow');

    expect(whatTheColumnGaveUp(ONBOARDING_COLUMN_ID)).toBe(KEYBOARD_COVERS);

    await theKeyboard('keyboardDidHide');

    expect(whatTheColumnGaveUp(ONBOARDING_COLUMN_ID)).toBe(0);
  });

  it('lifts an onboarding screen by its own overlap and never spends the strip the page keeps', async () => {
    // The page keeps the phone's own navigation strip where no control is
    // pinned, so the column stops short of the glass by exactly that, and what
    // the keyboard stands over is that much less than the keyboard's height.
    // The page's own padding is read either side of the keyboard, because a
    // column carrying it would have had it composed away to nought.
    device.insets = { top: 0, left: 0, right: 0, bottom: NAVIGATION_STRIP };
    await theOnboardingFrame();
    await layOutTheColumn(ONBOARDING_COLUMN_ID, PHONE_HEIGHT - NAVIGATION_STRIP);

    expect(whatThePageKept()).toBe(NAVIGATION_STRIP);
    expect(whatTheColumnGaveUp(ONBOARDING_COLUMN_ID)).toBe(0);

    await theKeyboard('keyboardDidShow');

    expect(whatTheColumnGaveUp(ONBOARDING_COLUMN_ID)).toBe(
      PHONE_HEIGHT - NAVIGATION_STRIP - KEYBOARD_TOP,
    );
    expect(whatThePageKept()).toBe(NAVIGATION_STRIP);

    await theKeyboard('keyboardDidHide');

    expect(whatTheColumnGaveUp(ONBOARDING_COLUMN_ID)).toBe(0);
    expect(whatThePageKept()).toBe(NAVIGATION_STRIP);
  });
});
