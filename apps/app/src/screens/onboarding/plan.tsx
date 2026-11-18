import { tokens } from '@trellis/design-tokens';
import { TIME_INVESTMENT_UNTIL_ASKED, minutesAWeekOf, type UnitPreferences } from '@trellis/domain';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { timeNote, HOW_MUCH_TIME_DO_YOU_HAVE } from '../../garden/setup/onboarding-copy';
import type { GrowLightAnswer, SunHoursAnswer } from '../../model/onboarding-answers';
import { GROW_LIGHT_QUESTION, sunQuestionFor } from '../../garden/questions';
import type { OnboardingHandle } from '../../garden/setup/use-onboarding';
import { BandAnswers } from '../../garden/containers/size-band-answers';
import { Note } from '../../ui/note';
import { QuestionHeading } from '../../ui/question-heading';
import { DAY_OR_WEEK, TimeInvestmentControl } from '../../you/time-investment-control';

const styles = StyleSheet.create({
  control: {
    marginTop: tokens.space.md,
  },
});

export function TimeScreen({
  onboarding,
}: {
  readonly onboarding: OnboardingHandle;
}): React.JSX.Element {
  const { timeInvestment } = onboarding.state.answers;
  const { answer } = onboarding;
  useEffect(() => {
    if (timeInvestment === null) answer({ timeInvestment: TIME_INVESTMENT_UNTIL_ASKED });
  }, [timeInvestment, answer]);
  return (
    <>
      <QuestionHeading title={HOW_MUCH_TIME_DO_YOU_HAVE} />
      <View style={styles.control}>
        <TimeInvestmentControl
          investment={timeInvestment ?? TIME_INVESTMENT_UNTIL_ASKED}
          onChange={(next) => {
            answer({ timeInvestment: next });
          }}
          periods={DAY_OR_WEEK}
        />
      </View>
      <Note>{timeNote(minutesAWeekOf(timeInvestment ?? TIME_INVESTMENT_UNTIL_ASKED))}</Note>
    </>
  );
}

function IndoorLightScreen({
  onboarding,
  units,
}: {
  readonly onboarding: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  return (
    <>
      <QuestionHeading body={GROW_LIGHT_QUESTION.body} title={GROW_LIGHT_QUESTION.title} />
      <BandAnswers
        onAnswer={(value) => {
          onboarding.choose({ growLight: value as GrowLightAnswer });
        }}
        question={GROW_LIGHT_QUESTION}
        standing={onboarding.state.answers.growLight ?? ''}
        units={units}
      />
    </>
  );
}

export function SunScreen({
  onboarding,
  units,
}: {
  readonly onboarding: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  if (onboarding.state.answers.exposure === 'indoor') {
    return <IndoorLightScreen onboarding={onboarding} units={units} />;
  }
  const question = sunQuestionFor(onboarding.state.answers.exposure);
  return (
    <>
      <QuestionHeading body={question.body} title={question.title} />
      <BandAnswers
        onAnswer={(value) => {
          onboarding.choose({ sunHours: value as SunHoursAnswer });
        }}
        question={question}
        standing={onboarding.state.answers.sunHours ?? ''}
        units={units}
      />
    </>
  );
}
