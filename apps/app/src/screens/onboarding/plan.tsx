import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { WeeklyTimeBudget } from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import {
  BEARING_LETTER,
  BEARING_MEANING,
  BEARING_NAME,
  HOUR_PLUS,
  HOW_MUCH_TIME,
  NEXT,
  NOT_SURE_WHICH_WAY,
  PURPOSE_BODY,
  PURPOSE_BODY_SETTING_UP,
  PURPOSE_NOTE,
  STAND_WITH_YOUR_BACK,
  TEN_MINUTES,
  THIRTY_MINUTES,
  TIME_BODY,
  TIME_NOTE,
  WHAT_IS_THIS_BED_FOR,
  WHICH_WAY_DOES_IT_FACE,
} from '../../onboarding/copy';
import type { AspectAnswer, Bearing } from '../../onboarding/answers';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { useScheme, useThemed } from '../../theme';
import { ChoiceButton, PrimaryButton, QuietButton } from '../../ui/controls';
import { ClockIcon } from '../../ui/icons';
import { Card, Compass, Note, Question } from '../../ui/onboarding';
import { PurposeChoices } from '../../ui/purpose-choices';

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

/** The three bands, in the order the prototype draws them. */
const TIME_CHOICES = [
  { value: 'ten_minutes', label: TEN_MINUTES },
  { value: 'thirty_minutes', label: THIRTY_MINUTES },
  { value: 'hour_plus', label: HOUR_PLUS },
] as const;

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
 * Step 6: how much time do you have.
 *
 * @param props.flow - The flow.
 */
export function TimeScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <>
      {/* Bare, the way step 1 draws its own glyph: how far the title stands
          under it belongs to the title's own margin, which is what `above`
          asks for. A margin under the glyph as well drew the gap twice, so
          this screen's whole block stood 12dp taller than the drawing's and
          the centred stage put it 6dp high. */}
      <ClockIcon color={color('status.rest.base', scheme)} size={tokens.icon.size.xl} />
      <Question above="glyph" body={TIME_BODY} title={HOW_MUCH_TIME} />
      <View style={styles.answers}>
        {TIME_CHOICES.map(({ value, label }) => (
          <ChoiceButton
            key={value}
            label={label}
            onPress={() => {
              flow.choose({ timeBudget: value satisfies WeeklyTimeBudget });
            }}
            // Leading, as `scenario-onboarding.html` draws step 6, which draws no glyph and is leading all the same.
            leading
            selected={flow.state.answers.timeBudget === value}
          />
        ))}
      </View>
      <Note>{TIME_NOTE}</Note>
    </>
  );
}
