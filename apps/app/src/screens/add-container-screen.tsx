import { color, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  CONTAINERS_ASK,
  mayBeLeftUnsaid,
  type AddContainerAnswers,
  type ContainerAskScreen,
} from '../garden/add-container';
import { ADD_A_CONTAINER, BACK_FROM_CONTAINERS } from '../garden/copy';
import type { FlowRoom } from '../entitlement/caps';
import {
  HOW_FAR_ALONG_EACH,
  NEXT,
  QUESTION_LABEL,
  questionCount,
  SKIP_THIS_FOR_NOW,
  TELL_ME_HOW_FAR_ALONG,
} from '../garden/onboarding-copy';
import { alongChoicesFor } from '../garden/route';
import { JUST_STARTED, type GrowingAnswer, type HowFarAlong } from '../model/answers';
import { useHardwareBack } from '../ui/use-hardware-back';
import { askedNumber } from '../garden/questions';
import { textStyle, useThemed } from '../ui/theme';
import { BandAnswers } from '../garden/band-answers';
import { AnswerStack } from '../ui/answers';
import { PrimaryButton, QuietButton } from '../ui/controls';
import { CountConfirm } from '../garden/count-answer';
import { Card, Question as QuestionHeading } from '../garden/onboarding';
import { GrowingBody } from './onboarding/crops';
import { AlongChoices } from './onboarding/route';
import type { Shortlist } from '../garden/shortlist';
import { PushedScreen } from '../ui/pushed-screen';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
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
  onSkip,
}: {
  readonly answers: AddContainerAnswers;
  readonly question: ContainerAskScreen;
  readonly questions: readonly ContainerAskScreen[];
  readonly room: FlowRoom;
  readonly units: UnitPreferences;
  readonly onAnswer: (value: string) => void;
  readonly onBack: () => void;
  readonly onSkip: () => void;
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
      {mayBeLeftUnsaid(question) ? (
        <QuietButton label={SKIP_THIS_FOR_NOW} onPress={onSkip} />
      ) : null}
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
      <CountConfirm
        confirm={NEXT}
        kind={answers.containerKind}
        onConfirm={onAnswer}
        room={room}
        standing={answers.count}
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
  readonly onFinish: (named: readonly GrowingAnswer[]) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const [named, setNamed] = useState<readonly GrowingAnswer[]>([]);
  const [asking, setAsking] = useState(false);
  const back = asking
    ? () => {
        setAsking(false);
      }
    : onBack;
  useHardwareBack(back);
  return (
    <ContainerQuestion onBack={back} question={question} questions={questions}>
      {asking ? (
        <AlongBody
          list={list}
          named={named}
          onAlong={(slug, along) => {
            setNamed((held) => held.map((one) => (one.slug === slug ? { ...one, along } : one)));
          }}
        />
      ) : (
        <GrowingBody
          list={list}
          named={named.map((one) => one.slug)}
          onName={(slug) => {
            setNamed((held) =>
              held.some((one) => one.slug === slug)
                ? held.filter((one) => one.slug !== slug)
                : [...held, { slug, along: JUST_STARTED }],
            );
          }}
        />
      )}
      <AnswerStack>
        <PrimaryButton
          label={NEXT}
          onPress={() => {
            if (asking || named.length === 0) onFinish(named);
            else setAsking(true);
          }}
        />
      </AnswerStack>
    </ContainerQuestion>
  );
}

function AlongBody({
  list,
  named,
  onAlong,
}: {
  readonly list: Shortlist;
  readonly named: readonly GrowingAnswer[];
  readonly onAlong: (slug: string, along: HowFarAlong) => void;
}): React.JSX.Element {
  return (
    <>
      <QuestionHeading body={TELL_ME_HOW_FAR_ALONG} title={HOW_FAR_ALONG_EACH} />
      {named.map((one) => {
        const crop = list.catalogue.find((row) => row.crop.slug === one.slug)?.crop;
        if (crop === undefined) return null;
        return (
          <Card heading={crop.common_name} key={one.slug}>
            <AlongChoices
              choices={alongChoicesFor(crop)}
              onChoose={(along) => {
                onAlong(one.slug, along);
              }}
              standing={one.along}
            />
          </Card>
        );
      })}
    </>
  );
}
