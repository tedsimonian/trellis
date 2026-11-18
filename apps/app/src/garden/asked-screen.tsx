import { tokens } from '@trellis/design-tokens';
import { color, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useScheme, useThemed } from '../ui/theme';
import { ListedBlock } from '../ui/listed-block';
import { ChoiceButton } from '../ui/controls';
import { PROSE_MEASURE } from '../ui/prose';
import { PlusIcon } from '../ui/icons';
import { PushedScreen } from '../ui/pushed-screen';

export interface AskedChoice<Key extends string> {
  readonly key: Key;
  readonly label: string;
  readonly caption?: string;
  readonly selected?: boolean;
  readonly disabled?: boolean;
}

interface AddedChoice {
  readonly label: string;
  readonly onPress: () => void;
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
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      paddingTop: tokens.space.md,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function AddChoice({ add }: { readonly add: AddedChoice }): React.JSX.Element {
  const scheme = useScheme();
  return (
    <ChoiceButton
      icon={<PlusIcon color={color('text.primary', scheme)} size={tokens.icon.size.md} />}
      label={add.label}
      leading
      onPress={add.onPress}
    />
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
  readonly add?: AddedChoice | null;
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
        {reason === null ? null : <Text style={styles.quiet}>{reason}</Text>}
        <View style={styles.answers}>
          {choices.map((choice) => (
            <ChoiceButton
              key={choice.key}
              label={choice.label}
              leading
              onPress={() => {
                onAnswer(choice.key);
              }}
              {...(choice.caption === undefined ? {} : { caption: choice.caption })}
              {...(choice.selected === undefined ? {} : { selected: choice.selected })}
              {...(choice.disabled === undefined ? {} : { disabled: choice.disabled })}
            />
          ))}
          {add === null ? null : <AddChoice add={add} />}
        </View>
        {promise === null ? null : <Text style={styles.quiet}>{promise}</Text>}
      </ListedBlock>
    </PushedScreen>
  );
}
