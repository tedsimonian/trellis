import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { DONE, NEXT, pickedAnd } from '../../garden/setup/onboarding-copy';
import type { OnboardingHandle } from '../../garden/setup/use-onboarding';
import { PrimaryButton } from '../../ui/controls';
import { BodyText } from '../../ui/body-text';

const styles = StyleSheet.create({
  main: {
    flex: 1,
    gap: tokens.space.xs,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.space.xs,
  },
  hint: {
    textAlign: 'center',
  },
});

export function StepFoot({ children }: { readonly children: React.ReactNode }): React.JSX.Element {
  return (
    <View style={styles.row}>
      <View style={styles.main}>{children}</View>
    </View>
  );
}

export function backOf(onboarding: OnboardingHandle): (() => void) | null {
  return onboarding.hasWayBack ? onboarding.back : null;
}

export function NextFoot({
  onboarding,
  picked = 0,
  unansweredHint = null,
}: {
  readonly onboarding: OnboardingHandle;
  readonly picked?: number;
  readonly unansweredHint?: string | null;
}): React.JSX.Element {
  return (
    <StepFoot>
      {onboarding.answered || unansweredHint === null ? null : (
        <BodyText style={styles.hint} tone="muted">
          {unansweredHint}
        </BodyText>
      )}
      <PrimaryButton
        disabled={!onboarding.answered}
        label={pickedAnd(picked, NEXT)}
        onPress={onboarding.next}
      />
    </StepFoot>
  );
}

export function DoneFoot({
  onboarding,
  picked,
}: {
  readonly onboarding: OnboardingHandle;
  readonly picked: number;
}): React.JSX.Element {
  return (
    <StepFoot>
      <PrimaryButton label={pickedAnd(picked, DONE)} onPress={onboarding.next} />
    </StepFoot>
  );
}
