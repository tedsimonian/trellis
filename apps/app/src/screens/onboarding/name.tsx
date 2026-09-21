import { tokens } from '@trellis/design-tokens';
import { NAME_MAX_CHARS } from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import { WHAT_DO_YOU_CALL_THIS_SPACE } from '../../garden/onboarding-copy';
import { spaceLabelFor } from '../../garden/space';
import type { OnboardingHandle } from '../../garden/use-onboarding';
import { Question } from '../../garden/onboarding';
import { TextField } from '../../ui/text-field';

const styles = StyleSheet.create({
  field: {
    marginTop: tokens.space.md,
  },
});

function shownName(flow: OnboardingHandle): string | null {
  const { name, containerKind, count } = flow.state.answers;
  if (name !== null) return name;
  if (containerKind === null || count === null) return null;
  return spaceLabelFor(containerKind, count);
}

export function NameScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const shown = shownName(flow);
  if (shown === null) return <></>;
  return (
    <>
      <Question title={WHAT_DO_YOU_CALL_THIS_SPACE} />
      <View style={styles.field}>
        <TextField
          cap={NAME_MAX_CHARS}
          editable={flow.state.phase.kind !== 'working'}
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
