import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { DONE, NEXT, pickedAnd } from '../../garden/setup/onboarding-copy';
import type { OnboardingHandle } from '../../garden/setup/use-onboarding';
import { PrimaryButton } from '../../ui/controls';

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
});

export function StepFoot({ children }: { readonly children: React.ReactNode }): React.JSX.Element {
  return (
    <View style={styles.row}>
      <View style={styles.main}>{children}</View>
    </View>
  );
}

export function backOf(flow: OnboardingHandle): (() => void) | null {
  return flow.hasWayBack ? flow.back : null;
}

export function NextFoot({
  flow,
  picked = 0,
}: {
  readonly flow: OnboardingHandle;
  readonly picked?: number;
}): React.JSX.Element {
  return (
    <StepFoot>
      <PrimaryButton
        disabled={!flow.answered}
        label={pickedAnd(picked, NEXT)}
        onPress={flow.next}
      />
    </StepFoot>
  );
}

export function DoneFoot({
  flow,
  picked,
}: {
  readonly flow: OnboardingHandle;
  readonly picked: number;
}): React.JSX.Element {
  return (
    <StepFoot>
      <PrimaryButton label={pickedAnd(picked, DONE)} onPress={flow.next} />
    </StepFoot>
  );
}
