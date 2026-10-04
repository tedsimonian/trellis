import { color, tokens } from '@trellis/design-tokens';
import {
  TIME_INVESTMENT_UNTIL_ASKED,
  sameInvestment,
  type TimeInvestment,
  type UnitPreferences,
} from '@trellis/domain';
import { useEffect } from 'react';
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
import { TimeInvestmentControl } from '../../you/time-investment-control';

const styles = StyleSheet.create({
  control: {
    marginTop: tokens.space.md,
  },
});

function standingInvestment(flow: OnboardingHandle): TimeInvestment {
  return flow.state.answers.timeInvestment ?? TIME_INVESTMENT_UNTIL_ASKED;
}

export function TimeScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const scheme = useScheme();
  const standing = standingInvestment(flow);
  const { answer } = flow;
  const asked = flow.state.answers.timeInvestment !== null;
  useEffect(() => {
    if (!asked) answer({ timeInvestment: standing });
  }, [answer, asked, standing]);
  return (
    <>
      <ClockIcon color={color('status.rest.base', scheme)} size={tokens.icon.size.xl} />
      <Question above="glyph" body={TIME_BODY} title={TIME_YOU_HAVE} />
      <View style={styles.control}>
        <TimeInvestmentControl
          investment={standing}
          onChange={(timeInvestment) => {
            flow.answer({ timeInvestment });
          }}
        />
      </View>
      {sameInvestment(standing, TIME_INVESTMENT_UNTIL_ASKED) ? <Note>{TIME_NOTE}</Note> : null}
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
