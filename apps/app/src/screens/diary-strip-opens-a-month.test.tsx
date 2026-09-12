import { fireEvent, render, screen } from '@testing-library/react-native';
import { forwardRef, useImperativeHandle, type ComponentType, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { type Season } from '../day/season';
import { METRIC, seasonOf } from '../day/season.test-helper';
import { bookChrome, type DiaryRow } from '../diary/book';
import { openMonthLabel } from '../diary/copy';
import type { DiaryHandle } from '../diary/use-diary';

/**
 * A month chip, pressed, and the book carried to the chapter it names.
 *
 * The captain met a strip that showed the next month and would not open it, and
 * this is the half no pure module can hold: `book.ts` says which months the strip
 * reaches and `copy.ts` says what the control is called, and neither can say that
 * pressing one really moves the lane.
 *
 * **It is a file of its own, and that is the runtime rather than the screen.**
 * `scrollTo` is a method React Native puts on a `ScrollView` instance rather than
 * on its prototype, so `vi.spyOn` finds nothing to attach to here and the lane
 * itself is stood in for instead. Under `vitest-native` a tree that has reached
 * that handle leaves nothing able to mount after it in the same file: the next
 * render answers with an empty tree, whichever order the tests are written in and
 * whether or not the tree is unmounted by hand. So the claim stands alone rather
 * than taking the rest of the strip's own file down with it, and
 * `diary-strip.test.tsx` is everything else the strip draws.
 */

/** Where a chapter heading came to rest in the lane, stated rather than laid out. */
const CHAPTER_AT = 120;

/** What the phone reserved, stated rather than measured. */
const NO_INSETS: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * The phone's own insets, stated rather than measured, for the reason the
 * account screen's own file gives: `vitest-native` replaces this module wholesale
 * and its hook answers from fixed state rather than from a provider.
 */
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: (): EdgeInsets => NO_INSETS,
}));

/**
 * The one export this file reads off React Native's own module.
 *
 * A namespace import of `react-native` is refused here, because the app's own
 * `Pressable` and its own width readings are what a surface may reach for, so
 * the shape is named rather than borrowed. Only the type is narrowed: the
 * factory still spreads every export the real module has.
 */
interface LaneModule {
  readonly ScrollView: ComponentType<{ readonly children?: ReactNode }>;
}

/** What the lane was asked to scroll to, which is the whole of what is recorded. */
const asked = vi.hoisted(() => [] as unknown[]);

/**
 * The lane, standing in for itself so that what the chip asks of it is readable.
 *
 * It draws the real `ScrollView` and adds the one method the handle carries, so
 * the rows under it are drawn exactly as the screen draws them.
 */
vi.mock('react-native', async (importOriginal) => {
  const actual = await importOriginal<LaneModule>();
  const Lane = forwardRef<unknown, { readonly children?: ReactNode }>((props, ref) => {
    useImperativeHandle(ref, () => ({
      scrollTo: (to: unknown): void => {
        asked.push(to);
      },
    }));
    return <actual.ScrollView>{props.children}</actual.ScrollView>;
  });
  Lane.displayName = 'ScrollView';
  return { ...actual, ScrollView: Lane };
});

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw the screen at all.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** The book's own store, which is device storage and the app's one clock. */
const useDiary = vi.hoisted(() => vi.fn<(units: unknown) => DiaryHandle>());
vi.mock('../diary/use-diary', () => ({ useDiary }));

const { DiaryScreen } = await import('./diary-screen');
const { ThemeProvider } = await import('../theme');

/** A season holding nothing at all, because the strip is read off the plan's months. */
function seasonOfDays(dates: readonly string[]): Season {
  return seasonOf(dates.map((date) => ({ date, released: [], held: [] })));
}

describe('a month chip', () => {
  it('scrolls the book to the chapter it opens', async () => {
    const chapter: DiaryRow = {
      kind: 'chapter',
      key: '2026-09',
      name: 'September',
      count: 'Nothing yet',
    };
    useDiary.mockReturnValue({
      chrome: bookChrome(seasonOfDays(['2026-07-30', '2026-08-11']), '2026-08-12'),
      rows: [chapter],
      notice: null,
      today: '2026-08-12',
      retry: (): void => undefined,
    });
    await render(
      <ThemeProvider>
        <DiaryScreen units={METRIC} />
      </ThemeProvider>,
    );
    // Where the heading came to rest, which is what the lane reports for itself
    // on a real device and what the chip scrolls to.
    await fireEvent(screen.getByText('September'), 'layout', {
      nativeEvent: { layout: { x: 0, y: CHAPTER_AT, width: 0, height: 0 } },
    });
    await fireEvent.press(screen.getByLabelText(openMonthLabel('September')));
    expect(asked).toEqual([{ y: CHAPTER_AT, animated: true }]);
  });
});
