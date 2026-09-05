import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { WeeklyTimeBudget } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  BEARING_LETTER,
  BEARING_MEANING,
  BEARING_NAME,
  HOW_MUCH_TIME,
  NEXT,
  NOT_SURE_WHICH_WAY,
  PURPOSE_BODY,
  PURPOSE_BODY_SETTING_UP,
  PURPOSE_NOTE,
  STAND_WITH_YOUR_BACK,
  TIME_BODY,
  TIME_BUDGET_ANSWER,
  TIME_NOTE,
  WHAT_IS_THIS_BED_FOR,
  WHICH_WAY_DOES_IT_FACE,
} from '../../onboarding/copy';
import { TIME_BUDGET_OPENS_AT } from '../../onboarding/answers';
import type { AspectAnswer, Bearing } from '../../onboarding/answers';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { useScheme, useThemed } from '../../theme';
import { PrimaryButton, QuietButton } from '../../ui/controls';
import { ClockIcon } from '../../ui/icons';
import { Card, Compass, Note, Question } from '../../ui/onboarding';
import { PickRow } from '../../ui/pick-row';
import { PurposeChoices } from '../../ui/purpose-choices';
import { TimeBudgetSheet } from '../../ui/time-budget-picker';

/**
 * Steps four, five and six: which way it faces, what it is for, and how much
 * time the gardener has.
 *
 * Five is the one the whole shortlist rests on. `data/enums/space_purpose.yaml`
 * says nothing else in the product can derive it, and the card gives it no
 * default and no skip, so there is no way past this screen but to answer it.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    answers: {
      gap: tokens.space.xs,
      marginTop: tokens.space.md,
    },
    // The row that opens the bands, standing off the question by the same step
    // the answers it replaces stood off it by.
    budgetRow: {
      marginTop: tokens.space.md,
    },
    card: {
      marginTop: tokens.space.md,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * Step 4: which way does it face.
 *
 * The compass says what the reading implies before the gardener commits to it,
 * which `component-inputs.html` calls the prime directive applied to an input:
 * the user supplies the observation and the agent supplies the judgement.
 *
 * @param props.flow - The flow.
 */
export function FacingScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const chosen = flow.state.answers.aspect;
  // South until the gardener says otherwise, and the drawing says so too.
  // `scenario-onboarding.html` draws this screen as it lands with south already
  // filled, labelled "A compass with south selected", over a card reading South
  // facing, and Next commits exactly this value. Drawing nothing selected while
  // the card underneath named a bearing was one screen stating two answers.
  const shown: AspectAnswer = chosen ?? 'south';
  return (
    <>
      <Question body={STAND_WITH_YOUR_BACK} title={WHICH_WAY_DOES_IT_FACE} />
      <Compass
        chosen={shown === 'not_sure' ? null : shown}
        letterOf={(bearing: Bearing) => BEARING_LETTER[bearing]}
        nameOf={(bearing: Bearing) => BEARING_NAME[bearing]}
        onChoose={(bearing) => {
          flow.answer({ aspect: bearing });
        }}
      />
      <View style={styles.card}>
        <Card body={BEARING_MEANING[shown]} heading={BEARING_NAME[shown]} rule="growth" />
      </View>
    </>
  );
}

/** The two controls under step 4: agree with the compass, or say you cannot. */
export function FacingFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  return (
    <>
      <PrimaryButton
        label={NEXT}
        onPress={() => {
          flow.choose({ aspect: flow.state.answers.aspect ?? 'south' });
        }}
      />
      <QuietButton
        label={NOT_SURE_WHICH_WAY}
        onPress={() => {
          flow.choose({ aspect: 'not_sure' });
        }}
      />
    </>
  );
}

/**
 * Step 5: what is this bed for.
 *
 * @param props.flow - The flow.
 */
export function PurposeScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      {/*
        The second sentence is setting up's alone. "Your bed suits food and
        flowers equally well" is a claim the agent earned about the one bed it
        had just been told about, and `garden-plot.html` ruled that it has to be
        derived per bed rather than said of all of them. A gardener adding a
        space has just described a shaded pot under a roof, so the claim is
        dropped and nothing is written to fill the gap, which is the same
        omission `GrowScreen` makes with `START_WITH_ONE` and for the same
        reason. The first sentence is exactly as true here as it is in setting up.
      */}
      <Question
        body={flow.state.kind === 'first-garden' ? PURPOSE_BODY_SETTING_UP : PURPOSE_BODY}
        title={WHAT_IS_THIS_BED_FOR}
      />
      <View style={styles.answers}>
        <PurposeChoices
          chosen={flow.state.answers.purpose}
          onChoose={(purpose) => {
            flow.choose({ purpose });
          }}
        />
      </View>
      <Note>{PURPOSE_NOTE}</Note>
    </>
  );
}

/**
 * The band step 6 is standing on, whether or not anybody has answered it.
 *
 * One reading, because the row states it, the sheet opens on it and `Next`
 * commits it, and three readings of one screen is three ways for them to
 * disagree. An unanswered step 6 stands on `TIME_BUDGET_OPENS_AT`, which is the
 * lowest band, and the catalogue is where that is decided: "ordered, low to
 * high, because an unanswered question falls to the lowest band".
 *
 * @param flow - The flow.
 * @returns The band the screen states.
 */
function standingTimeBudget(flow: OnboardingHandle): WeeklyTimeBudget {
  return flow.state.answers.timeBudget ?? TIME_BUDGET_OPENS_AT;
}

/**
 * Step 6: how much time do you have.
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
 * which is the argument `FacingScreen` above already makes about the compass:
 * `Next` commits exactly the band the row states, so drawing nothing while the
 * row has to state something would be one screen stating two answers. The fall
 * itself is the catalogue's own rule rather than this screen's choice; see
 * `standingTimeBudget`.
 *
 * @param props.flow - The flow.
 */
export function TimeScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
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
      <Question above="glyph" body={TIME_BODY} title={HOW_MUCH_TIME} />
      {/* No caption, because the question is the heading over it and a row
          repeating it would say the same thing at a smaller size. */}
      <View style={styles.budgetRow}>
        <PickRow
          label={TIME_BUDGET_ANSWER[standing]}
          onPress={() => {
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
          // the gardener is still on step 6 and `TimeFoot` is what leaves it.
          onPick={(band) => {
            flow.answer({ timeBudget: band });
            setPicking(false);
          }}
        />
      ) : null}
    </>
  );
}

/**
 * The control under step 6, which is what leaves it.
 *
 * The screen needs one because the sheet records without moving on, which is
 * the rule `QuestionFoot` already states about the counting panel: no sheet in
 * this product advances a flow, and a scrim that moved the gardener to step 7
 * would make dismissing the list an answer to it.
 *
 * It commits the band the row states rather than reading the answers again, so
 * a gardener who presses on without opening the sheet at all records the lowest
 * band, which is what `timeBudget` being in `ALWAYS_ASKED` requires: step 6 is
 * never left unanswered.
 *
 * @param props.flow - The flow.
 */
export function TimeFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  return (
    <PrimaryButton
      label={NEXT}
      onPress={() => {
        flow.choose({ timeBudget: standingTimeBudget(flow) });
      }}
    />
  );
}
