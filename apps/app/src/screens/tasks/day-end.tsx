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
  settled,
  stage,
  filed,
  today,
  onMore,
}: {
  readonly screen: DayScreenModel;
  readonly settled: string;
  readonly stage: Extract<Stage, { readonly kind: 'list' }>;
  readonly filed: CalendarDay | null;
  readonly today: CalendarDay;
  readonly onMore: () => void;
}): React.JSX.Element {
  return (
    <>
      <FinishedStatement
        filed={filed}
        screen={screen}
        settled={settled}
        stage={stage}
        today={today}
      />
      {stage.moreCount === 0 ? null : (
        <ChoiceButton label={showMoreLabel(stage.moreCount)} onPress={onMore} />
      )}
    </>
  );
}

function FinishedStatement({
  screen,
  settled,
  stage,
  filed,
  today,
}: {
  readonly screen: DayScreenModel;
  readonly settled: string;
  readonly stage: Extract<Stage, { readonly kind: 'list' }>;
  readonly filed: CalendarDay | null;
  readonly today: CalendarDay;
}): React.JSX.Element | null {
  const styles = useThemed(TASKS_THEMES);
  if (stage.first !== null) return null;
  return (
    <View style={styles.finished}>
      <Statement
        detail={filed === null ? null : filedOnLine(filed, today)}
        next={stage.moreCount === 0 ? screen.next : null}
        sentence={finishedSentence(settled, stage.waitingCount)}
        today={today}
      />
    </View>
  );
}
