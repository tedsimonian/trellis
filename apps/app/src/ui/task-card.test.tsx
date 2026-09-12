import { render, screen, userEvent } from '@testing-library/react-native';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { URGENCY_VALUES, type Urgency } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { statusKicker } from '../day/card';
import { confirmationOf, type ConfirmationDegree } from '../day/confirmation';
import { METRIC, candidateOf, seasonOf, taskOf } from '../day/season.test-helper';
import { windowBar } from '../day/window';
import { DISPLAY_FONT_FAMILY, ThemeProvider } from '../theme';
import { drawn, holdDown, styleOf } from './drawn.test-helper';
import { TaskCard, type TaskCardSurface } from './task-card';

/**
 * The task card's headline, proved to be set at the one step its surface names,
 * whichever urgency the job carries.
 *
 * Two surfaces and two steps, which is the captain's answer of 2026-08-11,
 * decision `job-headline-family`. On the day one job is shown at a time and the
 * headline is the narrative subject of the screen, so it takes the serif
 * `displayStage`. In a list it is one instruction among several and stays in the
 * text family at `titleLarge`. The nine screen cards draw the day's headline in
 * the serif and always did; the answer is what made the token document agree
 * with them.
 *
 * `actionTitle` is the action moment, which is a whole screen asking for one
 * thing and is not a surface this slice draws. On 2026-08-10 the card set
 * urgency 5 at that step, so the one job most likely to be on the screen was the
 * one drawn largest of all.
 *
 * Urgency is still visible on the card. It is the rule colour, and the system is
 * explicit that kind and urgency are the same axis, so nothing here should tell
 * one urgency from another by size.
 */

/** The palette the card is drawn in. Type is the same in both, so one is enough. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is device storage and the light sensor, and both are proved
 * elsewhere. Replacing it is what lets this file draw a card at all.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** The instant the day is drawn at, which is inside every window below. */
const AT = new Date('2026-08-10T09:00:00.000Z');

/**
 * Draws one job's card on the surface asked for.
 *
 * @param urgency - The urgency the engine released the job at.
 * @param surface - Which surface the card is drawn on.
 * @returns The headline the card drew.
 */
async function headlineOf(
  urgency: Urgency,
  surface: TaskCardSurface,
): Promise<ReturnType<typeof screen.getByText>> {
  const task = taskOf({
    id: `job-${String(urgency)}`,
    from: '2026-08-09',
    to: '2026-08-16',
    urgency,
  });
  await render(
    <ThemeProvider>
      <TaskCard at={AT} surface={surface} task={task} units={METRIC} />
    </ThemeProvider>,
  );
  return screen.getByText(task.headline);
}

/** The step the answer gives the day, where one job is the whole screen. */
const ON_THE_DAY = tokens.type.scale.displayStage;

/** The step it gives a card in a list, which is the one the card always had. */
const ELSEWHERE = tokens.type.scale.titleLarge;

describe('how large the task card sets its headline', () => {
  it.each(URGENCY_VALUES)('sets urgency %i at the step the day takes', async (urgency) => {
    const style = styleOf(await headlineOf(urgency, 'day'));

    expect(style).toMatchObject({
      fontFamily: DISPLAY_FONT_FAMILY,
      fontSize: ON_THE_DAY.size,
      fontWeight: ON_THE_DAY.weight,
      lineHeight: ON_THE_DAY.lineHeight,
    });
  });

  it.each(URGENCY_VALUES)('sets urgency %i at the step a list takes', async (urgency) => {
    const style = styleOf(await headlineOf(urgency, 'elsewhere'));

    expect(style).toMatchObject({
      fontSize: ELSEWHERE.size,
      fontWeight: ELSEWHERE.weight,
      lineHeight: ELSEWHERE.lineHeight,
    });
  });

  it('leaves a card in a list to the platform sans, which is where the split is', async () => {
    const style = styleOf(await headlineOf(3, 'elsewhere'));

    expect(style['fontFamily']).toBeUndefined();
  });

  it('never reaches the action moment, which is a screen and not a card', async () => {
    // Urgency 5 is the one that used to. It is irreversible loss inside a day,
    // and the system answers that with the rule colour and an inline action
    // rather than with a headline heavier than every other card's. The day's own
    // step shares the action moment's 28, so what tells them apart is the family
    // and the weight rather than the size.
    const style = styleOf(await headlineOf(5, 'day'));

    expect(style['fontWeight']).not.toBe(tokens.type.scale.actionTitle.weight);
  });
});

/** One job, on the day it is drawn. */
const A_JOB = taskOf({ id: 'a-job', from: '2026-08-09', to: '2026-08-16', urgency: 3 });

/**
 * Draws one card in the theme, which is what every case below needs first.
 *
 * The card is passed in whole rather than assembled here, because the prop under
 * test is optional and `exactOptionalPropertyTypes` is on: passing `undefined`
 * for it is a different thing from leaving it out, and leaving it out is exactly
 * what these cases are about.
 *
 * @param card - The card to draw.
 */
async function drawCard(card: React.JSX.Element): Promise<void> {
  await render(<ThemeProvider>{card}</ThemeProvider>);
}

describe('where the task card leads', () => {
  it('is not a target when nothing was given, which is what every screen draws today', async () => {
    // The whole discipline of the change that added `onPress`: a caller that
    // passes none sees the card it saw before, and a screen reader is not told
    // there is a button where there is nothing to press.
    await drawCard(<TaskCard at={AT} task={A_JOB} units={METRIC} />);

    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText(A_JOB.headline)).toBeTruthy();
  });

  it('becomes a target when a destination was given', async () => {
    const pressed = vi.fn();
    await drawCard(<TaskCard at={AT} onPress={pressed} task={A_JOB} units={METRIC} />);

    await userEvent.press(screen.getByRole('button'));

    expect(pressed).toHaveBeenCalledTimes(1);
  });

  it('keeps the card it always was, rule colour and all', async () => {
    await drawCard(<TaskCard at={AT} onPress={() => undefined} task={A_JOB} units={METRIC} />);

    expect(styleOf(screen.getByRole('button'))).toMatchObject({
      backgroundColor: color('bg.raised', 'light'),
      borderLeftWidth: tokens.border.heavy,
      borderRadius: tokens.radius.md,
    });
  });

  it('steps down the ink ramp when it is held rather than fading', async () => {
    await drawCard(<TaskCard at={AT} onPress={() => undefined} task={A_JOB} units={METRIC} />);

    await holdDown(screen.getByRole('button'));

    expect(styleOf(screen.getByRole('button'))['backgroundColor']).toBe(
      color('bg.sunken', 'light'),
    );
  });
});

describe('the status kicker over the headline', () => {
  it('says when the job runs out, above the headline, on the day', async () => {
    await drawCard(<TaskCard at={AT} surface="day" task={A_JOB} units={METRIC} />);

    expect(screen.getByText(statusKicker(A_JOB, AT).phrase)).toBeTruthy();
  });

  it('says nothing on a card in a list, which has the window bar and no room', async () => {
    await drawCard(<TaskCard at={AT} surface="elsewhere" task={A_JOB} units={METRIC} />);

    expect(screen.queryByText(statusKicker(A_JOB, AT).phrase)).toBeNull();
  });

  it('starts on the headline own left edge rather than indented from it', async () => {
    // The captain's correction of 2026-08-11. The kicker sits in the card's one
    // padded column with the headline, and neither it nor the line inside it
    // adds a horizontal inset of its own, so the glyph's box and the first
    // letter of the headline share an edge.
    await drawCard(<TaskCard at={AT} surface="day" task={A_JOB} units={METRIC} />);

    const kicker = drawn(screen.getByText(statusKicker(A_JOB, AT).phrase).parent, 'status line');
    const wrapper = drawn(kicker.parent, 'kicker wrapper');

    for (const style of [styleOf(kicker), styleOf(wrapper)]) {
      expect(style['paddingLeft']).toBeUndefined();
      expect(style['paddingHorizontal']).toBeUndefined();
      expect(style['marginLeft']).toBeUndefined();
    }
  });

  it('drops the overdue sentence the list card carries, because the kicker says it', async () => {
    // One statement about how late a job is, not two. In a list the sentence
    // stands where the window bar would be; on the day the kicker has already
    // said it above the headline.
    const late = taskOf({ id: 'job-late', from: '2026-08-01', to: '2026-08-08', urgency: 3 });

    await drawCard(<TaskCard at={AT} surface="day" task={late} units={METRIC} />);
    const onTheDay = screen.queryAllByText(statusKicker(late, AT).phrase);

    expect(onTheDay).toHaveLength(1);
  });
});

describe('one statement about how long is left', () => {
  it('drops the bar legend where the kicker above it says the same sentence', async () => {
    // The last day of a window, where both lines read "Today is the last day".
    const closing = taskOf({ id: 'job-closing', from: '2026-08-09', to: '2026-08-11' });

    await drawCard(<TaskCard at={AT} surface="day" task={closing} units={METRIC} />);

    expect(screen.getAllByText(statusKicker(closing, AT).phrase)).toHaveLength(1);
  });

  it('keeps both where they say different things', async () => {
    await drawCard(<TaskCard at={AT} surface="day" task={A_JOB} units={METRIC} />);

    const bar = windowBar(A_JOB, AT);
    expect(bar).not.toBeNull();
    expect(screen.getByText(bar?.sentence ?? '')).toBeTruthy();
    expect(statusKicker(A_JOB, AT).phrase).not.toBe(bar?.sentence);
  });

  it('keeps the bar legend in a list, which draws no kicker at all', async () => {
    const closing = taskOf({ id: 'job-closing', from: '2026-08-09', to: '2026-08-11' });

    await drawCard(<TaskCard at={AT} surface="elsewhere" task={closing} units={METRIC} />);

    expect(screen.getByText(windowBar(closing, AT)?.sentence ?? '')).toBeTruthy();
  });
});

/**
 * The question, and the job it asks about.
 *
 * The degrees below are the ones the app really draws rather than a pair written
 * here, because what is under test is the card obeying `day/confirmation.ts` and
 * a second list of answers would let the two drift.
 */
const MISSED = { id: 'job-missed', from: '2026-08-01', to: '2026-08-04' } as const;
const QUESTION = {
  id: 'job-question',
  from: '2026-08-09',
  to: '2026-08-16',
  asksAbout: MISSED.id,
} as const;

/** The season holding both, which is what resolves the question's subject. */
const SEASON = seasonOf([
  { date: '2026-08-01', released: [candidateOf(MISSED)] },
  { date: '2026-08-09', released: [candidateOf(QUESTION)] },
]);

/** The two answers, exactly as the day decided them. */
const DEGREES: readonly ConfirmationDegree[] =
  confirmationOf(taskOf(QUESTION), SEASON, METRIC)?.degrees ?? [];

/**
 * A question card and an ordinary one must not look alike.
 *
 * `card.ts` decides the hue and the glyph and is covered by ordinary tests, but
 * nothing in a pure module can say whether the card obeyed it, and this is the
 * shape the design system is explicit about: a dashed boundary in place of the
 * solid card and its status rule, and no window bar at all. That is the same
 * reason `garden/container-spec-card.test.tsx` exists, and it is the only reason
 * a drawn test earns its place here.
 */
/**
 * The outer box of one card, from a render of its own.
 *
 * Scoped to the render rather than to the screen, because two cards are compared
 * in one case and the global screen only ever names the last tree drawn. Both
 * are left standing for the setup file to clear.
 *
 * @param card - The card to draw.
 * @param headline - The headline it writes, which is what locates the box.
 * @returns Every style the card put on its own outermost view.
 */
async function boxOf(card: React.JSX.Element, headline: string): Promise<Record<string, unknown>> {
  const view = await render(<ThemeProvider>{card}</ThemeProvider>);
  return styleOf(drawn(view.getByText(headline).parent, 'card'));
}

describe('the card a question is drawn as', () => {
  it('draws every answer the day decided on, and no other control', async () => {
    await drawCard(
      <TaskCard at={AT} degrees={DEGREES} surface="day" task={taskOf(QUESTION)} units={METRIC} />,
    );

    expect(screen.getAllByRole('button')).toHaveLength(DEGREES.length);
    for (const degree of DEGREES) {
      expect(screen.getByText(degree.label)).toBeTruthy();
    }
  });

  it('hands the day back the degree that was pressed, not the words on it', async () => {
    const answered = vi.fn();
    const [first] = DEGREES;
    if (first === undefined) throw new Error('The day decided on no answers at all.');
    await drawCard(
      <TaskCard
        at={AT}
        degrees={DEGREES}
        onAnswer={answered}
        surface="day"
        task={taskOf(QUESTION)}
        units={METRIC}
      />,
    );

    await userEvent.press(screen.getByText(first.label));

    expect(answered).toHaveBeenCalledWith(first);
  });

  it.each(['light', 'dark'] as const)(
    'is told apart from a job by its boundary and not by a colour, in %s',
    async (scheme) => {
      palette.scheme = scheme;
      const question = await boxOf(
        <TaskCard at={AT} degrees={DEGREES} surface="day" task={taskOf(QUESTION)} units={METRIC} />,
        taskOf(QUESTION).headline,
      );
      const job = await boxOf(
        <TaskCard at={AT} surface="day" task={A_JOB} units={METRIC} />,
        A_JOB.headline,
      );
      palette.scheme = 'light';

      // Dashed against solid, and 2dp all the way round against a hairline with
      // a 4dp status rule down one side. Neither claim is about a colour, which
      // is what makes the two tell apart on a phone in the sun.
      expect(question['borderStyle']).toBe('dashed');
      expect(job['borderStyle']).toBeUndefined();
      expect(question['borderWidth']).toBe(tokens.border.meaningful);
      expect(question['borderLeftWidth']).toBe(tokens.border.meaningful);
      expect(job['borderLeftWidth']).toBe(tokens.border.heavy);
    },
  );

  it('draws no window bar, because its own window is not what it is about', async () => {
    // The job the question asks about has been and gone. A bar counting down the
    // days left to answer would be measuring the wrong thing, and the same task
    // drawn as ordinary work does draw one.
    await drawCard(
      <TaskCard at={AT} degrees={DEGREES} surface="day" task={taskOf(QUESTION)} units={METRIC} />,
    );
    const sentence = windowBar(taskOf(QUESTION), AT)?.sentence ?? '';

    expect(sentence).not.toBe('');
    expect(screen.queryByText(sentence)).toBeNull();
  });
});

/**
 * The question about what a plant looks like, which is drawn as ordinary work.
 *
 * The same family as the question above and drawn nothing like it since 31
 * August 2026. Its answers are in the day's foot rather than on the card, so the
 * card carries none of the shapes that mark a gap in the record: no dashed
 * boundary and no `Nothing written down`. What it does carry is the ordinary
 * status line naming the last day it can be answered, which is the one thing
 * `card.ts` cannot prove on its own.
 */
const LOOK = {
  id: 'question-shoots',
  from: '2026-08-09',
  to: '2026-08-16',
  asksAboutThePlant: 'germinated',
} as const;

describe('the card the question about a plant is drawn as', () => {
  it.each(['light', 'dark'] as const)(
    'wears the ordinary card boundary rather than the dashed one, in %s',
    async (scheme) => {
      palette.scheme = scheme;
      const look = await boxOf(
        <TaskCard at={AT} surface="day" task={taskOf(LOOK)} units={METRIC} />,
        taskOf(LOOK).headline,
      );
      palette.scheme = 'light';

      expect(look['borderStyle']).toBeUndefined();
      expect(look['borderLeftWidth']).toBe(tokens.border.heavy);
    },
  );

  it('says the last day it can be answered rather than that nothing is written down', async () => {
    await drawCard(<TaskCard at={AT} surface="day" task={taskOf(LOOK)} units={METRIC} />);

    expect(screen.getByText(statusKicker(taskOf(LOOK), AT).phrase)).toBeTruthy();
    expect(screen.queryByText('Nothing written down')).toBeNull();
  });

  it('draws no window bar, because the question is one of the family that gets none', async () => {
    // The gate is `isConfirmation`, which is the `observe.confirm` family and not
    // an urgency rung: `voice-what-does-it-look-like.html` draws this question
    // with no bar on a measurement of what the bar costs the card, and refuses
    // the urgency reading outright, since both of the task card's own drawn
    // urgency 3 specimens carry a full window bar. The status line over the
    // headline is what names the deadline instead, and the same window drawn as
    // ordinary work does produce a bar.
    await drawCard(<TaskCard at={AT} surface="day" task={taskOf(LOOK)} units={METRIC} />);
    const sentence = windowBar(taskOf(LOOK), AT)?.sentence ?? '';

    expect(sentence).not.toBe('');
    expect(screen.queryByText(sentence)).toBeNull();
  });

  it('says nothing where a closed window would leave a sentence in a list', async () => {
    // A card with no bar in a list used to state what a closed window leaves
    // behind, because the only bar-less card there was a late one. This question
    // has four days left on it and "Still open, closed today" would be the card
    // inventing a deadline it has just refused to draw.
    await drawCard(<TaskCard at={AT} task={taskOf(LOOK)} units={METRIC} />);

    expect(screen.queryByText('Still open, closed today')).toBeNull();
  });
});
