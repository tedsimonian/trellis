import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import { DONE, NEXT, pickedAnd } from '../../garden/onboarding-copy';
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

export function NextFoot({
  flow,
  picked = 0,
}: {
  readonly flow: OnboardingHandle;
  readonly picked?: number;
}): React.JSX.Element {
  return (
    <StepFoot onBack={backOf(flow)}>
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
    <StepFoot onBack={null}>
      <PrimaryButton label={pickedAnd(picked, DONE)} onPress={flow.next} />
    </StepFoot>
  );
}
