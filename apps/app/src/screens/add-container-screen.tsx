import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import {
  CONTAINERS_ASK,
  type AddContainerAnswers,
  type ContainerAskScreen,
} from '../garden/add-container';
import { ADD_A_CONTAINER, BACK_FROM_CONTAINERS } from '../garden/copy';
import type { FlowRoom } from '../entitlement/caps';
import { bandChoicesFor } from '../onboarding/band-choices';
import { QUESTION_LABEL, questionCount } from '../onboarding/copy';
import { askedNumber, offeredWithin } from '../onboarding/questions';
import { textStyle, useThemed } from '../theme';
import { ContainerRoom } from '../ui/container-room';
import { ChoiceButton } from '../ui/controls';
import { Question as QuestionHeading } from '../ui/onboarding';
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
    // The counter, in the words and at the step setting up's own kicker uses.
    kicker: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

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
  const styles = useThemed(THEMES);
  const answered = answers[question.id];
  const choices = bandChoicesFor(question, units);
  const left = room.containers;
  return (
    <PushedScreen backLabel={BACK_FROM_CONTAINERS} onBack={onBack} title={ADD_A_CONTAINER}>
      <View>
        <Text style={styles.kicker}>
          {`${questionCount(askedNumber(questions, question.question), CONTAINERS_ASK)} · ${QUESTION_LABEL[question.question - 1] ?? ''}`}
        </Text>
        <QuestionHeading above="label" body={question.body} title={question.title} />
        <ContainerRoom choices={choices} question={question} room={left} />
        <View style={styles.answers}>
          {offeredWithin(question, choices, left).map((option) => (
            <ChoiceButton
              key={option.value}
              label={option.label}
              onPress={() => {
                onAnswer(option.value);
              }}
              selected={String(answered) === option.value}
            />
          ))}
        </View>
      </View>
    </PushedScreen>
  );
}
