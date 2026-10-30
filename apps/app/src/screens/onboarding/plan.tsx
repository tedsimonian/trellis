import { color, tokens } from '@trellis/design-tokens';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  WEEKLY_TIME_BUDGET_VALUES,
  type UnitPreferences,
} from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import { TIME_BODY, TIME_NOTE, TIME_YOU_HAVE } from '../../garden/onboarding-copy';
import type { GrowLightAnswer, SunHoursAnswer } from '../../model/answers';
import { GROW_LIGHT_QUESTION, SUN_QUESTION } from '../../garden/questions';
import type { OnboardingHandle } from '../../garden/use-onboarding';
import { useScheme } from '../../ui/theme';
import { ClockIcon } from '../../ui/icons';
import { BandAnswers } from '../../garden/band-answers';
import { Note, Question } from '../../garden/onboarding';
import { TIME_CHOICE_LABEL } from '../../you/copy';
import { ExactAmount } from '../../you/time-investment-control';
import { ChoiceList } from '../../ui/answers';

const styles = StyleSheet.create({
  control: {
    marginTop: tokens.space.md,
  },
});

const TIME_CHOICES = WEEKLY_TIME_BUDGET_VALUES.map((band) => ({
  value: band,
  label: TIME_CHOICE_LABEL[band],
}));

export function TimeScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const scheme = useScheme();
  const { timeInvestment } = flow.state.answers;
  return (
    <>
      <ClockIcon color={color('status.rest.base', scheme)} size={tokens.icon.size.xl} />
      <Question above="glyph" body={TIME_BODY} title={TIME_YOU_HAVE} />
      <View style={styles.control}>
        {timeInvestment === null ? (
          <ChoiceList
            onPick={(band) => {
              flow.answer({ timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND[band] });
            }}
            options={TIME_CHOICES}
            standing={null}
          />
        ) : (
          <ExactAmount
            investment={timeInvestment}
            onChange={(next) => {
              flow.answer({ timeInvestment: next });
            }}
          />
        )}
      </View>
      {timeInvestment === null ? <Note>{TIME_NOTE}</Note> : null}
    </>
  );
}

function IndoorLightScreen({
  flow,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  return (
    <>
      <Question body={GROW_LIGHT_QUESTION.body} title={GROW_LIGHT_QUESTION.title} />
      <BandAnswers
        onAnswer={(value) => {
          flow.answer({ growLight: value as GrowLightAnswer });
        }}
        question={GROW_LIGHT_QUESTION}
        standing={flow.state.answers.growLight ?? ''}
        units={units}
      />
    </>
  );
}

export function SunScreen({
  flow,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  if (flow.state.answers.exposure === 'indoor') {
    return <IndoorLightScreen flow={flow} units={units} />;
  }
  return (
    <>
      <Question body={SUN_QUESTION.body} title={SUN_QUESTION.title} />
      <BandAnswers
        onAnswer={(value) => {
          flow.answer({ sunHours: value as SunHoursAnswer });
        }}
        question={SUN_QUESTION}
        standing={flow.state.answers.sunHours ?? ''}
        units={units}
      />
    </>
  );
}
