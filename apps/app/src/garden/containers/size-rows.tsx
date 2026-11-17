import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  isSizeRow,
  sizeSaidOf,
  type AddContainerAnswers,
  type SizeAnswerId,
  type SizeSaid,
} from '../add-container';
import { ACROSS_THE_TOP_ROW, CONTAINER_ROW_LABEL, NEXT } from '../setup/onboarding-copy';
import type { Question } from '../questions';
import { AnswerStack } from '../../ui/answer-choices';
import { ChoiceButton, PrimaryButton } from '../../ui/controls';
import { textStyle, useThemed } from '../../ui/theme';
import { bandChoicesFor } from './size-band-choices';

const ROW_LABEL: Readonly<Record<SizeAnswerId, string>> = {
  planterSize: ACROSS_THE_TOP_ROW,
  lengthBandId: CONTAINER_ROW_LABEL.lengthBandId,
  widthBandId: CONTAINER_ROW_LABEL.widthBandId,
  depthBandId: CONTAINER_ROW_LABEL.depthBandId,
};

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    rows: {
      gap: tokens.space.md,
      marginTop: tokens.space.md,
    },
    label: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
      marginBottom: tokens.space.xs,
    },
    choices: {
      columnGap: tokens.touch.gap,
      flexDirection: 'row',
      flexWrap: 'wrap',
      rowGap: tokens.touch.gap,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function SizeRows({
  rows,
  answers,
  units,
  onDone,
}: {
  readonly rows: readonly Question[];
  readonly answers: AddContainerAnswers;
  readonly units: UnitPreferences;
  readonly onDone: (said: SizeSaid) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [said, setSaid] = useState<SizeSaid>(sizeSaidOf(answers));
  return (
    <>
      <View style={styles.rows}>
        {rows.filter(isSizeRow).map((row) => {
          const id = row.id;
          return (
            <View key={id}>
              <Text style={styles.label}>{ROW_LABEL[id]}</Text>
              <View style={styles.choices}>
                {bandChoicesFor(row, units).map((option) => (
                  <ChoiceButton
                    key={option.value}
                    label={option.label}
                    onPress={() => {
                      setSaid((current) => ({
                        ...current,
                        [id]: current[id] === option.value ? null : option.value,
                      }));
                    }}
                    selected={said[id] === option.value}
                  />
                ))}
              </View>
            </View>
          );
        })}
      </View>
      <AnswerStack>
        <PrimaryButton
          label={NEXT}
          onPress={() => {
            onDone(said);
          }}
        />
      </AnswerStack>
    </>
  );
}
