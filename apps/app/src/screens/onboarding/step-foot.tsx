import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { NEXT } from '../../garden/onboarding-copy';
import type { OnboardingHandle } from '../../garden/use-onboarding';
import { BACK } from '../../ui/copy';
import { PrimaryButton, QuietButton } from '../../ui/controls';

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

export function StepFoot({
  onBack,
  children,
}: {
  readonly onBack: (() => void) | null;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  return (
    <View style={styles.row}>
      {onBack === null ? null : (
        <View>
          <QuietButton label={BACK} onPress={onBack} />
        </View>
      )}
      <View style={styles.main}>{children}</View>
    </View>
  );
}

export function backOf(flow: OnboardingHandle): (() => void) | null {
  return flow.hasWayBack ? flow.back : null;
}

export function NextFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  return (
    <StepFoot onBack={backOf(flow)}>
      <PrimaryButton disabled={!flow.answered} label={NEXT} onPress={flow.next} />
    </StepFoot>
  );
}

export function BackFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  return <StepFoot onBack={backOf(flow)}>{null}</StepFoot>;
}
