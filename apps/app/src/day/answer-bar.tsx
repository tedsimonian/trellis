import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { Task } from '@trellis/domain';

import type { Confirmation, ConfirmationDegree } from './confirmation';
import { offersEveryDay } from './every-day';
import { asksIfFinished, endsThePlanting, takingOutAfter } from './finished';
import { offersTheLastOfIt } from './last-of-it';
import { moveOfferedBy } from './moving';
import type { Season } from '../model/season';
import type { Removal } from '../model/what-goes';
import {
  DONE,
  EVERY_DAY,
  FINISHED_ANSWERS,
  LAST_OF_IT,
  NOT_TODAY,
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
        confirmation={confirmation}
        offersEveryDay={offersEveryDay(task)}
        offersLastOfIt={offersTheLastOfIt(task, season)}
        offersMove={moveOfferedBy(task, season) !== null}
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
  readonly asksIfFinished: boolean;
  readonly offersEveryDay: boolean;
  readonly offersLastOfIt: boolean;
  readonly offersMove: boolean;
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
    return (
      <ConfirmationAnswers
        asks={confirmation.asks}
        degrees={confirmation.degrees}
        onAnswer={answering.answerDegree}
        onDefer={answering.defer}
      />
    );
  }
  return <TaskAnswers answering={answering} {...rest} />;
}

function TaskAnswers({
  answering,
  asksIfFinished: finishing,
  onFinished,
  ...rest
}: Omit<AnswersProps, 'confirmation'>): React.JSX.Element {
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
  onMove,
  onDone,
}: Omit<AnswersProps, 'confirmation' | 'asksIfFinished' | 'onFinished'>): React.JSX.Element {
  return (
    <>
      <PrimaryButton label={DONE} onPress={onDone} />
      {everyDay ? <OutlineButton label={EVERY_DAY} onPress={answering.everyDay} /> : null}
      {offersLastOfIt ? <OutlineButton label={LAST_OF_IT} onPress={answering.finish} /> : null}
      {offersMove ? <OutlineButton label={PUT_IT_SOMEWHERE_ELSE} onPress={onMove} /> : null}
      <QuietButton label={NOT_TODAY} onPress={answering.defer} />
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
  asks,
  degrees,
  onAnswer,
  onDefer,
}: {
  readonly asks: Confirmation['asks'];
  readonly degrees: readonly ConfirmationDegree[];
  readonly onAnswer: (degree: ConfirmationDegree) => void;
  readonly onDefer: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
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
      {asks === 'plant' ? (
        <View style={styles.deferralUnderAPair}>
          <QuietButton label={NOT_TODAY} onPress={onDefer} />
        </View>
      ) : null}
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
      <PrimaryButton label={FINISHED_ANSWERS.finished} onPress={onFinished} />
      <QuietButton label={FINISHED_ANSWERS.moreToCome} onPress={onMoreToCome} />
      <View style={styles.deferralUnderAPair}>
        <QuietButton label={NOT_TODAY} onPress={onDefer} />
      </View>
    </>
  );
}
