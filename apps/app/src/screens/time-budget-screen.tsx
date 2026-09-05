import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { FAILED_HEADING } from '../day/copy';
import { HOW_MUCH_TIME, TIME_BODY, TIME_BUDGET_ANSWER, TIME_NOTE } from '../onboarding/copy';
import { useScheme, useThemed } from '../theme';
import { BackControl } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { ClockIcon } from '../ui/icons';
import { Note, Question } from '../ui/onboarding';
import { PickRow } from '../ui/pick-row';
import { useFootPadding } from '../ui/screen-edges';
import { FailureCard } from '../ui/statements';
import { TimeBudgetSheet } from '../ui/time-budget-picker';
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
 * `onboarding/copy.ts` and the answers come off one shared table, which is what
 * makes "the same answers" true of the five bands there are as well as of the
 * card's three. The card is the one that is stale: the captain added the fourth
 * and the fifth on 5 September 2026 and
 * `docs/design-requests/2026-09-05-where-the-list-of-bands-belongs.md` is what
 * hands both changes back to the system.
 *
 * **The bands were a row of choice controls until 5 September 2026**, and the
 * captain's playtest asked for a drop-down. So the screen states the band that
 * stands on one row and `ui/time-budget-picker.tsx` is what that row opens,
 * which is the shape the daily message's own hours already take. Step 6 of
 * setting up made the same move on the same day, because a drop-down on one
 * surface and a row of choices on the other would be two answers to one
 * question.
 *
 * **One press is still the whole act, and there is no confirm.** The card:
 * "Pressing an answer is the change: the screen goes back and the row states the
 * new answer." The sheet keeps that: it has no confirm, pressing a band records
 * it and closes, and nothing is announced afterwards, "because the change shows
 * where it acts: a smaller budget shows on the season screen as the counted line
 * naming more held back, which is a truer receipt than a banner".
 *
 * **The answer that stands is marked twice over**, which is what a row and a
 * sheet are: the row states it in its own words, and inside the sheet it is the
 * `PickRow` carrying the tick and `accessibilityState`, which is the same mark
 * the hours already draw.
 *
 * **If it cannot be saved, the screen stays and says so.** The card draws the
 * failure card with no control of its own, above the answers rather than under
 * them, "because the answers are the retry it offers". The row is now what
 * stands in that place and it is the way back to those answers, so the card
 * keeps its position. Nothing is marked until it is stored, so the row still
 * states the band that stood; see `you/use-time-budget.ts`.
 *
 * **The app bar carries the way back and nothing else.** The question is the
 * heading, and "a title above it would say the same thing at a smaller size".
 * The clock glyph stays, because this screen is step 6 and an icon is part of a
 * setting-up step; `screens-daily-message.html` names that difference by hand
 * when it declines a glyph of its own.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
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
    // the failure card or the row.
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
    // The gap the failure card leaves under itself, above the row it is about.
    // The card draws 12 there, which is the sm step.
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
  const [picking, setPicking] = useState(false);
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
              {/* No control of its own. The row under it opens the answers,
                  which are the retry it offers, and it still states the band
                  that stood, because nothing is marked until it is stored. */}
              <FailureCard
                heading={FAILED_HEADING}
                sentence={couldNotSaveTimeBudget(timeBudget.budget)}
              />
            </View>
          ) : null}
          {/* The band that stands, and the way to change it. It carries no
              caption, because the question is the heading over it and a row
              repeating it would say the same thing at a smaller size; the
              chevron is `PickRow`'s own, drawn because there is a destination. */}
          <PickRow
            label={TIME_BUDGET_ANSWER[timeBudget.budget]}
            onPress={() => {
              setPicking(true);
            }}
          />
          <Note>{TIME_NOTE}</Note>
        </ScrollView>
      </ContentBlock>
      {picking ? (
        <TimeBudgetSheet
          budget={timeBudget.budget}
          onDismiss={() => {
            setPicking(false);
          }}
          onPick={(band) => {
            timeBudget.setBudget(band);
            setPicking(false);
          }}
        />
      ) : null}
    </View>
  );
}
