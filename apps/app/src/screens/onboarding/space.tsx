import { color } from '@trellis/design-tokens';
import type { Exposure, GreenhouseStructure, UnitPreferences } from '@trellis/domain';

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
import { AnswerStack, ChoiceList } from '../../ui/answers';
import { BandAnswers } from '../../garden/band-answers';
import { CountAnswer } from '../../garden/count-answer';
import { BedIcon, PotIcon, WindowIcon } from '../../ui/icons';
import { Question } from '../../garden/onboarding';
import { backOf, StepFoot } from './step-foot';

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
      <AnswerStack>
        {GROW_CHOICES.map(({ value, label, glyph: Glyph }) => (
          <ChoiceButton
            icon={<Glyph color={color('text.primary', scheme)} size={CHOICE_GLYPH_SIZE} />}
            key={value}
            label={label}
            onPress={() => {
              flow.answer({ exposure: value satisfies Exposure });
            }}
            leading
            selected={flow.state.answers.exposure === value}
          />
        ))}
      </AnswerStack>
    </>
  );
}

const STRUCTURE_CHOICES = Object.entries(GREENHOUSE_STRUCTURE_LABEL).map(([value, label]) => ({
  value: value as GreenhouseStructure,
  label,
}));

export function GreenhouseScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  return (
    <>
      <Question body={GREENHOUSE_STRUCTURE_BODY} title={GREENHOUSE_STRUCTURE_QUESTION} />
      <ChoiceList
        onPick={(greenhouseStructure) => {
          flow.answer({ greenhouseStructure });
        }}
        options={STRUCTURE_CHOICES}
        standing={flow.state.answers.greenhouseStructure}
      />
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
        flow.answer({ [question.id]: valueOf(question, value) });
      }}
      question={question}
      standing={String(answers[question.id] ?? '')}
      units={units}
    />
  );
}

export function CountFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const { count } = flow.state.answers;
  return (
    <StepFoot onBack={backOf(flow)}>
      <PrimaryButton
        label={NEXT}
        onPress={() => {
          flow.answer({ count: countWithin(count ?? COUNT_OPENS_AT, flow.room.containers) });
          flow.next();
        }}
      />
    </StepFoot>
  );
}

function valueOf(question: SettingUpQuestion, value: string): string | number {
  return question.id === 'count' ? Number(value) : value;
}
