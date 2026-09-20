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
import { textStyle, useThemed } from '../ui/theme';
import { Band } from '../ui/band';
import { PrimaryButton } from '../ui/controls';
import { CountedField } from '../ui/counted-field';
import { PROSE_MEASURE } from '../ui/prose';
import { PushedScreen } from '../ui/pushed-screen';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    body: {
      gap: tokens.space.lg,
    },
    stands: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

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
        <Band hue={form.note.hue} mark={form.note.mark} sentence={form.note.sentence} />
      </View>
    </PushedScreen>
  );
}
