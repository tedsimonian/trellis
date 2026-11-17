import { tokens } from '@trellis/design-tokens';
import { NAME_MAX_CHARS } from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import { WHAT_DO_YOU_CALL_THIS_SPACE } from '../../garden/setup/onboarding-copy';
import type { OnboardingHandle } from '../../garden/setup/use-onboarding';
import { QuestionHeading } from '../../garden/setup/onboarding-frame';
import { TextField } from '../../ui/text-field';

const styles = StyleSheet.create({
  field: {
    marginTop: tokens.space.md,
  },
});

function shownName(onboarding: OnboardingHandle): string | null {
  const { name } = onboarding.state.answers;
  if (name !== null) return name;
  return onboarding.plans.length === 0 ? null : onboarding.defaultName;
}

export function NameScreen({
  onboarding,
}: {
  readonly onboarding: OnboardingHandle;
}): React.JSX.Element {
  const shown = shownName(onboarding);
  if (shown === null) return <></>;
  return (
    <>
      <QuestionHeading title={WHAT_DO_YOU_CALL_THIS_SPACE} />
      <View style={styles.field}>
        <TextField
          cap={NAME_MAX_CHARS}
          focusAndSelect
          label={WHAT_DO_YOU_CALL_THIS_SPACE}
          labelled={false}
          onChange={(next) => {
            onboarding.answer({ name: next });
          }}
          onSubmit={onboarding.finish}
          returnKeyType="done"
          value={shown}
        />
      </View>
    </>
  );
}
