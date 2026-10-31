import { StyleSheet, View } from 'react-native';
import { tokens } from '@trellis/design-tokens';
import type { ReadinessMark } from '@trellis/domain';

import { HIDE_THE_LIST, I_HAVE_SOME_OF_THEM, I_HAVE_THEM, I_NEED_THEM } from './copy';
import type { PlanterQuestion } from './setup';
import { OutlineButton, QuietButton } from '../ui/controls';
import { RaisedCard } from '../ui/raised-card';

const styles = StyleSheet.create({
  answers: { flexDirection: 'row', gap: tokens.space.sm },
  answer: { flex: 1 },
});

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
      <QuietButton
        label={I_HAVE_SOME_OF_THEM}
        onPress={() => {
          onOpenList(question.spaceId);
        }}
      />
      <QuietButton label={HIDE_THE_LIST} onPress={onHide} />
    </RaisedCard>
  );
}
