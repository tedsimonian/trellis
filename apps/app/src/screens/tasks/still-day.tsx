import type { CalendarDay } from '@trellis/domain';
import { ScrollView, View } from 'react-native';

import { GO_TO_GARDEN, REST_SENTENCE, tasksPausedLine } from '../../day/copy';
import type { DayScreenModel } from '../../day/day-screen-model';
import { Statement } from '../../message/statements';
import { ChoiceButton } from '../../ui/controls';
import { useThemed } from '../../ui/theme';
import { ClosedSowings } from './closed-sowings';
import { PausedNote } from './paused-note';
import { ResumeButtons } from './resume-buttons';
import { TASKS_THEMES } from './styles';

export function StillDay({
  screen,
  header,
  notice,
  ask,
  setup,
  today,
  onOpenGarden,
  onResume,
}: {
  readonly screen: DayScreenModel;
  readonly header: React.JSX.Element;
  readonly notice: React.JSX.Element;
  readonly ask: React.JSX.Element;
  readonly setup: React.JSX.Element;
  readonly today: CalendarDay;
  readonly onOpenGarden: () => void;
  readonly onResume: (spaceId: string) => void;
}): React.JSX.Element {
  const styles = useThemed(TASKS_THEMES);
  const { paused } = screen;
  return (
    <>
      <ScrollView contentContainerStyle={styles.stage}>
        {header}
        <View style={styles.stageBody}>
          {notice}
          {ask}
          {paused.all ? (
            <Statement
              next={null}
              paused
              sentence={tasksPausedLine(paused.spaces.map(({ name }) => name))}
              today={today}
            />
          ) : (
            <Statement
              detail={screen.restReason}
              next={screen.next}
              sentence={REST_SENTENCE}
              today={today}
            />
          )}
          {paused.all ? null : <PausedNote paused={paused} />}
          <ClosedSowings lines={[...screen.closedSowings, ...screen.hardeningWaits]} />
          {setup}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <ResumeButtons onResume={onResume} screen={screen} />
        <ChoiceButton label={GO_TO_GARDEN} onPress={onOpenGarden} />
      </View>
    </>
  );
}
