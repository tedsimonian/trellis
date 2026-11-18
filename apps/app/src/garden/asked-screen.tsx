import { tokens } from '@trellis/design-tokens';
import { color, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useScheme, useThemed } from '../ui/theme';
import { ListedBlock } from '../ui/listed-block';
import { ChoiceButton } from '../ui/controls';
import { PROSE_MEASURE } from '../ui/prose';
import { PlusIcon } from '../ui/icons';
import { PushedScreen } from '../ui/pushed-screen';
import { BodyText } from '../ui/body-text';

export interface AskedChoice<Key extends string> {
  readonly key: Key;
  readonly label: string;
  readonly caption?: string;
  readonly selected?: boolean;
  readonly disabled?: boolean;
}

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    answers: {
      gap: tokens.space.xs,
      paddingTop: tokens.space.md,
    },
    body: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
    },
    quiet: {
      paddingTop: tokens.space.md,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function AddChoice({
  label,
  onPress,
}: {
  readonly label: string;
  readonly onPress: () => void;
}): React.JSX.Element {
  const scheme = useScheme();
  return (
    <ChoiceButton
      icon={<PlusIcon color={color('text.primary', scheme)} size={tokens.icon.size.md} />}
      label={label}
      leading
      onPress={onPress}
    />
  );
}

function AskedChoices<Key extends string>({
  choices,
  add,
  onAnswer,
}: {
  readonly choices: readonly AskedChoice<Key>[];
  readonly add: Parameters<typeof AddChoice>[0] | null;
  readonly onAnswer: (key: Key) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.answers}>
      {choices.map(({ key, ...look }) => (
        <ChoiceButton
          key={key}
          leading
          onPress={() => {
            onAnswer(key);
          }}
          {...look}
        />
      ))}
      {add === null ? null : <AddChoice {...add} />}
    </View>
  );
}

export function AskedScreen<Key extends string>({
  subject,
  backLabel,
  question,
  body,
  reason,
  choices,
  promise,
  add = null,
  onAnswer,
  onBack,
}: {
  readonly subject: string;
  readonly backLabel: string;
  readonly question: string;
  readonly body: string;
  readonly reason: string | null;
  readonly choices: readonly AskedChoice<Key>[];
  readonly promise: string | null;
  readonly add?: Parameters<typeof AddChoice>[0] | null;
  readonly onAnswer: (key: Key) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <PushedScreen
      backLabel={backLabel}
      body="listed"
      onBack={onBack}
      subtitle={subject}
      title={question}
    >
      <ListedBlock>
        <Text style={styles.body}>{body}</Text>
        {reason === null ? null : (
          <BodyText style={styles.quiet} tone="muted">
            {reason}
          </BodyText>
        )}
        <AskedChoices add={add} choices={choices} onAnswer={onAnswer} />
        {promise === null ? null : (
          <BodyText style={styles.quiet} tone="muted">
            {promise}
          </BodyText>
        )}
      </ListedBlock>
    </PushedScreen>
  );
}
