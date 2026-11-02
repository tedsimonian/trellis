import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ReadinessMark } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import { HIDE_THE_LIST, I_HAVE_SOME_OF_THEM, I_HAVE_THEM, I_NEED_THEM } from './copy';
import type { PlanterQuestion } from './setup';
import { useShortWindow } from '../layout/use-width';
import { OutlineButton, QuietButton } from '../ui/controls';
import { Pressable } from '../ui/pressable';
import { RaisedCard } from '../ui/raised-card';
import { textStyle, useThemed } from '../ui/theme';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    answers: { flexDirection: 'row', gap: tokens.space.sm },
    answer: { flex: 1 },
    line: {
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.hairline,
      justifyContent: 'center',
      minHeight: tokens.touch.min,
      paddingHorizontal: tokens.space.md,
    },
    linePressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    lineLabel: {
      ...textStyle('titleSmall'),
      color: color('text.primary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function PlanterCard({
  question,
  onAnswerAll,
  onOpenList,
  onHide,
}: {
  readonly question: PlanterQuestion;
  readonly onAnswerAll: (mark: ReadinessMark) => void;
  readonly onOpenList: (spaceId: string) => void;
  readonly onHide: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const short = useShortWindow();
  const openList = (): void => {
    onOpenList(question.spaceId);
  };

  if (short) {
    return (
      <Pressable
        accessibilityLabel={question.heading}
        accessibilityRole="button"
        onPress={openList}
        style={({ pressed }) => [styles.line, pressed && styles.linePressed]}
      >
        <Text numberOfLines={1} style={styles.lineLabel}>
          {question.heading}
        </Text>
      </Pressable>
    );
  }

  return (
    <RaisedCard heading={question.heading} lines={[question.line]}>
      <View style={styles.answers}>
        <View style={styles.answer}>
          <OutlineButton
            label={I_HAVE_THEM}
            onPress={() => {
              onAnswerAll('have_it');
            }}
          />
        </View>
        <View style={styles.answer}>
          <OutlineButton
            label={I_NEED_THEM}
            onPress={() => {
              onAnswerAll('need_it');
            }}
          />
        </View>
      </View>
      <QuietButton label={I_HAVE_SOME_OF_THEM} onPress={openList} />
      <QuietButton label={HIDE_THE_LIST} onPress={onHide} />
    </RaisedCard>
  );
}
