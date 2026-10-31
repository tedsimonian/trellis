import { color } from '@trellis/design-tokens';
import type { Exposure, GreenhouseStructure } from '@trellis/domain';

import {
  GREENHOUSE,
  GREENHOUSE_HEATED_BODY,
  GREENHOUSE_HEATED_LABEL,
  GREENHOUSE_HEATED_QUESTION,
  GREENHOUSE_STRUCTURE_BODY,
  GREENHOUSE_STRUCTURE_LABEL,
  GREENHOUSE_STRUCTURE_QUESTION,
  INDOORS,
  OUTDOORS,
  PURPOSE_LABEL,
  START_WITH_ONE,
  WHAT_TO_GROW,
  THERMOMETER_BODY,
  THERMOMETER_LABEL,
  THERMOMETER_QUESTION,
  WHERE_IT_GROWS,
} from '../../garden/onboarding-copy';
import {
  GREENHOUSE_HEATED_ANSWERS,
  PURPOSE_ANSWERS,
  THERMOMETER_ANSWERS,
  type GreenhouseHeatedAnswer,
  type PurposeAnswer,
  type ThermometerAnswer,
} from '../../model/answers';
import type { OnboardingHandle } from '../../garden/use-onboarding';
import { useScheme } from '../../ui/theme';
import { CHOICE_GLYPH_SIZE, ChoiceButton } from '../../ui/controls';
import { AnswerStack, ChoiceList } from '../../ui/answers';
import { BedIcon, PotIcon, WindowIcon } from '../../ui/icons';
import { Question } from '../../garden/onboarding';

const GROW_CHOICES = [
  { value: 'indoor', label: INDOORS, glyph: PotIcon },
  { value: 'outdoor', label: OUTDOORS, glyph: BedIcon },
  { value: 'greenhouse', label: GREENHOUSE, glyph: WindowIcon },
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
              flow.choose({ exposure: value satisfies Exposure });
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

const HEATED_CHOICES = GREENHOUSE_HEATED_ANSWERS.map((value) => ({
  value,
  label: GREENHOUSE_HEATED_LABEL[value],
}));

export function HeatedScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  return (
    <>
      <Question body={GREENHOUSE_HEATED_BODY} title={GREENHOUSE_HEATED_QUESTION} />
      <ChoiceList
        onPick={(greenhouseHeated: GreenhouseHeatedAnswer) => {
          flow.choose({ greenhouseHeated });
        }}
        options={HEATED_CHOICES}
        standing={flow.state.answers.greenhouseHeated}
      />
    </>
  );
}

const THERMOMETER_CHOICES = THERMOMETER_ANSWERS.map((value) => ({
  value,
  label: THERMOMETER_LABEL[value],
}));

export function ThermometerScreen({
  flow,
}: {
  readonly flow: OnboardingHandle;
}): React.JSX.Element {
  return (
    <>
      <Question body={THERMOMETER_BODY} title={THERMOMETER_QUESTION} />
      <ChoiceList
        onPick={(greenhouseThermometer: ThermometerAnswer) => {
          flow.choose({ greenhouseThermometer });
        }}
        options={THERMOMETER_CHOICES}
        standing={flow.state.answers.greenhouseThermometer}
      />
    </>
  );
}

const PURPOSE_CHOICES = PURPOSE_ANSWERS.map((value) => ({
  value,
  label: PURPOSE_LABEL[value],
}));

export function GoalScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  return (
    <>
      <Question body={null} title={WHAT_TO_GROW} />
      <ChoiceList
        onPick={(purpose: PurposeAnswer) => {
          flow.choose({ purpose });
        }}
        options={PURPOSE_CHOICES}
        standing={flow.state.answers.purpose}
      />
    </>
  );
}
