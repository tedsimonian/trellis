import type { CalendarDay } from '@trellis/domain';
import { View } from 'react-native';

import { filedOnLine, finishedSentence, showMoreLabel } from '../../day/copy';
import type { DayScreenModel, Stage } from '../../day/day-screen-model';
import { Statement } from '../../message/statements';
import { ChoiceButton } from '../../ui/controls';
import { useThemed } from '../../ui/theme';
import { TASKS_THEMES } from './styles';

export function DayEnd({
  screen,
  stage,
  filed,
  today,
  onMore,
}: {
  readonly screen: DayScreenModel;
  readonly stage: Extract<Stage, { readonly kind: 'list' }>;
  readonly filed: CalendarDay | null;
  readonly today: CalendarDay;
  readonly onMore: () => void;
}): React.JSX.Element {
  return (
    <>
      <FinishedStatement filed={filed} screen={screen} stage={stage} today={today} />
      {stage.hasMore ? (
        <ChoiceButton label={showMoreLabel(stage.waitingCount)} onPress={onMore} />
      ) : null}
    </>
  );
}

function FinishedStatement({
  screen,
  stage,
  filed,
  today,
}: {
  readonly screen: DayScreenModel;
  readonly stage: Extract<Stage, { readonly kind: 'list' }>;
  readonly filed: CalendarDay | null;
  readonly today: CalendarDay;
}): React.JSX.Element | null {
  const styles = useThemed(TASKS_THEMES);
  if (stage.first !== null || (stage.hasMore && stage.waitingCount === 0)) return null;
  return (
    <View style={styles.finished}>
      <Statement
        detail={filed === null ? null : filedOnLine(filed, today)}
        next={stage.hasMore ? null : screen.next}
        sentence={finishedSentence(stage.waitingCount)}
        today={today}
      />
    </View>
  );
}
