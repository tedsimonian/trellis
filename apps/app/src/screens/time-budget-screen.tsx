import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { WEEKLY_TIME_BUDGET_VALUES } from '@trellis/domain';
import { ScrollView, StyleSheet, View } from 'react-native';

import { FAILED_HEADING } from '../day/copy';
import { HOW_MUCH_TIME, TIME_BODY, TIME_BUDGET_ANSWER, TIME_NOTE } from '../onboarding/copy';
import { useScheme, useThemed } from '../theme';
import { BackControl } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { ChoiceButton } from '../ui/controls';
import { ClockIcon } from '../ui/icons';
import { Note, Question } from '../ui/onboarding';
import { useFootPadding } from '../ui/screen-edges';
import { FailureCard } from '../ui/statements';
import { BACK_TO_YOU, couldNotSaveTimeBudget } from '../you/copy';
import type { TimeBudgetHandle } from '../you/use-time-budget';

/**
 * The screen behind the weekly time budget row: how much time the gardener has
 * in a week.
 *
 * `component-surfaces.html` draws it under the heading *The screen a row opens,
 * drawn once*, and the heading is the rule: it is
 * `screens/onboarding/plan.tsx`'s step 6 "with the step counter taken off and
 * the answer that stands today marked: the same question, the same three
 * answers, the same reassurance underneath. Nothing is written twice, and there
 * is no second wording to keep in step." So every string on it is imported from
 * `onboarding/copy.ts` and the three answers come off one shared table.
 *
 * **One press is the whole act, and there is no Next.** The card: "Pressing an
 * answer is the change: the screen goes back and the row states the new answer.
 * A screen with three equal answers and a confirm control would be asking the
 * same question twice." Nothing is announced afterwards, "because the change
 * shows where it acts: a smaller budget shows on the season screen as the
 * counted line naming more held back, which is a truer receipt than a banner".
 *
 * **The answer that stands is marked the way setting up marks it**, which is
 * the choice control's own selected state: a heavy boundary in
 * `action.primaryFill` with a tick before the label. That is `ChoiceButton`,
 * unchanged, so there is no second drawing of the mark to keep in step either.
 *
 * **If it cannot be saved, the screen stays and says so.** The card draws the
 * failure card with no control of its own, above the answers rather than under
 * them, "because the answers are the retry it offers". Nothing is marked until
 * it is stored, so the mark has not moved; see `you/use-time-budget.ts`.
 *
 * **The app bar carries the way back and nothing else.** The question is the
 * heading, and "a title above it would say the same thing at a smaller size".
 * The clock glyph stays, because this screen is step 6 and an icon is part of a
 * setting-up step; `screens-daily-message.html` names that difference by hand
 * when it declines a glyph of its own.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The three answers, 8dp apart, which is the gap step 6 already puts between
    // its own and the gap the card draws here.
    answers: {
      gap: tokens.space.xs,
    },
    // The bar over a screen pushed over a tab, carrying the way back alone. The
    // same geometry the daily message screen draws for the same reason.
    bar: {
      alignItems: 'center',
      flexDirection: 'row',
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    // The one block the screen is drawn in: the bar and everything under it take
    // the same left edge and the same width.
    block: {
      flex: 1,
    },
    // The question and the sentence under it. The 16 under the block is what the
    // card draws between that sentence and whatever comes next, which is either
    // the failure card or the first answer.
    head: {
      paddingBottom: tokens.space.md,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // The card draws the stage centred in what is left under the bar, which is
    // what step 6 draws too. `flexGrow` rather than `flex`, so a stage taller
    // than the screen scrolls instead of being squeezed.
    stage: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.lg,
    },
    // The gap the failure card leaves under itself, above the answers it is
    // about. The card draws 12 there, which is the sm step.
    saveFailed: {
      paddingBottom: tokens.space.sm,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The screen the weekly time budget row opens.
 *
 * @param props.timeBudget - The stored band and the way to change it.
 * @param props.onBack - The way back to the You tab.
 * @returns The screen.
 */
export function TimeBudgetScreen({
  timeBudget,
  onBack,
}: {
  readonly timeBudget: TimeBudgetHandle;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  // The tab bar is not drawn over this screen, so nothing else is paying the
  // phone's own inset for it. See `useFootPadding`.
  const footPadding = useFootPadding(tokens.space.md);

  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <View style={styles.bar}>
          <BackControl label={BACK_TO_YOU} onPress={onBack} />
        </View>
        <ScrollView contentContainerStyle={[styles.stage, { paddingBottom: footPadding }]}>
          {/* Bare, the way step 6 draws it: how far the title stands under the
              glyph belongs to the title's own margin, which is what `above`
              asks for. */}
          <ClockIcon color={color('status.rest.base', scheme)} size={tokens.icon.size.xl} />
          <View style={styles.head}>
            <Question above="glyph" body={TIME_BODY} title={HOW_MUCH_TIME} />
          </View>
          {timeBudget.saveFailed ? (
            <View style={styles.saveFailed}>
              {/* No control of its own. The answers under it are the retry it
                  offers, and the mark below has not moved, because nothing is
                  marked until it is stored. */}
              <FailureCard
                heading={FAILED_HEADING}
                sentence={couldNotSaveTimeBudget(timeBudget.budget)}
              />
            </View>
          ) : null}
          <View style={styles.answers}>
            {WEEKLY_TIME_BUDGET_VALUES.map((band) => (
              <ChoiceButton
                key={band}
                label={TIME_BUDGET_ANSWER[band]}
                // Leading, as the card draws all three: the tick and the label
                // stand at the start of the control rather than centred.
                leading
                onPress={() => {
                  timeBudget.setBudget(band);
                }}
                selected={timeBudget.budget === band}
              />
            ))}
          </View>
          <Note>{TIME_NOTE}</Note>
        </ScrollView>
      </ContentBlock>
    </View>
  );
}
