import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Ask, AskAnswers } from '../garden/ask';
import { textStyle, useThemed } from '../ui/theme';
import { ChoiceButton, PrimaryButton } from '../ui/controls';
import { CountAnswer } from '../garden/count-answer';
import { PushedScreen } from '../ui/pushed-screen';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    answers: {
      gap: tokens.space.xs,
      paddingTop: tokens.space.md,
    },
    ask: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
    },
    body: {
      ...textStyle('bodyLarge'),
      color: color('text.secondary', scheme),
      paddingTop: tokens.space.sm,
    },
    note: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      paddingTop: tokens.space.md,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function AskScreen({
  title,
  backLabel,
  ask,
  onAnswer,
  onBack,
}: {
  readonly title: string;
  readonly backLabel: string;
  readonly ask: Ask;
  readonly onAnswer: (value: string) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <PushedScreen backLabel={backLabel} onBack={onBack} title={title}>
      <View>
        <Text style={styles.ask}>{ask.title}</Text>
        {ask.body === null ? null : <Text style={styles.body}>{ask.body}</Text>}
        <Answers answered={ask.answered} onAnswer={onAnswer} />
        {ask.note === null ? null : <Text style={styles.note}>{ask.note}</Text>}
      </View>
    </PushedScreen>
  );
}

function Answers({
  answered,
  onAnswer,
}: {
  readonly answered: AskAnswers;
  readonly onAnswer: (value: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  if (answered.kind === 'count') return <CountedAnswer answered={answered} onAnswer={onAnswer} />;
  return (
    <View style={styles.answers}>
      {answered.options.map((option) => (
        <ChoiceButton
          key={option.value}
          label={option.label}
          leading
          onPress={() => {
            onAnswer(option.value);
          }}
          {...(answered.standing === null ? {} : { selected: answered.standing === option.value })}
        />
      ))}
    </View>
  );
}

function CountedAnswer({
  answered,
  onAnswer,
}: {
  readonly answered: Extract<AskAnswers, { readonly kind: 'count' }>;
  readonly onAnswer: (value: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [count, setCount] = useState(answered.standing);
  return (
    <>
      <CountAnswer count={count} kind={answered.counting} onCount={setCount} room={null} />
      <View style={styles.answers}>
        <PrimaryButton
          label={answered.confirm}
          onPress={() => {
            onAnswer(String(count));
          }}
        />
      </View>
    </>
  );
}
