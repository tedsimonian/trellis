import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { Task } from '@trellis/domain';
import { BRING_IN_TEMPLATE } from '@trellis/task-engine';

import type { Confirmation, ConfirmationDegree } from './confirmation';
import { offersEveryDay } from './every-day';
import { hardeningCheckInOf, type HardeningCheckIn } from './hardening-check-in';
import { asksIfFinished, endsThePlanting, takingOutAfter } from './finished';
import { offersTheLastOfIt } from './last-of-it';
import { watchesFlowers } from './flower-watch';
import { moveOfferedBy } from './moving';
import type { Season } from '../model/season';
import type { Removal } from '../model/what-goes';
import {
  BROUGHT_IN,
  COVERED,
  DONE,
  EVERY_DAY,
  FINISHED_ANSWERS,
  HARDENING_CHECK_IN,
  LAST_OF_IT,
  NOT_TODAY,
  OBSERVATION_LABELS,
  PUT_IT_SOMEWHERE_ELSE,
  SOW_AGAIN,
} from './copy';
import type { Answering } from './use-answering';
import { WhenQuestion } from './when-question';
import { textStyle, useThemed } from '../ui/theme';
import { ChoiceButton, OutlineButton, PrimaryButton, QuietButton } from '../ui/controls';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    bar: {
      gap: tokens.touch.gap,
    },
    deferralUnderAPair: { marginTop: tokens.space.xs },
    question: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
      paddingBottom: tokens.space['2xs'],
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export interface AnswerBarProps {
  readonly task: Task;
  readonly season: Season;
  readonly answering: Answering;
  readonly confirmation: Confirmation | null;
  readonly onMovePlant: (taskId: string) => void;
  readonly onTakeOut: (removal: Removal) => void;
}

export function AnswerBar({
  task,
  season,
  answering,
  confirmation,
  onMovePlant,
  onTakeOut,
}: AnswerBarProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.bar}>
      <Answers
        answering={answering}
        asksIfFinished={asksIfFinished(task)}
        checkIn={hardeningCheckInOf(task)}
        confirmation={confirmation}
        offersCover={task.template_id === BRING_IN_TEMPLATE}
        offersEveryDay={offersEveryDay(task, season)}
        offersLastOfIt={offersTheLastOfIt(task, season)}
        offersMove={moveOfferedBy(task, season) !== null}
        watchesFlowers={watchesFlowers(task.template_id)}
        onDone={endsThePlanting(task) ? answering.endThePlanting : answering.done}
        onFinished={() => {
          answering.sayFinished();
          const takingOut = takingOutAfter(task);
          if (takingOut !== null) onTakeOut(takingOut);
        }}
        onMove={() => {
          onMovePlant(task.id);
        }}
      />
    </View>
  );
}

interface AnswersProps {
  readonly answering: Answering;
  readonly confirmation: Confirmation | null;
  readonly checkIn: HardeningCheckIn | null;
  readonly asksIfFinished: boolean;
  readonly offersCover: boolean;
  readonly offersEveryDay: boolean;
  readonly offersLastOfIt: boolean;
  readonly offersMove: boolean;
  readonly watchesFlowers: boolean;
  readonly onMove: () => void;
  readonly onDone: () => void;
  readonly onFinished: () => void;
}

function Answers({ answering, confirmation, ...rest }: AnswersProps): React.JSX.Element {
  if (answering.asking) {
    return <WhenQuestion onAnswer={answering.answerWhen} onPickADay={answering.pickADay} />;
  }
  if (answering.askingToSowAgain) return <SowAgainQuestion onAnswer={answering.answerSowAgain} />;
  if (confirmation !== null) {
    return <ConfirmationAnswers degrees={confirmation.degrees} onAnswer={answering.answerDegree} />;
  }
  return <TaskAnswers answering={answering} {...rest} />;
}

function TaskAnswers({
  answering,
  asksIfFinished: finishing,
  checkIn,
  onFinished,
  ...rest
}: Omit<AnswersProps, 'confirmation'>): React.JSX.Element {
  if (checkIn !== null) return <CheckInAnswers answering={answering} checkIn={checkIn} />;
  if (finishing) {
    return (
      <FinishedAnswers
        onDefer={answering.defer}
        onFinished={onFinished}
        onMoreToCome={answering.sayMoreToCome}
      />
    );
  }
  return <PlainAnswers answering={answering} {...rest} />;
}

function PlainAnswers({
  answering,
  offersEveryDay: everyDay,
  offersLastOfIt,
  offersMove,
  watchesFlowers,
  onMove,
  ...done
}: Omit<
  AnswersProps,
  'confirmation' | 'checkIn' | 'asksIfFinished' | 'onFinished'
>): React.JSX.Element {
  if (watchesFlowers) {
    return (
      <>
        <PrimaryButton label={OBSERVATION_LABELS.seen} onPress={done.onDone} />
        <QuietButton label={OBSERVATION_LABELS.notYet} onPress={answering.defer} />
      </>
    );
  }
  return (
    <>
      <DoneAnswers onCovered={answering.covered} {...done} />
      {everyDay ? <OutlineButton label={EVERY_DAY} onPress={answering.everyDay} /> : null}
      {offersLastOfIt ? <OutlineButton label={LAST_OF_IT} onPress={answering.finish} /> : null}
      {offersMove ? <OutlineButton label={PUT_IT_SOMEWHERE_ELSE} onPress={onMove} /> : null}
      <QuietButton label={NOT_TODAY} onPress={answering.defer} />
    </>
  );
}

function DoneAnswers({
  offersCover,
  onCovered,
  onDone,
}: {
  readonly offersCover: boolean;
  readonly onCovered: () => void;
  readonly onDone: () => void;
}): React.JSX.Element {
  if (!offersCover) return <PrimaryButton label={DONE} onPress={onDone} />;
  return (
    <>
      <PrimaryButton label={BROUGHT_IN} onPress={onDone} />
      <OutlineButton label={COVERED} onPress={onCovered} />
    </>
  );
}

function CheckInAnswers({
  answering,
  checkIn,
}: {
  readonly answering: Answering;
  readonly checkIn: HardeningCheckIn;
}): React.JSX.Element {
  return (
    <>
      <ChoiceButton label={HARDENING_CHECK_IN.keptGoing} onPress={answering.keptGoing} />
      <ChoiceButton label={HARDENING_CHECK_IN.startAgain} onPress={answering.startAgain} />
      {checkIn.plantedLabel === null ? null : (
        <ChoiceButton label={checkIn.plantedLabel} onPress={answering.alreadyPlanted} />
      )}
    </>
  );
}

function SowAgainQuestion({
  onAnswer,
}: {
  readonly onAnswer: (sowAgain: boolean) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      <Text style={styles.question}>{SOW_AGAIN.question}</Text>
      <PrimaryButton
        label={SOW_AGAIN.yes}
        onPress={() => {
          onAnswer(true);
        }}
      />
      <QuietButton
        label={SOW_AGAIN.no}
        onPress={() => {
          onAnswer(false);
        }}
      />
    </>
  );
}

function ConfirmationAnswers({
  degrees,
  onAnswer,
}: {
  readonly degrees: readonly ConfirmationDegree[];
  readonly onAnswer: (degree: ConfirmationDegree) => void;
}): React.JSX.Element {
  return (
    <>
      {degrees.map((degree) => (
        <ChoiceButton
          key={degree.label}
          label={degree.label}
          onPress={() => {
            onAnswer(degree);
          }}
        />
      ))}
    </>
  );
}

function FinishedAnswers({
  onFinished,
  onMoreToCome,
  onDefer,
}: {
  readonly onFinished: () => void;
  readonly onMoreToCome: () => void;
  readonly onDefer: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      <ChoiceButton label={FINISHED_ANSWERS.finished} onPress={onFinished} />
      <ChoiceButton label={FINISHED_ANSWERS.moreToCome} onPress={onMoreToCome} />
      <View style={styles.deferralUnderAPair}>
        <QuietButton label={NOT_TODAY} onPress={onDefer} />
      </View>
    </>
  );
}
