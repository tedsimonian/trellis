import { color, tokens } from '@trellis/design-tokens';
import {
  TIME_INVESTMENT_BY_WEEKLY_BAND,
  bandOfInvestment,
  type UnitPreferences,
  type WeeklyTimeBudget,
} from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  NEXT,
  TIME_A_WEEK,
  TIME_BODY,
  TIME_BUDGET_ANSWER,
  TIME_NOTE,
} from '../../garden/onboarding-copy';
import { TIME_BUDGET_OPENS_AT, type SunHoursAnswer } from '../../model/answers';
import { SUN_QUESTION } from '../../garden/questions';
import type { OnboardingHandle } from '../../garden/use-onboarding';
import { useScheme } from '../../ui/theme';
import { PrimaryButton } from '../../ui/controls';
import { ClockIcon } from '../../ui/icons';
import { BandAnswers } from '../../garden/band-answers';
import { Note, Question } from '../../garden/onboarding';
import { PickRow } from '../../ui/pick-row';
import { TimeBudgetSheet } from '../../garden/time-budget-picker';

const styles = StyleSheet.create({
  budgetRow: {
    marginTop: tokens.space.md,
  },
});

function standingTimeBudget(flow: OnboardingHandle): WeeklyTimeBudget {
  return bandOfInvestment(flow.state.answers.timeInvestment) ?? TIME_BUDGET_OPENS_AT;
}

export function TimeScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const scheme = useScheme();
  const [picking, setPicking] = useState(false);
  const standing = standingTimeBudget(flow);
  return (
    <>
      <ClockIcon color={color('status.rest.base', scheme)} size={tokens.icon.size.xl} />
      <Question above="glyph" body={TIME_BODY} title={TIME_A_WEEK} />
      <View style={styles.budgetRow}>
        <PickRow
          label={TIME_BUDGET_ANSWER[standing]}
          onOpen={() => {
            setPicking(true);
          }}
        />
      </View>
      <Note>{TIME_NOTE}</Note>
      {picking ? (
        <TimeBudgetSheet
          budget={standing}
          onDismiss={() => {
            setPicking(false);
          }}
          onPick={(band) => {
            flow.answer({ timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND[band] });
            setPicking(false);
          }}
        />
      ) : null}
    </>
  );
}

export function TimeFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  return (
    <PrimaryButton
      label={NEXT}
      onPress={() => {
        flow.choose({ timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND[standingTimeBudget(flow)] });
      }}
    />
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
          flow.choose({ sunHours: value as SunHoursAnswer });
        }}
        question={SUN_QUESTION}
        standing={flow.state.answers.sunHours ?? ''}
        units={units}
      />
    </>
  );
}
