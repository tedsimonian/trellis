import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { AddMoreForm } from '../garden/add-more';
import {
  BACK_FROM_ADD_MORE,
  HOW_MANY_MORE,
  ONE_FEWER,
  ONE_MORE,
  plantStandsIn,
  THAT_IS_HOW_MANY_MORE,
} from '../garden/copy';
import { GROUP_STEP, stepIsSpent } from '../garden/group';
import { textStyle, useThemed } from '../theme';
import { Band } from '../ui/band';
import { PrimaryButton } from '../ui/controls';
import { CountedField } from '../ui/counted-field';
import { PROSE_MEASURE } from '../ui/prose';
import { PushedScreen } from '../ui/pushed-screen';

/**
 * Adding more plants to a group.
 *
 * The captain's playtest of 11 September 2026 asked for "a button to 'add more'
 * instead of a plus and minus", and for what stands behind that button to be "a
 * form so we can inform the user if adding more may cause issues with the current
 * container or not". So the count is asked here rather than moved on the plant,
 * and the whole reason it is a screen of its own is the sentence in the middle of
 * it: a stepper on the plant answered a press with a number and said nothing at
 * all about the bed it was filling.
 *
 * It is a pushed screen rather than a sheet for the reason the plant it was
 * opened from is one: what it says is longer than a strip over the top of
 * something else, and the answer is not recorded until it is committed, so the
 * screen needs a control to commit on and a bar to leave by.
 *
 * The order is the same argument the plant makes. Where the plant is comes
 * first, because a pushed screen has to stand on its own and the gardener is
 * about to fill that container. The question is next, because it is what they
 * came to answer. What the container makes of the answer is last, because it
 * moves with the number above it and a sentence that changes has to be read
 * after the thing that changed it.
 *
 * This file draws and decides nothing: `garden/add-more.ts` answers what the
 * container makes of it, and every sentence comes from a copy module.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    body: {
      gap: tokens.space.lg,
    },
    // Where the plant is, under the bar that asks the question. The same line
    // the plant's own screen opens on, drawn the same way, because a gardener
    // who pressed `Add more` on that screen has to be looking at the same bed.
    stands: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The screen the `Add more` control opens.
 *
 * @param props.form - The form, as a value.
 * @param props.onAdding - How far one press of the counted field moves it.
 * @param props.onAdd - Commits it.
 * @param props.onBack - The way back to the plant.
 */
export function AddMoreScreen({
  form,
  onAdding,
  onAdd,
  onBack,
}: {
  readonly form: AddMoreForm;
  readonly onAdding: (step: number) => void;
  readonly onAdd: () => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <PushedScreen
      backLabel={BACK_FROM_ADD_MORE}
      foot={<PrimaryButton label={THAT_IS_HOW_MANY_MORE} onPress={onAdd} />}
      onBack={onBack}
      title={HOW_MANY_MORE}
    >
      <View style={styles.body}>
        <Text style={styles.stands}>{plantStandsIn(form.spaceName, form.containerLabel)}</Text>
        <CountedField
          fewerDisabled={stepIsSpent(form.adding, -GROUP_STEP)}
          fewerLabel={ONE_FEWER}
          moreLabel={ONE_MORE}
          noun={form.cropName}
          onFewer={() => {
            onAdding(-GROUP_STEP);
          }}
          onMore={() => {
            onAdding(GROUP_STEP);
          }}
          value={form.adding}
        />
        {/* The one sentence this screen exists for. It is the band rather than a
            paragraph because it is a fact about the garden that nobody is in
            trouble over, and it carries no control because the control is the
            one pinned under it: a warning here is never a refusal. */}
        <Band hue={form.note.hue} mark={form.note.mark} sentence={form.note.sentence} />
      </View>
    </PushedScreen>
  );
}
