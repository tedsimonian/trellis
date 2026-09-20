import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { CalendarDay, Task, UnitPreferences } from '@trellis/domain';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  COULD_NOT_DO_THIS_TODAY,
  KNOW_IT_WORKED,
  LAST_OF_IT,
  PUT_IT_SOMEWHERE_ELSE,
  TAB_LABELS,
  THE_FIGURES,
  WHY_NOW,
} from '../day/copy';
import { taskDetail, type TaskDetail } from '../day/detail';
import { offersTheLastOfIt } from '../day/last-of-it';
import { moveOfferedBy } from '../day/moving';
import type { Season } from '../model/season';
import type { DayScreen } from '../day/state';
import { useAnswering, type Answering } from '../day/use-answering';
import { useDay } from '../day/use-day';
import { HIDE_THE_REASON } from '../garden/copy';
import { useRestNotice } from '../garden/use-rest-notice';
import { textStyle, useThemed } from '../ui/theme';
import { BACK } from '../ui/copy';
import { BackControl } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { Disclosure, DisclosureButton, OutlineButton, PrimaryButton } from '../ui/controls';
import { DayPickerSheet } from '../day/day-picker';
import { FiguresTable } from '../ui/figures-table';
import { useFootPadding } from '../ui/screen-edges';
import { WhenQuestion } from '../day/when-question';
import { WindowBar } from '../day/window-bar';
import { PROSE_MEASURE } from '../ui/prose';
import { theDayStillCarries } from '../day/still-carries';

import { MissingAnswerScreen } from './missing-answer-screen';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    bar: {
      alignItems: 'center',
      flexDirection: 'row',
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    escape: {
      marginTop: tokens.space.xs,
    },
    headline: {
      ...textStyle('titleLarge'),
      color: color('text.primary', scheme),
    },
    instruction: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.primary', scheme),
      marginTop: tokens.space.md,
    },
    block: {
      flex: 1,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    panelTitle: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      marginBottom: tokens.space.xs,
      marginTop: tokens.space.md,
    },
    primary: {
      marginTop: tokens.space.lg,
    },
    reason: {
      borderTopColor: color('border.hairline', scheme),
      borderTopWidth: tokens.border.hairline,
      marginTop: tokens.space.xs,
      paddingTop: tokens.space.sm,
    },
    scroll: {
      paddingHorizontal: tokens.layout.screenGutter,
    },
    success: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
    },
    window: {
      marginTop: tokens.space.sm,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function Figures({ rows }: { readonly rows: TaskDetail['figures'] }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (rows.length === 0) return null;
  return (
    <>
      <Text style={styles.panelTitle}>{THE_FIGURES}</Text>
      <FiguresTable columns="answerLed" rows={rows} />
    </>
  );
}

function Explanations({
  technique,
  whyNow,
}: {
  readonly technique: TaskDetail['technique'];
  readonly whyNow: string | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      {technique === null ? null : (
        <Disclosure closed={technique.question} open={technique.hide} text={technique.method} />
      )}
      {whyNow === null ? null : (
        <View style={styles.reason}>
          <Disclosure closed={WHY_NOW} open={HIDE_THE_REASON} text={whyNow} />
        </View>
      )}
    </>
  );
}

function DetailBody({ detail }: { readonly detail: TaskDetail }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const { task } = detail;

  return (
    <>
      <Text style={styles.headline}>{task.headline}</Text>
      {detail.bar === null ? null : (
        <View style={styles.window}>
          <WindowBar bar={detail.bar} />
        </View>
      )}
      <Text style={styles.instruction}>{detail.instruction}</Text>
      <Figures rows={detail.figures} />
      <Explanations technique={detail.technique} whyNow={detail.whyNow} />
      <Text style={styles.panelTitle}>{KNOW_IT_WORKED}</Text>
      <Text style={styles.success}>{task.success_criterion}</Text>
    </>
  );
}

function DetailFooter({
  answering,
  label,
  offersLastOfIt,
  offersMove,
  onMove,
}: {
  readonly answering: Answering;
  readonly label: string;
  readonly offersLastOfIt: boolean;
  readonly offersMove: boolean;
  readonly onMove: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  if (answering.asking) {
    return (
      <View style={styles.primary}>
        <WhenQuestion onAnswer={answering.answerWhen} onPickADay={answering.pickADay} />
      </View>
    );
  }
  return (
    <>
      <View style={styles.primary}>
        <PrimaryButton label={label} onPress={answering.done} />
      </View>
      {offersLastOfIt ? (
        <View style={styles.primary}>
          <OutlineButton label={LAST_OF_IT} onPress={answering.finish} />
        </View>
      ) : null}
      {offersMove ? (
        <View style={styles.primary}>
          <OutlineButton label={PUT_IT_SOMEWHERE_ELSE} onPress={onMove} />
        </View>
      ) : null}
      <View style={styles.escape}>
        <DisclosureButton label={COULD_NOT_DO_THIS_TODAY} onPress={answering.defer} />
      </View>
    </>
  );
}

function PickerOver({ answering }: { readonly answering: Answering }): React.JSX.Element | null {
  if (answering.picker === null) return null;
  return (
    <DayPickerSheet
      onDismiss={answering.dismissPicker}
      onPick={(date) => {
        answering.answerWhen({ kind: 'picked', date });
      }}
      picker={answering.picker}
    />
  );
}

interface JobOnTheDay {
  readonly task: Task;
  readonly at: Date;
}

function jobInFront(
  screen: DayScreen | null,
  season: Season,
  openJobs: readonly Task[] | null,
  taskId: string,
): JobOnTheDay | Absence {
  if (screen === null || openJobs === null) return 'reading';
  const task = theDayStillCarries(season, openJobs, taskId);
  return task === null ? 'moved-on' : { task, at: screen.at };
}

type Absence = 'reading' | 'moved-on';

interface TaskInFullProps extends JobOnTheDay {
  readonly season: Season;
  readonly today: CalendarDay;
  readonly units: UnitPreferences;
  readonly onClose: () => void;
  readonly onMovePlant: (taskId: string) => void;
}

function TaskInFull({
  task,
  at,
  season,
  today,
  units,
  onClose,
  onMovePlant,
}: TaskInFullProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const answering = useAnswering(task, at, today, onClose);

  const footPadding = useFootPadding(tokens.space.lg);
  const detail = taskDetail(season, task, at, units);

  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <View style={styles.bar}>
          <BackControl label={BACK} onPress={onClose} />
        </View>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: footPadding }]}>
          <DetailBody detail={detail} />
          <DetailFooter
            answering={answering}
            label={detail.primaryLabel}
            offersLastOfIt={offersTheLastOfIt(task, season)}
            offersMove={moveOfferedBy(task, season) !== null}
            onMove={() => {
              onMovePlant(task.id);
            }}
          />
        </ScrollView>
      </ContentBlock>
      <PickerOver answering={answering} />
    </View>
  );
}

export function TaskDetailScreen({
  taskId,
  units,
  onClose,
  onMovePlant,
}: {
  readonly taskId: string;
  readonly units: UnitPreferences;
  readonly onClose: () => void;
  readonly onMovePlant: (taskId: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const day = useDay(units, useRestNotice());
  const inFront = jobInFront(day.screen, day.season, day.openJobs, taskId);

  if (inFront === 'reading') return <View style={styles.page} />;

  if (inFront === 'moved-on') {
    return (
      <MissingAnswerScreen
        backLabel={BACK}
        missing="job"
        onBack={onClose}
        title={TAB_LABELS.tasks}
      />
    );
  }

  return (
    <TaskInFull
      at={inFront.at}
      onClose={onClose}
      onMovePlant={onMovePlant}
      season={day.season}
      task={inFront.task}
      today={day.today}
      units={units}
    />
  );
}
