import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { DONE, NEXT, pickedAnd } from '../../garden/setup/onboarding-copy';
import type { OnboardingHandle } from '../../garden/setup/use-onboarding';
import { PrimaryButton } from '../../ui/controls';
import { textStyle, useThemed } from '../../ui/theme';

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

function createHintStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    hint: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      textAlign: 'center',
    },
  });
}

const HINT_THEMES = { light: createHintStyles('light'), dark: createHintStyles('dark') } as const;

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
  unansweredHint = null,
}: {
  readonly flow: OnboardingHandle;
  readonly picked?: number;
  readonly unansweredHint?: string | null;
}): React.JSX.Element {
  const styles = useThemed(HINT_THEMES);
  return (
    <StepFoot>
      {flow.answered || unansweredHint === null ? null : (
        <Text style={styles.hint}>{unansweredHint}</Text>
      )}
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
