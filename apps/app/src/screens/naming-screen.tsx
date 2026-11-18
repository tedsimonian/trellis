import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { NAME_MAX_CHARS } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { nameCounter, CALL_IT_THAT } from '../garden/copy';
import { nameTyped, type NameRow } from '../garden/naming';
import { textStyle, useThemed } from '../ui/theme';
import { PrimaryButton } from '../ui/controls';
import { ListedBlock } from '../ui/listed-block';
import { PushedScreen } from '../ui/pushed-screen';
import { TextField } from '../ui/text-field';
import { BACK } from '../ui/copy';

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
  const { given, shut } = nameTyped(typed);
  const call = (): void => {
    if (given !== null) onName(given);
  };
  return (
    <PushedScreen
      backLabel={BACK}
      foot={
        <>
          <PrimaryButton disabled={given === null} label={CALL_IT_THAT} onPress={call} />
          {shut === null ? null : <Text style={styles.shut}>{shut}</Text>}
        </>
      }
      body="listed"
      onBack={onBack}
      title={row.label}
    >
      <ListedBlock>
        <Text style={styles.ask}>{row.question}</Text>
        <TextField
          cap={NAME_MAX_CHARS}
          focusAndSelect
          counted={nameCounter(typed.length, NAME_MAX_CHARS)}
          label={row.question}
          labelled={false}
          onChange={setTyped}
          onSubmit={call}
          returnKeyType="done"
          value={typed}
        />
      </ListedBlock>
    </PushedScreen>
  );
}
