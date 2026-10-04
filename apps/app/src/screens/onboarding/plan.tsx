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
import type { SunHoursAnswer } from '../../model/answers';
import { SUN_QUESTION } from '../../garden/questions';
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

export function SunScreen({
  flow,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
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
