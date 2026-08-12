import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { SpacePurpose, WeeklyTimeBudget } from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import {
  BEARING_LETTER,
  BEARING_MEANING,
  BEARING_NAME,
  BOTH,
  FLOWERS_TO_LOOK_AT,
  HOUR_PLUS,
  HOW_MUCH_TIME,
  JUST_WANT_TO_TRY_IT,
  NEXT,
  NOT_SURE_WHICH_WAY,
  PURPOSE_BODY,
  PURPOSE_NOTE,
  SOMETHING_TO_EAT,
  STAND_WITH_YOUR_BACK,
  TEN_MINUTES,
  THIRTY_MINUTES,
  TIME_BODY,
  TIME_NOTE,
  WHAT_IS_THIS_BED_FOR,
  WHICH_WAY_DOES_IT_FACE,
} from '../../onboarding/copy';
import type { AspectAnswer } from '../../onboarding/answers';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { useScheme, useThemed } from '../../theme';
import { CHOICE_GLYPH_SIZE, ChoiceButton, PrimaryButton, QuietButton } from '../../ui/controls';
import { ClockIcon, LeafIcon, PotIcon, QuestionIcon, SeedIcon } from '../../ui/icons';
import { Card, Compass, Note, Question, type Bearing } from '../../ui/onboarding';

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
    icon: {
      marginBottom: tokens.space.sm,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** The four answers to what the bed is for, with the glyph the prototype gives each. */
const PURPOSE_CHOICES = [
  { value: 'food', label: SOMETHING_TO_EAT, glyph: SeedIcon },
  { value: 'flowers', label: FLOWERS_TO_LOOK_AT, glyph: LeafIcon },
  { value: 'both', label: BOTH, glyph: PotIcon },
  { value: 'trying_it', label: JUST_WANT_TO_TRY_IT, glyph: QuestionIcon },
] as const;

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
  const shown: AspectAnswer = chosen ?? 'south';
  return (
    <>
      <Question body={STAND_WITH_YOUR_BACK} title={WHICH_WAY_DOES_IT_FACE} />
      <Compass
        chosen={chosen === null || chosen === 'not_sure' ? null : chosen}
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
  const scheme = useScheme();
  return (
    <>
      <Question body={PURPOSE_BODY} title={WHAT_IS_THIS_BED_FOR} />
      <View style={styles.answers}>
        {PURPOSE_CHOICES.map(({ value, label, glyph: Glyph }) => (
          <ChoiceButton
            icon={<Glyph color={color('text.primary', scheme)} size={CHOICE_GLYPH_SIZE} />}
            key={value}
            label={label}
            onPress={() => {
              flow.choose({ purpose: value satisfies SpacePurpose });
            }}
            // Leading, as `scenario-onboarding.html` draws step 5.
            leading
            selected={flow.state.answers.purpose === value}
          />
        ))}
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
      <View style={styles.icon}>
        <ClockIcon color={color('status.rest.base', scheme)} size={tokens.icon.size.xl} />
      </View>
      <Question body={TIME_BODY} title={HOW_MUCH_TIME} />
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
