import type { CalendarDay, UnitPreferences } from '@trellis/domain';
import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

import type { DayScreenModel, Stage } from '../../day/day-screen-model';
import type { DayHandle } from '../../day/use-day';
import type { Removal } from '../../model/what-goes';
import { useThemed } from '../../ui/theme';
import { useClearOfSnackbar } from '../../ui/use-clear-of-snackbar';
import { ClosedSowings } from './closed-sowings';
import { DayEnd } from './day-end';
import { DayList } from './day-list';
import { openTaskOf } from './open-task-of';
import { PausedNote } from './paused-note';
import { ResumeButtons } from './resume-buttons';
import { TASKS_THEMES } from './styles';

const SCROLL_EVENT_MILLISECONDS = 100;

export function ListDay({
  screen,
  stage,
  day,
  units,
  settledHead,
  header,
  notice,
  ask,
  onOpenTask,
  onTakeOut,
  onResume,
  onMovePlant,
}: {
  readonly screen: DayScreenModel;
  readonly stage: Extract<Stage, { readonly kind: 'list' }>;
  readonly day: DayHandle;
  readonly units: UnitPreferences;
  readonly settledHead: string;
  readonly header: React.JSX.Element;
  readonly notice: React.JSX.Element;
  readonly ask: React.JSX.Element;
  readonly onOpenTask: (taskId: string) => void;
  readonly onTakeOut: (removal: Removal) => void;
  readonly onResume: (spaceId: string) => void;
  readonly onMovePlant: (taskId: string) => void;
}): React.JSX.Element {
  const styles = useThemed(TASKS_THEMES);
  const [chosen, setChosen] = useState<string | null>(null);
  const [filed, setFiled] = useState<CalendarDay | null>(null);
  const scroll = useRef<ScrollView | null>(null);
  const clear = useClearOfSnackbar(scroll);

  return (
    <ScrollView
      contentContainerStyle={styles.list}
      onLayout={clear.onViewport}
      onScroll={clear.onScroll}
      ref={scroll}
      scrollEventThrottle={SCROLL_EVENT_MILLISECONDS}
    >
      {header}
      {notice}
      <PausedNote paused={screen.paused} />
      <ResumeButtons onResume={onResume} screen={screen} />
      <ClosedSowings lines={[...screen.closedSowings, ...screen.hardeningWaits]} />
      <DayList
        at={screen.at}
        onChoose={setChosen}
        onFiled={setFiled}
        onAnswersLayout={clear.onAnswersLayout}
        onLayout={clear.onOpenLayout}
        onMovePlant={onMovePlant}
        onOpenTask={onOpenTask}
        onTakeOut={onTakeOut}
        open={openTaskOf(stage.rows, stage.first, chosen)}
        rows={stage.rows}
        season={day.season}
        today={day.today}
        units={units}
      />
      {ask}
      <DayEnd
        filed={filed}
        onMore={day.showMore}
        screen={screen}
        settled={settledHead}
        stage={stage}
        today={day.today}
      />
      <View style={{ height: clear.clearance }} />
    </ScrollView>
  );
}
