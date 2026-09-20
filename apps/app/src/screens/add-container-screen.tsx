import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { ContainerKind, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  CONTAINERS_ASK,
  type AddContainerAnswers,
  type ContainerAskScreen,
} from '../garden/add-container';
import { ADD_A_CONTAINER, BACK_FROM_CONTAINERS } from '../garden/copy';
import type { FlowRoom } from '../entitlement/caps';
import { NEXT, QUESTION_LABEL, questionCount } from '../garden/onboarding-copy';
import { askedNumber, COUNT_OPENS_AT } from '../garden/questions';
import { textStyle, useThemed } from '../ui/theme';
import { BandAnswers } from '../garden/band-answers';
import { PrimaryButton } from '../ui/controls';
import { CountAnswer } from '../garden/count-answer';
import { Question as QuestionHeading } from '../garden/onboarding';
import { GrowingBody } from './onboarding/crops';
import type { Shortlist } from '../garden/shortlist';
import { PushedScreen } from '../ui/pushed-screen';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    answers: {
      gap: tokens.space.xs,
      paddingTop: tokens.space.md,
    },
    kicker: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function ContainerQuestion({
  question,
  questions,
  onBack,
  children,
}: {
  readonly question: ContainerAskScreen;
  readonly questions: readonly ContainerAskScreen[];
  readonly onBack: () => void;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <PushedScreen backLabel={BACK_FROM_CONTAINERS} onBack={onBack} title={ADD_A_CONTAINER}>
      <View>
        <Text style={styles.kicker}>
          {`${questionCount(askedNumber(questions, question.question), CONTAINERS_ASK)} · ${QUESTION_LABEL[question.question - 1] ?? ''}`}
        </Text>
        {children}
      </View>
    </PushedScreen>
  );
}

export function AddContainerScreen({
  answers,
  question,
  questions,
  room,
  units,
  onAnswer,
  onBack,
}: {
  readonly answers: AddContainerAnswers;
  readonly question: ContainerAskScreen;
  readonly questions: readonly ContainerAskScreen[];
  readonly room: FlowRoom;
  readonly units: UnitPreferences;
  readonly onAnswer: (value: string) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <ContainerQuestion onBack={onBack} question={question} questions={questions}>
      <QuestionHeading above="label" body={question.body} title={question.title} />
      <Answers
        answers={answers}
        onAnswer={onAnswer}
        question={question}
        room={room.containers}
        units={units}
      />
    </ContainerQuestion>
  );
}

function Answers({
  answers,
  question,
  room,
  units,
  onAnswer,
}: {
  readonly answers: AddContainerAnswers;
  readonly question: ContainerAskScreen;
  readonly room: number | null;
  readonly units: UnitPreferences;
  readonly onAnswer: (value: string) => void;
}): React.JSX.Element {
  if (question.answered.kind === 'count') {
    return (
      <CountAnswers
        held={answers.count}
        kind={answers.containerKind}
        onAnswer={onAnswer}
        room={room}
      />
    );
  }
  return (
    <BandAnswers
      onAnswer={onAnswer}
      question={question}
      standing={String(answers[question.id] ?? '')}
      units={units}
    />
  );
}

function CountAnswers({
  held,
  kind,
  room,
  onAnswer,
}: {
  readonly held: number | null;
  readonly kind: ContainerKind | null;
  readonly room: number | null;
  readonly onAnswer: (value: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [count, setCount] = useState(held ?? COUNT_OPENS_AT);
  return (
    <>
      <CountAnswer count={count} kind={kind} onCount={setCount} room={room} />
      <View style={styles.answers}>
        <PrimaryButton
          label={NEXT}
          onPress={() => {
            onAnswer(String(count));
          }}
        />
      </View>
    </>
  );
}

export function AddContainerGrowingScreen({
  list,
  question,
  questions,
  onFinish,
  onBack,
}: {
  readonly list: Shortlist;
  readonly question: ContainerAskScreen;
  readonly questions: readonly ContainerAskScreen[];
  readonly onFinish: (named: readonly string[]) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [named, setNamed] = useState<readonly string[]>([]);
  return (
    <ContainerQuestion onBack={onBack} question={question} questions={questions}>
      <GrowingBody
        list={list}
        named={named}
        onName={(slug) => {
          setNamed((held) =>
            held.includes(slug) ? held.filter((one) => one !== slug) : [...held, slug],
          );
        }}
      />
      <View style={styles.answers}>
        <PrimaryButton
          label={NEXT}
          onPress={() => {
            onFinish(named);
          }}
        />
      </View>
    </ContainerQuestion>
  );
}
