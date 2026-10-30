import { color, tokens } from '@trellis/design-tokens';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  WEEKLY_TIME_BUDGET_VALUES,
  type UnitPreferences,
} from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import { TIME_BODY, TIME_NOTE, TIME_YOU_HAVE } from '../../garden/onboarding-copy';
import type { GrowLightAnswer, SunHoursAnswer, WindowAnswer } from '../../model/answers';
import { INDOOR_LIGHT_ANSWERS } from '../../garden/flow';
import {
  GROW_LIGHT_QUESTION,
  SUN_QUESTION,
  WINDOW_QUESTION,
  type Question as AskedQuestion,
} from '../../garden/questions';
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

const INDOOR_LIGHT_QUESTION: Readonly<
  Record<(typeof INDOOR_LIGHT_ANSWERS)[number], AskedQuestion>
> = {
  window: WINDOW_QUESTION,
  growLight: GROW_LIGHT_QUESTION,
};

function IndoorLightScreen({
  flow,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const asked = INDOOR_LIGHT_ANSWERS[flow.state.cursor.question] ?? 'window';
  const question = INDOOR_LIGHT_QUESTION[asked];
  return (
    <>
      <Question body={question.body} title={question.title} />
      <BandAnswers
        onAnswer={(value) => {
          flow.answer(
            asked === 'window'
              ? { window: value as WindowAnswer }
              : { growLight: value as GrowLightAnswer },
          );
        }}
        question={question}
        standing={flow.state.answers[asked] ?? ''}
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
