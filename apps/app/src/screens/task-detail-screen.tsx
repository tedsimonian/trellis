import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { CalendarDay, Task, UnitPreferences } from '@trellis/domain';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { DETAILS, KNOW_IT_WORKED, TAB_LABELS, WHY_NOW } from '../day/copy';
import { AnswerBar } from '../day/answer-bar';
import { confirmationOf } from '../day/confirmation';
import { StatusLine } from '../day/status-line';
import { taskDetail, type TaskDetail } from '../day/detail';
import type { Season } from '../model/season';
import type { DayScreenModel } from '../day/day-screen-model';
import { useAnswering, type Answering } from '../day/use-answering';
import type { Removal } from '../model/what-goes';
import { useDay } from '../day/use-day';
import { HIDE_THE_REASON } from '../garden/copy';
import { useRestNotice } from '../garden/rest/use-rest-notice';
import { textStyle, useThemed } from '../ui/theme';
import { BACK } from '../ui/copy';
import { BackControl } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { Disclosure } from '../ui/controls';
import { DayPickerSheet } from '../day/day-picker';
import { FiguresTable } from '../ui/figures-table';
import { useFootPadding } from '../ui/screen-edges';
import { ScrollEdge, useScrollEdges } from '../ui/scroll-edge';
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
    batch: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    headline: {
      ...textStyle('displayStage'),
      color: color('text.primary', scheme),
    },
    instruction: {
      ...textStyle('bodyLarge'),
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
    answers: {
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
      <Text style={styles.panelTitle}>{DETAILS}</Text>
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
        <View style={technique === null ? undefined : styles.reason}>
          <Disclosure closed={WHY_NOW} open={HIDE_THE_REASON} text={whyNow} />
        </View>
      )}
    </>
  );
}

const GET_TEMPLATE_PREFIX = 'acquire.';

function isGetTask(task: Task): boolean {
  return task.template_id.startsWith(GET_TEMPLATE_PREFIX);
}

function DetailBody({ detail }: { readonly detail: TaskDetail }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const { task } = detail;

  return (
    <>
      <StatusLine
        mark={detail.kicker.mark}
        phrase={detail.kicker.phrase}
        role={detail.kicker.role}
      />
      <Text style={styles.headline}>{task.headline}</Text>
      {detail.batch === null ? null : <Text style={styles.batch}>{detail.batch}</Text>}
      {detail.bar === null ? null : (
        <View style={styles.window}>
          <WindowBar bar={detail.bar} />
        </View>
      )}
      <Text style={styles.instruction}>{detail.instruction}</Text>
      <Figures rows={detail.figures} />
      <Explanations technique={detail.technique} whyNow={detail.whyNow} />
      {isGetTask(task) ? null : (
        <>
          <Text style={styles.panelTitle}>{KNOW_IT_WORKED}</Text>
          <Text style={styles.success}>{task.success_criterion}</Text>
        </>
      )}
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
  screen: DayScreenModel | null,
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
  readonly onTakeOut: (removal: Removal) => void;
}

function TaskInFull({
  task,
  at,
  season,
  today,
  units,
  onClose,
  onMovePlant,
  onTakeOut,
}: TaskInFullProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const confirmation = confirmationOf(task, season, units, today);
  const answering = useAnswering(task, at, today, onClose, confirmation);

  const footPadding = useFootPadding(tokens.space.lg);
  const detail = taskDetail(season, task, at, units);
  const edges = useScrollEdges();

  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <View style={styles.bar}>
          <BackControl label={BACK} onPress={onClose} />
        </View>
        <ScrollEdge shown={edges.above} />
        <ScrollView
          {...edges.scrollProps}
          contentContainerStyle={[styles.scroll, { paddingBottom: footPadding }]}
        >
          <DetailBody detail={detail} />
          <View style={styles.answers}>
            <AnswerBar
              answering={answering}
              confirmation={confirmation}
              onMovePlant={onMovePlant}
              onTakeOut={onTakeOut}
              season={season}
              task={task}
            />
          </View>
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
  onTakeOut,
}: {
  readonly taskId: string;
  readonly units: UnitPreferences;
  readonly onClose: () => void;
  readonly onMovePlant: (taskId: string) => void;
  readonly onTakeOut: (removal: Removal) => void;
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
      onTakeOut={onTakeOut}
      season={day.season}
      task={inFront.task}
      today={day.today}
      units={units}
    />
  );
}
