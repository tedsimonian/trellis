import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { AddMoreNote } from '../garden/add-more';
import { ONE_FEWER, ONE_MORE, PLANTS_COUNTED, plantStandsIn } from '../garden/copy';
import { GROUP_STEP, stepIsSpent } from '../garden/group';
import { textStyle, useThemed } from '../ui/theme';
import { Callout } from '../ui/callout';
import { CountedField } from '../ui/counted-field';
import { PROSE_MEASURE } from '../ui/prose';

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

export interface CountedBodyFields {
  readonly spaceName: string;
  readonly containerLabel: string;
  readonly cropName: string;
  readonly note: AddMoreNote | null;
}

export function CountedBody({
  fields,
  value,
  onStep,
  onType,
  onBlank,
}: {
  readonly fields: CountedBodyFields;
  readonly value: number;
  readonly onStep: (step: number) => void;
  readonly onType: (count: number) => void;
  readonly onBlank: (blank: boolean) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.body}>
      <Text style={styles.stands}>{plantStandsIn(fields.spaceName, fields.containerLabel)}</Text>
      <CountedField
        fewerDisabled={stepIsSpent(value, -GROUP_STEP)}
        fewerLabel={ONE_FEWER}
        moreLabel={ONE_MORE}
        noun={PLANTS_COUNTED}
        onFewer={() => {
          onStep(-GROUP_STEP);
        }}
        onBlank={onBlank}
        onMore={() => {
          onStep(GROUP_STEP);
        }}
        onType={onType}
        value={value}
      />
      {fields.note === null ? null : (
        <Callout hue={fields.note.hue} mark={fields.note.mark} sentence={fields.note.sentence} />
      )}
    </View>
  );
}
