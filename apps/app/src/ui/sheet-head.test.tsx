import { render, screen } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { completionPicker, type CompletionPicker } from '../day/completion';
import { taskOf } from '../day/season.test-helper';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { DayPickerSheet } from './day-picker';
import { marksUnder, styleOf, type Drawn } from './drawn.test-helper';
import { PickSheet } from './pick-sheet';

/**
 * The head two sheets share, and the row only one of them draws.
 *
 * The completion picker and the settings sheet open the same way: a title at the
 * step the system gives a sheet's head, and under it, where the list offers less
 * than the whole of something, one sentence saying where it stops. They drew
 * that pair twice until `SheetHead` in `./sheet` was lifted out of both, and
 * this is the half that says the drawing did not move when it was.
 *
 * The other half is what stays apart, and it is why folding the two sheets onto
 * one row was the wrong fix. A day in the completion picker is a fact: it states
 * a trailing date, it is ruled off from the day under it, and it carries no mark
 * at all, because none of these days is a standing answer. `PickRow`, which the
 * settings sheet draws, is the opposite of each of those three. So the three are
 * named here rather than left to a picture, and a fold onto `PickRow` fails this
 * file before it reaches a reviewer.
 */

/** The palette the sheets are drawn in. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw a sheet at all.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Both palettes, because the head's two inks are the half a light run cannot prove. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** A staking job whose window closed on the 10th, which is what makes it late. */
const LATE_JOB = taskOf({ id: 'job-stake', from: '2026-04-06', to: '2026-04-10' });

/** The day the gardener answers on, which is two days past the last row. */
const TODAY = '2026-04-12';

/** The hours the daily message can be sent at, cut to what one list needs. */
const HOURS = [7, 8, 9] as const;

/** What each of those is called. */
function hourLabel(hour: (typeof HOURS)[number]): string {
  return `${String(hour)}:00`;
}

/** What leaving the settings sheet keeps, in its own caller's words. */
const KEEP_THE_HOUR = 'Close without changing the hour';

/** What that sheet asks. */
const WHEN = 'When should the day’s message arrive?';

/** Where its list would stop, on the one case where it states a bound. */
const BACK_TO_SEVEN = 'Anything from seven in the morning.';

/**
 * Draws one surface in one palette.
 *
 * @param surface - What to draw.
 * @param scheme - The palette to draw it in.
 */
async function draw(surface: React.JSX.Element, scheme: ColorScheme): Promise<void> {
  palette.scheme = scheme;
  await render(<ThemeProvider>{surface}</ThemeProvider>);
}

/**
 * The control a row's label stands in.
 *
 * Found by walking up from the word rather than by counting levels, because the
 * two sheets nest their label at different depths and a count would quietly read
 * whichever box happened to sit there. The row is the first target above the
 * label, which is what a finger would press.
 *
 * @param label - The row's own word.
 * @returns The row.
 * @throws {Error} When nothing above that word is a target.
 */
function rowOf(label: string): Drawn {
  let node: Drawn | null = screen.getByText(label).parent;
  while (node !== null) {
    if (node.props['accessibilityRole'] === 'button') return node;
    node = node.parent;
  }
  throw new Error(`Nothing above the row called ${label} is a target.`);
}

/**
 * What a row announces about being the answer that stands.
 *
 * React Native fills `accessibilityState` in with a key per state whether or not
 * the component set one, so the object being there says nothing and the one key
 * has to be read. `PickRow` sets it to a boolean on every row of a list of
 * answers, which is exactly the difference this asks about.
 *
 * @param row - The row.
 * @returns The answer, or nothing where the row makes no such claim.
 */
function announcedAsStanding(row: Drawn): unknown {
  const state: unknown = row.props['accessibilityState'];
  if (state === null || typeof state !== 'object') return undefined;
  return (state as Record<string, unknown>)['selected'];
}

describe.each(SCHEMES)('the head a question sheet opens with, in %s', (scheme) => {
  it('draws the question at the step the system gives a sheet’s title', async () => {
    const picker = completionPicker(LATE_JOB, TODAY);
    await draw(
      <DayPickerSheet onDismiss={() => undefined} onPick={() => undefined} picker={picker} />,
      scheme,
    );

    // `displayHeader`, which the token document states for a sheet's title and
    // which `scenario-late-completion.html` draws this very question in.
    expect(styleOf(screen.getByText(picker.question))).toMatchObject({
      color: color('text.primary', scheme),
      fontFamily: DISPLAY_FONT_FAMILY,
      fontSize: tokens.type.scale.displayHeader.size,
      lineHeight: tokens.type.scale.displayHeader.lineHeight,
    });
  });

  it('states where the list stops in the quiet ink, and leaves 8dp over the first row', async () => {
    const picker = completionPicker(LATE_JOB, TODAY);
    await draw(
      <DayPickerSheet onDismiss={() => undefined} onPick={() => undefined} picker={picker} />,
      scheme,
    );

    expect(styleOf(screen.getByText(picker.boundary))).toMatchObject({
      color: color('text.secondary', scheme),
      fontSize: tokens.type.scale.bodyMedium.size,
      lineHeight: tokens.type.scale.bodyMedium.lineHeight,
      paddingBottom: tokens.space.xs,
    });
    // The gap belongs to the list rather than to the line above it, so the
    // title that has a sentence under it spends nothing of its own.
    expect(styleOf(screen.getByText(picker.question))['paddingBottom']).toBeUndefined();
  });

  it('gives the settings sheet the same title, drawn the same way', async () => {
    // Both at once rather than one after the other, so the two readings are of
    // one render and nothing between them could have moved.
    const picker = completionPicker(LATE_JOB, TODAY);
    await draw(
      <>
        <DayPickerSheet onDismiss={() => undefined} onPick={() => undefined} picker={picker} />
        <PickSheet
          boundary={BACK_TO_SEVEN}
          chosen={HOURS[0]}
          dismissLabel={KEEP_THE_HOUR}
          heading={WHEN}
          labelOf={hourLabel}
          onDismiss={() => undefined}
          onPick={() => undefined}
          options={HOURS}
        />
      </>,
      scheme,
    );

    // One head rather than two that agree today, which is the whole of what
    // lifting it out bought: a figure that moves moves on both sheets at once.
    expect(styleOf(screen.getByText(WHEN))).toStrictEqual(
      styleOf(screen.getByText(picker.question)),
    );
    expect(styleOf(screen.getByText(BACK_TO_SEVEN))).toStrictEqual(
      styleOf(screen.getByText(picker.boundary)),
    );
  });

  it('carries the 8dp itself where the list is the whole vocabulary', async () => {
    // A sheet that leaves nothing out has no sentence to explain, so the gap
    // over the first row falls to the title rather than going missing.
    await draw(
      <PickSheet
        chosen={HOURS[0]}
        dismissLabel={KEEP_THE_HOUR}
        heading={WHEN}
        labelOf={hourLabel}
        onDismiss={() => undefined}
        onPick={() => undefined}
        options={HOURS}
      />,
      scheme,
    );

    expect(styleOf(screen.getByText(WHEN))).toMatchObject({
      paddingBottom: tokens.space.xs,
    });
  });
});

/**
 * The late picker the row cases read, carrying the one claim all three rest on.
 *
 * A `for` over its rows asserts nothing whatever where there are none, so the
 * fixture is asked for its rows here rather than beside one of the loops: a
 * window or a backstop that stopped producing them fails every row case
 * outright instead of leaving three cases that check nothing and pass. More than
 * one row, because "every row" and "not only between two of them" are both
 * claims that need a second row before they mean anything.
 *
 * @returns The picker, proven to have rows for the sheet to draw.
 */
function aPickerWithRows(): CompletionPicker {
  const picker = completionPicker(LATE_JOB, TODAY);
  expect(picker.rows.length).toBeGreaterThan(1);
  return picker;
}

describe.each(SCHEMES)('the completion picker’s own row, in %s', (scheme) => {
  it('states the day’s date at the far end of every row', async () => {
    const picker = aPickerWithRows();
    await draw(
      <DayPickerSheet onDismiss={() => undefined} onPick={() => undefined} picker={picker} />,
      scheme,
    );

    for (const row of picker.rows) {
      expect(styleOf(screen.getByText(row.detail))).toMatchObject({
        color: color('text.muted', scheme),
        fontSize: tokens.type.scale.bodyMedium.size,
        textAlign: 'right',
      });
    }
  });

  it('rules a hairline under every row, and not only between two of them', async () => {
    const picker = aPickerWithRows();
    await draw(
      <DayPickerSheet onDismiss={() => undefined} onPick={() => undefined} picker={picker} />,
      scheme,
    );

    for (const row of picker.rows) {
      expect(styleOf(rowOf(row.label))).toMatchObject({
        borderBottomColor: color('border.hairline', scheme),
        borderBottomWidth: tokens.border.hairline,
      });
    }
  });

  it('marks none of them, because no day here is a standing answer', async () => {
    const picker = aPickerWithRows();
    await draw(
      <DayPickerSheet onDismiss={() => undefined} onPick={() => undefined} picker={picker} />,
      scheme,
    );

    for (const row of picker.rows) {
      const drawnRow = rowOf(row.label);
      expect(marksUnder(drawnRow)).toBe(0);
      // Nor is one announced: a list of days answers a question about when the
      // work happened, and none of its rows is a choice already made.
      expect(announcedAsStanding(drawnRow)).toBeUndefined();
      expect(styleOf(drawnRow)['backgroundColor']).toBeUndefined();
    }
  });
});
