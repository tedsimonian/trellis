import { color } from '@trellis/design-tokens';
import type { Exposure } from '@trellis/domain';

import {
  GREENHOUSE,
  GREENHOUSE_HEATED_BODY,
  GREENHOUSE_HEATED_LABEL,
  GREENHOUSE_HEATED_QUESTION,
  INDOORS,
  OUTDOORS,
  START_WITH_ONE,
  THERMOMETER_BODY,
  THERMOMETER_LABEL,
  THERMOMETER_QUESTION,
  WHERE_IT_GROWS,
} from '../../garden/setup/onboarding-copy';
import {
  GREENHOUSE_HEATED_ANSWERS,
  THERMOMETER_ANSWERS,
  type GreenhouseHeatedAnswer,
  type ThermometerAnswer,
} from '../../model/onboarding-answers';
import type { OnboardingHandle } from '../../garden/setup/use-onboarding';
import { useScheme } from '../../ui/theme';
import { CHOICE_GLYPH_SIZE, ChoiceButton } from '../../ui/controls';
import { AnswerStack, ChoiceList } from '../../ui/answer-choices';
import { BedIcon, PotIcon, WindowIcon } from '../../ui/icons';
import { QuestionHeading } from '../../garden/setup/onboarding-frame';

const GROW_CHOICES = [
  { value: 'indoor', label: INDOORS, glyph: PotIcon },
  { value: 'outdoor', label: OUTDOORS, glyph: BedIcon },
  { value: 'greenhouse', label: GREENHOUSE, glyph: WindowIcon },
] as const;

export function GrowScreen({
  onboarding,
}: {
  readonly onboarding: OnboardingHandle;
}): React.JSX.Element {
  const scheme = useScheme();
  return (
    <>
      <QuestionHeading
        body={onboarding.state.kind === 'first-garden' ? START_WITH_ONE : null}
        title={WHERE_IT_GROWS}
      />
      <AnswerStack>
        {GROW_CHOICES.map(({ value, label, glyph: Glyph }) => (
          <ChoiceButton
            icon={<Glyph color={color('text.primary', scheme)} size={CHOICE_GLYPH_SIZE} />}
            key={value}
            label={label}
            onPress={() => {
              onboarding.choose({ exposure: value satisfies Exposure });
            }}
            leading
            selected={onboarding.state.answers.exposure === value}
          />
        ))}
      </AnswerStack>
    </>
  );
}

const HEATED_CHOICES = GREENHOUSE_HEATED_ANSWERS.map((value) => ({
  value,
  label: GREENHOUSE_HEATED_LABEL[value],
}));

export function HeatedScreen({
  onboarding,
}: {
  readonly onboarding: OnboardingHandle;
}): React.JSX.Element {
  return (
    <>
      <QuestionHeading body={GREENHOUSE_HEATED_BODY} title={GREENHOUSE_HEATED_QUESTION} />
      <ChoiceList
        onPick={(greenhouseHeated: GreenhouseHeatedAnswer) => {
          onboarding.choose({ greenhouseHeated });
        }}
        options={HEATED_CHOICES}
        standing={onboarding.state.answers.greenhouseHeated}
      />
    </>
  );
}

const THERMOMETER_CHOICES = THERMOMETER_ANSWERS.map((value) => ({
  value,
  label: THERMOMETER_LABEL[value],
}));

export function ThermometerScreen({
  onboarding,
}: {
  readonly onboarding: OnboardingHandle;
}): React.JSX.Element {
  return (
    <>
      <QuestionHeading body={THERMOMETER_BODY} title={THERMOMETER_QUESTION} />
      <ChoiceList
        onPick={(greenhouseThermometer: ThermometerAnswer) => {
          onboarding.choose({ greenhouseThermometer });
        }}
        options={THERMOMETER_CHOICES}
        standing={onboarding.state.answers.greenhouseThermometer}
      />
    </>
  );
}
