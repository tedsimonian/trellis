import type { UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { View } from 'react-native';

import {
  CONTAINERS_ASK,
  mayBeLeftUnsaid,
  type AddContainerAnswers,
  type ContainerAskScreenModel,
  type SizeSaid,
} from '../garden/add-container';
import { ADD_A_CONTAINER } from '../garden/copy';
import type { FlowRoom } from '../entitlement/caps';
import {
  HOW_FAR_ALONG_EACH,
  NEXT,
  QUESTION_LABEL,
  stepCount,
  SKIP_THIS_FOR_NOW,
  TELL_ME_HOW_FAR_ALONG,
} from '../garden/setup/onboarding-copy';
import { alongChoicesFor } from '../garden/setup/starting-route';
import { JUST_STARTED, type GrowingAnswer, type HowFarAlong } from '../model/onboarding-answers';
import { useHardwareBack } from '../ui/use-hardware-back';
import type { StepProgress } from '../garden/setup/onboarding-flow';
import { sentenceCase } from '../model/words';
import { BandAnswers } from '../garden/containers/size-band-answers';
import { SizeRows } from '../garden/containers/size-rows';
import { AnswerStack } from '../ui/answer-choices';
import { PrimaryButton, QuietButton } from '../ui/controls';
import { CountConfirm } from '../garden/containers/container-count-answer';
import { StepBar } from '../garden/setup/onboarding-frame';
import { Card } from '../ui/card';
import { QuestionHeading } from '../ui/question-heading';
import { GrowingBody } from './onboarding/crops';
import { AlongChoices } from './onboarding/starting-route';
import type { Shortlist } from '../garden/shortlist/shortlist';
import { PushedScreen } from '../ui/pushed-screen';
import { BACK } from '../ui/copy';

function stepsOf(
  questions: readonly ContainerAskScreenModel[],
  question: ContainerAskScreenModel,
): StepProgress {
  const numbers = [...new Set(questions.map((one) => one.question))];
  const at = Math.max(numbers.indexOf(question.question), 0);
  return {
    name: sentenceCase(QUESTION_LABEL[question.question - 1] ?? ''),
    count: stepCount(at + 1, CONTAINERS_ASK),
    filled: at,
    total: CONTAINERS_ASK,
  };
}

function ContainerQuestion({
  question,
  questions,
  onBack,
  children,
}: {
  readonly question: ContainerAskScreenModel;
  readonly questions: readonly ContainerAskScreenModel[];
  readonly onBack: () => void;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  return (
    <PushedScreen backLabel={BACK} onBack={onBack} title={ADD_A_CONTAINER}>
      <View>
        <StepBar gutter={0} steps={stepsOf(questions, question)} />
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
  onSize,
  onBack,
  onSkip,
}: {
  readonly answers: AddContainerAnswers;
  readonly question: ContainerAskScreenModel;
  readonly questions: readonly ContainerAskScreenModel[];
  readonly room: FlowRoom;
  readonly units: UnitPreferences;
  readonly onAnswer: (value: string) => void;
  readonly onSize: (said: SizeSaid) => void;
  readonly onBack: () => void;
  readonly onSkip: () => void;
}): React.JSX.Element {
  return (
    <ContainerQuestion onBack={onBack} question={question} questions={questions}>
      <QuestionHeading above="label" body={question.body} title={question.title} />
      <Answers
        answers={answers}
        onAnswer={onAnswer}
        onSize={onSize}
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
  onSize,
}: {
  readonly answers: AddContainerAnswers;
  readonly question: ContainerAskScreenModel;
  readonly room: number | null;
  readonly units: UnitPreferences;
  readonly onAnswer: (value: string) => void;
  readonly onSize: (said: SizeSaid) => void;
}): React.JSX.Element {
  if (question.answered.kind === 'size') {
    return (
      <SizeRows answers={answers} onDone={onSize} rows={question.answered.rows} units={units} />
    );
  }
  if (question.answered.kind === 'count') {
    return (
      <CountConfirm
        confirm={NEXT}
        kind={answers.containerKind}
        type={answers.containerType}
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
      standing={standingOf(answers, question)}
      units={units}
    />
  );
}

function standingOf(answers: AddContainerAnswers, question: ContainerAskScreenModel): string {
  return question.id === 'size' ? '' : String(answers[question.id] ?? '');
}

export function AddContainerGrowingScreen({
  list,
  question,
  questions,
  onFinish,
  onBack,
}: {
  readonly list: Shortlist;
  readonly question: ContainerAskScreenModel;
  readonly questions: readonly ContainerAskScreenModel[];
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
            setNamed((named) => named.map((one) => (one.slug === slug ? { ...one, along } : one)));
          }}
        />
      ) : (
        <GrowingBody
          list={list}
          named={named.map((one) => one.slug)}
          onName={(slug) => {
            setNamed((named) =>
              named.some((one) => one.slug === slug)
                ? named.filter((one) => one.slug !== slug)
                : [...named, { slug, along: JUST_STARTED }],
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
