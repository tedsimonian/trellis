import { tokens } from '@trellis/design-tokens';
import { TIME_INVESTMENT_UNTIL_ASKED, sameInvestment, type UnitPreferences } from '@trellis/domain';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { TIME_NOTE, HOW_MUCH_TIME_DO_YOU_HAVE } from '../../garden/setup/onboarding-copy';
import type { GrowLightAnswer, SunHoursAnswer } from '../../model/answers';
import { GROW_LIGHT_QUESTION, SUN_QUESTION } from '../../garden/questions';
import type { OnboardingHandle } from '../../garden/setup/use-onboarding';
import { BandAnswers } from '../../garden/containers/size-band-answers';
import { Note, QuestionHeading } from '../../garden/setup/onboarding-frame';
import { DAY_OR_WEEK, ExactAmount } from '../../you/time-investment-control';

const styles = StyleSheet.create({
  control: {
    marginTop: tokens.space.md,
  },
});

export function TimeScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const { timeInvestment } = flow.state.answers;
  const { answer } = flow;
  const [amountChanged, setAmountChanged] = useState(
    timeInvestment !== null && !sameInvestment(timeInvestment, TIME_INVESTMENT_UNTIL_ASKED),
  );
  useEffect(() => {
    if (timeInvestment === null) answer({ timeInvestment: TIME_INVESTMENT_UNTIL_ASKED });
  }, [timeInvestment, answer]);
  return (
    <>
      <QuestionHeading title={HOW_MUCH_TIME_DO_YOU_HAVE} />
      <View style={styles.control}>
        <ExactAmount
          investment={timeInvestment ?? TIME_INVESTMENT_UNTIL_ASKED}
          onChange={(next) => {
            if (next.amount !== timeInvestment?.amount) setAmountChanged(true);
            answer({ timeInvestment: next });
          }}
          inRows
          periods={DAY_OR_WEEK}
          showFigure={false}
        />
      </View>
      {amountChanged ? null : <Note>{TIME_NOTE}</Note>}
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
      <QuestionHeading body={GROW_LIGHT_QUESTION.body} title={GROW_LIGHT_QUESTION.title} />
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
      <QuestionHeading body={SUN_QUESTION.body} title={SUN_QUESTION.title} />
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
