import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { SignIn } from '../../account/sign-in-with';
import { COULD_NOT_PLANT_YOUR_GARDEN } from '../../garden/setup/onboarding-copy';
import { QuestionHeading } from '../../garden/setup/onboarding-frame';
import { savedFactsOf } from '../../garden/garden-sketch';
import type { OnboardingHandle } from '../../garden/setup/use-onboarding';
import type { WritePhase } from '../../garden/write-phase';
import {
  SAVE_NOTE,
  SAVE_NOTIFICATIONS_NOTE,
  SAVE_RETURNING_BODY,
  SAVE_YOUR_GARDEN,
  SAVE_YOUR_GARDEN_BODY,
  SAVING_YOUR_GARDEN,
  SIGNING_YOU_IN,
  TRY_AGAIN,
} from '../../account/copy';
import { FailureCard } from '../../message/statements';
import { PrimaryButton } from '../../ui/controls';
import { textStyle, useThemed } from '../../ui/theme';
import { SignInButton } from '../sign-in-button';
import { StepFoot } from './step-foot';
import { BodyText } from '../../ui/body-text';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    fact: {
      ...textStyle('bodyLarge'),
      color: color('text.primary', scheme),
    },
    summary: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.md,
      gap: tokens.space['2xs'],
      marginTop: tokens.space.md,
      padding: tokens.space.md,
    },
    note: {
      textAlign: 'center',
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function SaveBody({
  onboarding,
  returning,
}: {
  readonly onboarding: OnboardingHandle;
  readonly returning: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const facts = savedFactsOf(onboarding.state.answers, onboarding.plans);
  return (
    <>
      <QuestionHeading
        body={returning ? `${SAVE_YOUR_GARDEN_BODY} ${SAVE_RETURNING_BODY}` : SAVE_YOUR_GARDEN_BODY}
        title={SAVE_YOUR_GARDEN}
      />
      {facts.length === 0 ? null : (
        <View style={styles.summary}>
          {facts.map((fact) => (
            <Text key={fact} style={styles.fact}>
              {fact}
            </Text>
          ))}
        </View>
      )}
    </>
  );
}

export function SignInFoot({
  onSignIn,
  problem,
  onProblemGone,
}: {
  readonly onSignIn: SignIn;
  readonly problem: string | null;
  readonly onProblemGone: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <StepFoot>
      <SignInButton onProblemGone={onProblemGone} onSignIn={onSignIn} problem={problem} />
      <BodyText style={styles.note} tone="muted">
        {SAVE_NOTE}
      </BodyText>
      <BodyText style={styles.note} tone="muted">
        {SAVE_NOTIFICATIONS_NOTE}
      </BodyText>
    </StepFoot>
  );
}

export function SavingFoot({
  phase,
  signingIn,
  onRetry,
}: {
  readonly phase: WritePhase;
  readonly signingIn: boolean;
  readonly onRetry: () => void;
}): React.JSX.Element {
  if (phase.kind === 'failed') {
    return (
      <StepFoot>
        <FailureCard heading={COULD_NOT_PLANT_YOUR_GARDEN} sentence={phase.message} />
        <PrimaryButton label={TRY_AGAIN} onPress={onRetry} />
      </StepFoot>
    );
  }
  return (
    <StepFoot>
      <PrimaryButton
        disabled
        label={signingIn ? SIGNING_YOU_IN : SAVING_YOUR_GARDEN}
        onPress={onRetry}
        working
      />
    </StepFoot>
  );
}
