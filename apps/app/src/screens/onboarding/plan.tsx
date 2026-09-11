import { color, tokens } from '@trellis/design-tokens';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  bandOfInvestment,
  type UnitPreferences,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { NEXT, TIME_A_WEEK, TIME_BODY, TIME_BUDGET_ANSWER, TIME_NOTE } from '../../onboarding/copy';
import { TIME_BUDGET_OPENS_AT, type SunHoursAnswer } from '../../onboarding/answers';
import { SUN_QUESTION } from '../../onboarding/questions';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { useScheme } from '../../theme';
import { PrimaryButton } from '../../ui/controls';
import { ClockIcon } from '../../ui/icons';
import { BandAnswers } from '../../ui/band-answers';
import { Note, Question } from '../../ui/onboarding';
import { PickRow } from '../../ui/pick-row';
import { TimeBudgetSheet } from '../../ui/time-budget-picker';

/**
 * The two steps that describe the gardener's week and the bed's light.
 *
 * They are steps four and five of setting up in the captain's own order of
 * 5 September 2026: where they are, where it grows, what they grow in, how much
 * time a week, how much sun.
 *
 * Which way the bed faces and what it is for were steps of their own here until
 * that day, and both went with the cut; `docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md`
 * stages them. Facing was never read by an engine rule, and what a bed is for is
 * still answered from the bed's own settings whenever the gardener wants to.
 */

const styles = StyleSheet.create({
  // The row that opens the bands, standing off the question by the same step
  // the answers it replaces stood off it by.
  budgetRow: {
    marginTop: tokens.space.md,
  },
});

/**
 * The band the time step is standing on, whether or not anybody has answered it.
 *
 * One reading, because the row states it, the sheet opens on it and `Next`
 * commits it, and three readings of one screen is three ways for them to
 * disagree. An unanswered step stands on `TIME_BUDGET_OPENS_AT`, which is the
 * lowest band, and the catalogue is where that is decided: "ordered, low to
 * high, because an unanswered question falls to the lowest band".
 *
 * What the flow holds is the three parts the gardener gave rather than the band
 * this sheet offers, so the band is read back off it. A week the five bands
 * cannot say reads as no band at all and the row falls to the lowest, which is
 * the honest answer for a sheet that cannot state it: the Time investment view
 * is where such a week is answered, and this step is never reached with one,
 * because setting up asks the bands and nothing else writes before it.
 *
 * @param flow - The flow.
 * @returns The band the screen states.
 */
function standingTimeBudget(flow: OnboardingHandle): WeeklyTimeBudget {
  return bandOfInvestment(flow.state.answers.timeInvestment) ?? TIME_BUDGET_OPENS_AT;
}

/**
 * Step 4: how much time a week.
 *
 * **The bands were a row of choice controls until 5 September 2026**, and the
 * captain's playtest asked for a drop-down. So the screen states the band that
 * stands on one row and `ui/time-budget-picker.tsx` is what that row opens. The
 * settings screen behind the You tab's own row made the same move on the same
 * day, because it is this screen with the counter taken off and a drop-down on
 * one of them and a row of choices on the other would be two answers to one
 * question.
 *
 * **It draws the lowest band as the standing one before anybody answers**,
 * `Next` commits exactly the band the row states, so drawing nothing while the
 * row has to state something would be one screen stating two answers. The fall
 * itself is the catalogue's own rule rather than this screen's choice; see
 * `standingTimeBudget`.
 *
 * @param props.flow - The flow.
 */
export function TimeScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const scheme = useScheme();
  const [picking, setPicking] = useState(false);
  const standing = standingTimeBudget(flow);
  return (
    <>
      {/* Bare, the way step 1 draws its own glyph: how far the title stands
          under it belongs to the title's own margin, which is what `above`
          asks for. A margin under the glyph as well drew the gap twice, so
          this screen's whole block stood 12dp taller than the drawing's and
          the centred stage put it 6dp high. */}
      <ClockIcon color={color('status.rest.base', scheme)} size={tokens.icon.size.xl} />
      <Question above="glyph" body={TIME_BODY} title={TIME_A_WEEK} />
      {/* No caption, because the question is the heading over it and a row
          repeating it would say the same thing at a smaller size. */}
      <View style={styles.budgetRow}>
        <PickRow
          label={TIME_BUDGET_ANSWER[standing]}
          onOpen={() => {
            setPicking(true);
          }}
        />
      </View>
      <Note>{TIME_NOTE}</Note>
      {picking ? (
        <TimeBudgetSheet
          budget={standing}
          onDismiss={() => {
            setPicking(false);
          }}
          // Records without moving on, because a sheet is not a way forward:
          // the gardener is still on this step and `TimeFoot` is what leaves it.
          onPick={(band) => {
            flow.answer({ timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND[band] });
            setPicking(false);
          }}
        />
      ) : null}
    </>
  );
}

/**
 * The control under the time step, which is what leaves it.
 *
 * The screen needs one because the sheet records without moving on, which is
 * the rule `QuestionFoot` already states about the counting panel: no sheet in
 * this product advances a flow, and a scrim that moved the gardener on
 * would make dismissing the list an answer to it.
 *
 * It commits the band the row states rather than reading the answers again, so
 * a gardener who presses on without opening the sheet at all records the lowest
 * band, which is what `timeInvestment` being in `ALWAYS_ASKED` requires: the
 * step is never left unanswered.
 *
 * @param props.flow - The flow.
 */
export function TimeFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  return (
    <PrimaryButton
      label={NEXT}
      onPress={() => {
        flow.choose({ timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND[standingTimeBudget(flow)] });
      }}
    />
  );
}

/**
 * Step 5: how much sun the bed gets.
 *
 * The last question setting up asks, and the last of the five the captain named
 * on 5 September 2026. It was question three of step three until that day, one
 * of the most questions a gardener could be asked before they saw a plant, which
 * was fifteen rather than sixteen because the greenhouse question and the
 * overhead question are exclusive on `exposure`; it is a step of its own now,
 * and the two questions that stood beside it about what shades the bed are gone.
 * `garden/sun.ts` still reopens all three from the bed's own settings, so
 * nothing about the answer is unsayable.
 *
 * It is drawn from `SUN_QUESTION` rather than from a copy of the same bands,
 * because the Garden tab asks this question in these words and two drawings of
 * one closed question is how two surfaces come to disagree about it.
 *
 * A choice is its own way forward, so the step carries no control at all.
 *
 * @param props.flow - The flow.
 * @param props.units - The gardener's own units, which the answers are drawn in.
 */
export function SunScreen({
  flow,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  return (
    <>
      <Question body={SUN_QUESTION.body} title={SUN_QUESTION.title} />
      <BandAnswers
        // Every value `BandAnswers` can hand back is one this question offered,
        // because it draws them off the same question object; the identity is a
        // string on the way through because a band is stored as its own id.
        onAnswer={(value) => {
          flow.choose({ sunHours: value as SunHoursAnswer });
        }}
        question={SUN_QUESTION}
        standing={flow.state.answers.sunHours ?? ''}
        units={units}
      />
    </>
  );
}
