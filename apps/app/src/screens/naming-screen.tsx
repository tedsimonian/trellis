import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { GARDENER_LABEL_MAX_CHARS } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { nameCounter, BACK_FROM_NAME, CALL_IT_THAT, NOTHING_TO_CALL_IT_YET } from '../garden/copy';
import { nameGiven, type NameRow } from '../garden/naming';
import { textStyle, useThemed } from '../theme';
import { PrimaryButton } from '../ui/controls';
import { PushedScreen } from '../ui/pushed-screen';
import { TextField } from '../ui/text-field';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    ask: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
      marginBottom: tokens.space.md,
    },
    shut: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function NamingScreen({
  row,
  onName,
  onBack,
}: {
  readonly row: NameRow;
  readonly onName: (name: string) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [typed, setTyped] = useState(row.label);
  const given = nameGiven(typed);
  const call = (): void => {
    if (given !== null) onName(given);
  };
  return (
    <PushedScreen
      backLabel={BACK_FROM_NAME}
      foot={
        <>
          <PrimaryButton disabled={given === null} label={CALL_IT_THAT} onPress={call} />
          {given === null ? <Text style={styles.shut}>{NOTHING_TO_CALL_IT_YET}</Text> : null}
        </>
      }
      listed
      onBack={onBack}
      title={row.label}
    >
      <View>
        <Text style={styles.ask}>{row.question}</Text>
        <TextField
          cap={GARDENER_LABEL_MAX_CHARS}
          counted={nameCounter(typed.length, GARDENER_LABEL_MAX_CHARS)}
          label={row.question}
          labelled={false}
          onChange={setTyped}
          onSubmit={call}
          returnKeyType="done"
          value={typed}
        />
      </View>
    </PushedScreen>
  );
}
