import { color, tokens } from '@trellis/design-tokens';
import type { Exposure, GreenhouseStructure, UnitPreferences } from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import {
  GREENHOUSE_STRUCTURE_BODY,
  GREENHOUSE_STRUCTURE_LABEL,
  GREENHOUSE_STRUCTURE_QUESTION,
  INDOORS,
  IN_A_GREENHOUSE,
  NEXT,
  OUTDOORS,
  START_WITH_ONE,
  WHERE_IT_GROWS,
} from '../../garden/onboarding-copy';
import {
  COUNT_OPENS_AT,
  countWithin,
  onboardingQuestionsFor,
  type SettingUpQuestion,
} from '../../garden/questions';
import type { OnboardingHandle } from '../../garden/use-onboarding';
import { useScheme } from '../../ui/theme';
import { CHOICE_GLYPH_SIZE, ChoiceButton, PrimaryButton } from '../../ui/controls';
import { BandAnswers } from '../../garden/band-answers';
import { CountAnswer } from '../../garden/count-answer';
import { BedIcon, PotIcon, WindowIcon } from '../../ui/icons';
import { Question } from '../../garden/onboarding';

const styles = StyleSheet.create({
  answers: {
    gap: tokens.space.xs,
    marginTop: tokens.space.md,
  },
});

const GROW_CHOICES = [
  { value: 'outdoor', label: OUTDOORS, glyph: BedIcon },
  { value: 'greenhouse', label: IN_A_GREENHOUSE, glyph: WindowIcon },
  { value: 'indoor', label: INDOORS, glyph: PotIcon },
] as const;

export function GrowScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const scheme = useScheme();
  return (
    <>
      <Question
        body={flow.state.kind === 'first-garden' ? START_WITH_ONE : null}
        title={WHERE_IT_GROWS}
      />
      <View style={styles.answers}>
        {GROW_CHOICES.map(({ value, label, glyph: Glyph }) => (
          <ChoiceButton
            icon={<Glyph color={color('text.primary', scheme)} size={CHOICE_GLYPH_SIZE} />}
            key={value}
            label={label}
            onPress={() => {
              flow.choose({ exposure: value satisfies Exposure });
            }}
            leading
            selected={flow.state.answers.exposure === value}
          />
        ))}
      </View>
    </>
  );
}

export function GreenhouseScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const structures = Object.entries(GREENHOUSE_STRUCTURE_LABEL);
  return (
    <>
      <Question body={GREENHOUSE_STRUCTURE_BODY} title={GREENHOUSE_STRUCTURE_QUESTION} />
      <View style={styles.answers}>
        {structures.map(([value, label]) => (
          <ChoiceButton
            key={value}
            label={label}
            onPress={() => {
              flow.choose({ greenhouseStructure: value as GreenhouseStructure });
            }}
            selected={flow.state.answers.greenhouseStructure === value}
          />
        ))}
      </View>
    </>
  );
}

export function QuestionScreen({
  flow,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const { answers, cursor } = flow.state;
  if (answers.exposure === null) return <></>;
  const question = onboardingQuestionsFor(answers.exposure, answers.containerKind)[cursor.question];
  if (question === undefined) return <></>;
  return (
    <>
      <Question body={question.body} title={question.title} />
      <QuestionAnswers flow={flow} question={question} units={units} />
    </>
  );
}

function QuestionAnswers({
  flow,
  question,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly question: SettingUpQuestion;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const { answers } = flow.state;
  if (question.answered.kind === 'count') {
    return (
      <CountAnswer
        count={answers.count}
        kind={answers.containerKind}
        onCount={(count) => {
          flow.answer({ count });
        }}
        room={flow.room.containers}
      />
    );
  }
  return (
    <BandAnswers
      onAnswer={(value) => {
        flow.choose({ [question.id]: valueOf(question, value) });
      }}
      question={question}
      standing={String(answers[question.id] ?? '')}
      units={units}
    />
  );
}

export function QuestionFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const { count } = flow.state.answers;
  return (
    <PrimaryButton
      label={NEXT}
      onPress={() => {
        flow.choose({ count: countWithin(count ?? COUNT_OPENS_AT, flow.room.containers) });
      }}
    />
  );
}

function valueOf(question: SettingUpQuestion, value: string): string | number {
  return question.id === 'count' ? Number(value) : value;
}
