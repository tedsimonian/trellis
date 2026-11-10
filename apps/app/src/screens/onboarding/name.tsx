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

function shownName(flow: OnboardingHandle): string | null {
  const { name } = flow.state.answers;
  if (name !== null) return name;
  return flow.plans.length === 0 ? null : flow.defaultName;
}

export function NameScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const shown = shownName(flow);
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
            flow.answer({ name: next });
          }}
          onSubmit={flow.finish}
          returnKeyType="done"
          value={shown}
        />
      </View>
    </>
  );
}
