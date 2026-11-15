import { tokens } from '@trellis/design-tokens';
import { TIME_INVESTMENT_UNTIL_ASKED, minutesAWeekOf, type UnitPreferences } from '@trellis/domain';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { timeNote, HOW_MUCH_TIME_DO_YOU_HAVE } from '../../garden/setup/onboarding-copy';
import type { GrowLightAnswer, SunHoursAnswer } from '../../model/onboarding-answers';
import { GROW_LIGHT_QUESTION, sunQuestionFor } from '../../garden/questions';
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
            answer({ timeInvestment: next });
          }}
          inRows
          periods={DAY_OR_WEEK}
          showFigure={false}
        />
      </View>
      <Note>{timeNote(minutesAWeekOf(timeInvestment ?? TIME_INVESTMENT_UNTIL_ASKED))}</Note>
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
  const question = sunQuestionFor(flow.state.answers.exposure);
  return (
    <>
      <QuestionHeading body={question.body} title={question.title} />
      <BandAnswers
        onAnswer={(value) => {
          flow.choose({ sunHours: value as SunHoursAnswer });
        }}
        question={question}
        standing={flow.state.answers.sunHours ?? ''}
        units={units}
      />
    </>
  );
}
