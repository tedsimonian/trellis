import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { Ask, AskAnswers } from '../garden/ask';
import { textStyle, useThemed } from '../ui/theme';
import { ChoiceList } from '../ui/answer-choices';
import { CountConfirm } from '../garden/containers/container-count-answer';
import { PushedScreen } from '../ui/pushed-screen';
import { BodyText } from '../ui/body-text';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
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
  consequenceOf,
}: {
  readonly title: string;
  readonly backLabel: string;
  readonly ask: Ask;
  readonly onAnswer: (value: string) => void;
  readonly onBack: () => void;
  readonly consequenceOf?: ((count: number) => string | null) | undefined;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <PushedScreen backLabel={backLabel} onBack={onBack} title={title}>
      <View>
        <Text style={styles.ask}>{ask.title}</Text>
        {ask.body === null ? null : <Text style={styles.body}>{ask.body}</Text>}
        <Answers answered={ask.answered} consequenceOf={consequenceOf} onAnswer={onAnswer} />
        {ask.note === null ? null : (
          <BodyText style={styles.note} tone="muted">
            {ask.note}
          </BodyText>
        )}
      </View>
    </PushedScreen>
  );
}

function Answers({
  answered,
  onAnswer,
  consequenceOf,
}: {
  readonly answered: AskAnswers;
  readonly onAnswer: (value: string) => void;
  readonly consequenceOf?: ((count: number) => string | null) | undefined;
}): React.JSX.Element {
  if (answered.kind === 'count')
    return (
      <CountConfirm
        confirm={answered.confirm}
        consequenceOf={consequenceOf}
        kind={answered.counting}
        onConfirm={onAnswer}
        room={null}
        standing={answered.standing}
      />
    );
  return (
    <ChoiceList leading onPick={onAnswer} options={answered.options} standing={answered.standing} />
  );
}
