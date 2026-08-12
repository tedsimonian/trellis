import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { Task, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { weatherTag } from '../day/card';
import {
  BACK,
  COULD_NOT_DO_THIS_TODAY,
  KNOW_IT_WORKED,
  THE_FIGURES,
  WHY_NOW,
  donePrimaryLabel,
} from '../day/copy';
import { taskDetail, type TaskDetail } from '../day/detail';
import type { Season } from '../day/season';
import type { DayScreen } from '../day/state';
import { useAnswering, type Answering } from '../day/use-answering';
import { useDay } from '../day/use-day';
import { HIDE_THE_REASON } from '../garden/copy';
import { textStyle, useScheme, useThemed } from '../theme';
import { DisclosedRegion, DisclosureButton, PrimaryButton } from '../ui/controls';
import { DayPickerSheet } from '../ui/day-picker';
import { BackIcon } from '../ui/icons';
import { Pressable } from '../ui/pressable';
import { TaskFigures } from '../ui/task-figures';
import { WhenQuestion } from '../ui/when-question';
import { WindowBar } from '../ui/window-bar';

/**
 * The task detail view: where a gardener goes when the card is not enough.
 *
 * The card says the one thing to do. This says exactly how to do it, with every
 * figure the crop record holds behind that job, the reason it is being asked for
 * now, and what the gardener should be able to see if it worked. It is the only
 * screen in the product allowed to be long, and it is closed by default so it
 * never reads that way.
 *
 * **The order is fixed**, because a gardener who opened this screen has one
 * question and the answer to it is almost always a number: the headline, the
 * same window bar the card carries, the whole instruction, the figures, the two
 * explanations behind their own controls, what success looks like, the action,
 * and the way out. Nothing on this screen opens another screen; both disclosures
 * expand in place, so every part of a job is one tap away and one tap back.
 *
 * **The headline is byte for byte the card's.** It is set at `titleLarge`, in
 * the text family, which is where the design system's own card for this screen
 * sets it. The day's stage is the one surface that promotes a headline to the
 * serif, and it does that because the job is the subject of the whole screen
 * there; here the job is the subject of a document about it.
 *
 * **The action is the card's action.** The design system states it outright:
 * the same primary control as the card, and tapping it here does exactly what
 * tapping it there does. So it carries the same label the card's does, asks the
 * same question of a job answered after its window closed, and files the same
 * answer, all through `useAnswering`, which is the one place that flow lives.
 * Answering closes this screen, because the job it is about has been answered.
 *
 * **This screen pays the phone's own bottom inset itself.** The tab bar is not
 * drawn while it is up, so nothing else on the screen is reserving room for
 * Android's navigation, and a control that ended level with the last of the
 * content would end under it.
 */

/**
 * How far the back control is pulled towards the screen's edge, in dp.
 *
 * `.btn-icon` is a 48 by 48 target carrying a 24 glyph, set at `margin: -12px`
 * so that the glyph rather than the target sits on the gutter. Half the
 * difference between the two, which is what centres the glyph in the target,
 * and it is stated rather than typed as a number for that reason.
 */
const BACK_TARGET_INSET = (tokens.touch.min - tokens.icon.size.md) / 2;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The bar over the surface. `.appbar` on the detail card carries nothing but
    // the way back: no title, because the headline three lines below it is the
    // title and drawing it twice would say the job is two jobs.
    bar: {
      alignItems: 'center',
      flexDirection: 'row',
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    back: {
      alignItems: 'center',
      height: tokens.touch.min,
      justifyContent: 'center',
      marginLeft: -BACK_TARGET_INSET,
      width: tokens.touch.min,
    },
    backPressed: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.sm,
    },
    // The escape at the foot of the screen, which is the same answer the card's
    // quiet control gives. It stands clear of the primary above it rather than
    // under its edge.
    escape: {
      marginTop: tokens.space.xs,
    },
    headline: {
      ...textStyle('titleLarge'),
      color: color('text.primary', scheme),
    },
    instruction: {
      ...textStyle('bodyMedium'),
      color: color('text.primary', scheme),
      marginTop: tokens.space.md,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // A panel title, at the step the Garden tab already sets one: a legend over
    // a block, muted, and never a heading that competes with the job's own.
    panelTitle: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      marginBottom: tokens.space.xs,
      marginTop: tokens.space.md,
    },
    primary: {
      marginTop: tokens.space.lg,
    },
    // The reason, which is the second of the two disclosures. A hairline above
    // it is what separates the how from the why: they are two different
    // questions from two different gardeners, and the rule says so without a
    // heading over either.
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
      color: color('text.secondary', scheme),
    },
    window: {
      marginTop: tokens.space.sm,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** The way back to the day, which is one of the three glyphs allowed to stand alone. */
function BackControl({ onPress }: { readonly onPress: () => void }): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityLabel={BACK}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
    >
      <BackIcon color={color('text.primary', scheme)} size={tokens.icon.size.md} />
    </Pressable>
  );
}

/**
 * One disclosure and whatever it opens.
 *
 * Closed by default, always. A gardener who already knows how to thin must
 * never scroll past an explanation of it, and an expanded-by-default control is
 * that failure with extra steps.
 *
 * @param props.closed - What the control says while the region is shut.
 * @param props.open - What it says once the region is showing, which is what the
 *        next press will do.
 * @param props.text - The explanation.
 */
function Disclosure({
  closed,
  open,
  text,
}: {
  readonly closed: string;
  readonly open: string;
  readonly text: string;
}): React.JSX.Element {
  const [showing, setShowing] = useState(false);
  return (
    <View>
      <DisclosureButton
        expanded={showing}
        label={showing ? open : closed}
        onPress={() => {
          setShowing((was) => !was);
        }}
      />
      {showing ? <DisclosedRegion text={text} /> : null}
    </View>
  );
}

/**
 * The figures, under their own legend, or nothing at all.
 *
 * A record that answered none of the questions draws no panel rather than an
 * empty one. A legend over nothing is the screen saying it has something it has
 * not got.
 */
function Figures({ rows }: { readonly rows: TaskDetail['figures'] }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (rows.length === 0) return null;
  return (
    <>
      <Text style={styles.panelTitle}>{THE_FIGURES}</Text>
      <TaskFigures rows={rows} />
    </>
  );
}

/**
 * The two explanations, each behind its own closed control.
 *
 * The how and the why are two different questions from two different gardeners,
 * and the hairline between them is what says so without a heading over either.
 */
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

/** Everything between the app bar and the action, in the order the system fixes. */
function DetailBody({ detail }: { readonly detail: TaskDetail }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const { task } = detail;

  return (
    <>
      <Text style={styles.headline}>{task.headline}</Text>
      {detail.bar === null ? null : (
        <View style={styles.window}>
          <WindowBar bar={detail.bar} tag={weatherTag(task)} />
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

/**
 * The action at the foot of the screen, which is the card's action.
 *
 * The same primary the card carries, the same question a job answered after its
 * window closed is asked, and the same quiet way out, all through the one hook
 * that files an answer.
 */
function DetailFooter({ answering }: { readonly answering: Answering }): React.JSX.Element {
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
        <PrimaryButton label={donePrimaryLabel(answering.windowClosed)} onPress={answering.done} />
      </View>
      <View style={styles.escape}>
        <DisclosureButton label={COULD_NOT_DO_THIS_TODAY} onPress={answering.defer} />
      </View>
    </>
  );
}

/** The bounded list of days a late job can be filed on, or nothing. */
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

/** One job on the stage, with the instant the day settled on. */
interface OnTheStage {
  readonly task: Task;
  readonly at: Date;
}

/**
 * The job this screen is about, or null where the day is not on it.
 *
 * Two cases and one answer. The day is read from device storage and takes a
 * frame, and a job that has just been answered is no longer on the stage; both
 * are the screen having nothing to draw, and neither is an error.
 *
 * The instant travels with the job rather than being read again, because every
 * figure of time on this screen has to come out of the same reading the card
 * behind it came out of.
 *
 * @param screen - The day, or null until device storage has been read.
 * @param taskId - The job the card handed over.
 * @returns The job and the instant, or null.
 */
function onTheStage(screen: DayScreen | null, taskId: string): OnTheStage | null {
  if (screen?.stage.kind !== 'working') return null;
  const { task } = screen.stage;
  return task.id === taskId ? { task, at: screen.at } : null;
}

/** What the drawn screen needs, once the job behind it is known to exist. */
interface TaskInFullProps extends OnTheStage {
  /** The season the job came out of, which the figures table reads. */
  readonly season: Season;
  /** Today, as the phone's own calendar states it, which an answer is filed against. */
  readonly today: string;
  readonly units: UnitPreferences;
  readonly onClose: () => void;
}

/**
 * The screen itself, drawn against a job that exists.
 *
 * Separate from the component below so that the question of whether there is a
 * job at all is asked once, in one place, and never again on the way down. A
 * screen that carried a job which might be absent would answer it at every
 * figure it drew.
 */
function TaskInFull({
  task,
  at,
  season,
  today,
  units,
  onClose,
}: TaskInFullProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const insets = useSafeAreaInsets();
  const answering = useAnswering(task, at, today, onClose);

  // The screen's own gap under the last control, above whatever the phone
  // reserves for its own navigation. The tab bar is not drawn here, so this is
  // the only thing paying that inset.
  const footPadding = insets.bottom + tokens.space.lg;

  return (
    <View style={styles.page}>
      <View style={styles.bar}>
        <BackControl onPress={onClose} />
      </View>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: footPadding }]}>
        <DetailBody detail={taskDetail(season, task, at, units)} />
        <DetailFooter answering={answering} />
      </ScrollView>
      <PickerOver answering={answering} />
    </View>
  );
}

/**
 * The task detail view.
 *
 * @param props.taskId - The job this screen is about, which the card handed over.
 * @param props.units - The gardener's two unit settings, which every figure is written in.
 * @param props.onClose - The way back to the day.
 */
export function TaskDetailScreen({
  taskId,
  units,
  onClose,
}: {
  readonly taskId: string;
  readonly units: UnitPreferences;
  readonly onClose: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const day = useDay(units);
  const stage = onTheStage(day.screen, taskId);

  // The canvas, for the frame device storage takes and for the frame between an
  // answer landing and this screen closing itself.
  if (stage === null) return <View style={styles.page} />;

  return (
    <TaskInFull
      at={stage.at}
      onClose={onClose}
      season={day.season}
      task={stage.task}
      today={day.today}
      units={units}
    />
  );
}
