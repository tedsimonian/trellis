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
import { NEXT, QUESTION_LABEL, questionCount } from '../onboarding/copy';
import { askedNumber, COUNT_OPENS_AT } from '../onboarding/questions';
import { textStyle, useThemed } from '../theme';
import { BandAnswers } from '../ui/band-answers';
import { PrimaryButton } from '../ui/controls';
import { CountAnswer } from '../ui/count-answer';
import { Question as QuestionHeading } from '../ui/onboarding';
import { GrowingBody } from './onboarding/crops';
import type { Shortlist } from '../onboarding/shortlist';
import { PushedScreen } from '../ui/pushed-screen';

/**
 * The three questions behind the control at the foot of the container list.
 *
 * `garden-containers.html` draws it as setting up's own step 3 with the counter
 * on and the two shade questions taken off, so this file draws exactly what
 * `screens/onboarding/space.tsx` draws for one question and decides nothing:
 * `garden/add-container.ts` answers which screens there are and
 * `onboarding/questions.ts` holds every word.
 *
 * The counter counts to three on every route, which is why it is a constant
 * here where setting up reads the exposure: the two questions that come and go
 * at setting up are both about the place, and neither is asked about a container
 * joining a bed that already has one.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The answers, at the gap step 3 puts between two of them.
    answers: {
      gap: tokens.space.xs,
      paddingTop: tokens.space.md,
    },
    // The counter, at `labelSmall` in `text.muted`, which is the step and the
    // ink the design system gives a kicker over a question.
    kicker: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The frame every screen of this flow is drawn in.
 *
 * One frame rather than one per screen, because the counter is the same claim on
 * all of them: what number this question is out of three, and the one word
 * `QUESTION_LABEL` gives that ordinal. Both screens of question six carry that
 * ordinal, so both draw the same line, and a second copy of it would be a second
 * place for the two screens of one question to come to count differently.
 *
 * @param props.question - The question being asked, which names the ordinal.
 * @param props.questions - Every screen this run will show, which the counter ranks against.
 * @param props.onBack - The way back, which is the last question or the list.
 * @param props.children - What this particular screen asks.
 */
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

/**
 * One of those three questions.
 *
 * @param props.answers - What has been said so far.
 * @param props.question - The question being asked.
 * @param props.questions - Every screen this run will show, which is what the
 *        counter ranks the question being asked against.
 * @param props.room - What the plan has left, which narrows how many may be
 *        answered. Null on a count means no ceiling and offer everything.
 * @param props.units - The gardener's two settings, which pick the band table.
 * @param props.onAnswer - What pressing an answer does.
 * @param props.onBack - The way back, which is the last question or the list.
 */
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
  /** Every screen this run will show, which is what the counter ranks against. */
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

/**
 * The answers to one of those questions: a list on two of the three, and the
 * counting panel on the other.
 *
 * The same split setting up makes, drawn by the same component, because a
 * container joining a bed is described in the words setting up describes the
 * first one in.
 *
 * @param props.answers - What has been said so far.
 * @param props.question - The question being asked.
 * @param props.room - How many more containers the plan holds, or null where it
 *        sets no ceiling, which is every plan today.
 * @param props.units - The gardener's two settings, which pick the band table.
 * @param props.onAnswer - What answering it does.
 */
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

/**
 * How many of them, and the one control on this flow that moves it forward.
 *
 * The count stands in this screen's own state rather than in the route's
 * parameters, because a press of the panel is not an answer yet: this flow
 * records an answer by pushing the next question, and pushing a screen per press
 * of a stepper would put a run of forty containers forty screens deep. The
 * answer is the Next, and it is the answer the route stores.
 *
 * The plan's own room is passed and the panel reads it, because the route
 * asking before the flow opens is not the whole answer here: this flow adds one
 * container to a bed that already has some, so what is left is a figure the
 * question itself has to respect. No plan sets one today.
 *
 * @param props.held - What the route already recorded, or null on a fresh run.
 * @param props.kind - What the container is, which names what is being counted.
 * @param props.room - How many more containers the plan holds, or null.
 * @param props.onAnswer - What pressing on records.
 */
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

/**
 * The second screen of question six: what is already growing in the container.
 *
 * The same list setting up draws, from the same component, because a gardener
 * describing a container joining a bed they already have is answering the same
 * question about the same kind of thing. The kicker is the one the question
 * before it drew, unchanged, because it is the same question: both screens carry
 * ordinal six, so the counter still reads three of three.
 *
 * The names stand in this screen's own state for the reason `CountAnswers` holds
 * the count in its own: this flow records an answer by pushing the next screen,
 * and pushing one per crop named would put a bed of four crops four screens
 * deep. The Next is the answer, and it is what writes the whole run.
 *
 * @param props.list - The crops, narrowed to this container on this day.
 * @param props.question - The question this is the second screen of, for the counter.
 * @param props.questions - Every screen this run showed, which the counter ranks against.
 * @param props.onFinish - What pressing on does, which is writing the container and its plants.
 * @param props.onBack - The way back, which is the question that opened this.
 */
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
