import { color, tokens } from '@trellis/design-tokens';
import {
  TIME_INVESTMENT_UNTIL_ASKED,
  type TimePeriod,
  type UnitPreferences,
} from '@trellis/domain';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { TIME_BODY, TIME_NOTE, TIME_YOU_HAVE } from '../../garden/onboarding-copy';
import type { GrowLightAnswer, SunHoursAnswer } from '../../model/answers';
import { GROW_LIGHT_QUESTION, SUN_QUESTION } from '../../garden/questions';
import type { OnboardingHandle } from '../../garden/use-onboarding';
import { useScheme } from '../../ui/theme';
import { ClockIcon } from '../../ui/icons';
import { BandAnswers } from '../../garden/band-answers';
import { Note, Question } from '../../garden/onboarding';
import { ExactAmount } from '../../you/time-investment-control';

const styles = StyleSheet.create({
  control: {
    marginTop: tokens.space.md,
  },
});

const DAY_OR_WEEK: readonly TimePeriod[] = ['day', 'week'];

export function TimeScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const scheme = useScheme();
  const { timeInvestment } = flow.state.answers;
  const { answer } = flow;
  useEffect(() => {
    if (timeInvestment === null) answer({ timeInvestment: TIME_INVESTMENT_UNTIL_ASKED });
  }, [timeInvestment, answer]);
  return (
    <>
      <ClockIcon color={color('status.rest.base', scheme)} size={tokens.icon.size.xl} />
      <Question above="glyph" body={TIME_BODY} title={TIME_YOU_HAVE} />
      <View style={styles.control}>
        <ExactAmount
          investment={timeInvestment ?? TIME_INVESTMENT_UNTIL_ASKED}
          onChange={(next) => {
            answer({ timeInvestment: next });
          }}
          periods={DAY_OR_WEEK}
        />
      </View>
      <Note>{TIME_NOTE}</Note>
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
          flow.choose({ growLight: value as GrowLightAnswer });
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
          flow.choose({ sunHours: value as SunHoursAnswer });
        }}
        question={SUN_QUESTION}
        standing={flow.state.answers.sunHours ?? ''}
        units={units}
      />
    </>
  );
}
