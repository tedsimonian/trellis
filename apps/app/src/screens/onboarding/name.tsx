import { tokens } from '@trellis/design-tokens';
import { StyleSheet, View } from 'react-native';

import {
  ADDING_THIS_SPACE,
  ADD_THIS_SPACE,
  WHAT_DO_YOU_CALL_THIS_SPACE,
} from '../../onboarding/copy';
import { spaceLabelFor } from '../../onboarding/space';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { PrimaryButton } from '../../ui/controls';
import { Question, TextField } from '../../ui/onboarding';

/**
 * The last step of adding a space: what the gardener calls it.
 *
 * One of the two free text fields in the whole product, and
 * `component-inputs.html` draws both of them the same way: a 56dp field with a
 * 2dp outline, no floating label, already holding a value. The value it draws
 * is "Back beds", so the field opens on a real name rather than on a blank the
 * gardener has to fill in before they can move.
 *
 * **The question is drawn as the step's question and not as a second label
 * above the field, which is the one departure from that card.** The card is a
 * component card and shows the field in isolation, so the sentence has to sit
 * on it as a label; here it is the only thing the screen asks and the flow
 * gives a question its own step of the type scale. Drawing it twice, or writing
 * a noun phrase to label the field beneath it, would be inventing a string the
 * system has not written. It is still the field's own name for a screen reader.
 *
 * The pre-fill is not a name the product chose. It is the phrase the gardener
 * confirmed two steps earlier, and it is the same phrase `spaceFrom` falls back
 * to, so pressing on without typing gives exactly what is on the screen.
 */

const styles = StyleSheet.create({
  field: {
    marginTop: tokens.space.md,
  },
});

/**
 * What the field shows: the gardener's own answer, or the phrase behind it.
 *
 * @param flow - The flow.
 * @returns The value, or null before the two answers it rests on are given.
 */
function shownName(flow: OnboardingHandle): string | null {
  const { name, containerKind, count } = flow.state.answers;
  if (name !== null) return name;
  if (containerKind === null || count === null) return null;
  return spaceLabelFor(containerKind, count);
}

/**
 * The name step.
 *
 * @param props.flow - The flow.
 */
export function NameScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const shown = shownName(flow);
  if (shown === null) return <></>;
  return (
    <>
      <Question title={WHAT_DO_YOU_CALL_THIS_SPACE} />
      <View style={styles.field}>
        <TextField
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

/** The control that ends the flow, which writes the space and rebuilds the plan. */
export function NameFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const working = flow.state.phase.kind === 'working';
  return (
    <PrimaryButton
      label={working ? ADDING_THIS_SPACE : ADD_THIS_SPACE}
      onPress={flow.finish}
      working={working}
    />
  );
}
