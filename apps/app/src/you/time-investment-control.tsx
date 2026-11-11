import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { withAmountStep, withUnit, type TimeInvestment, type TimePeriod } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  HIDE_EXACT_TIME,
  LESS_TIME,
  MORE_TIME,
  PERIOD_LABEL,
  PERIOD_UNDER_DIAL_LABEL,
  SET_EXACT_TIME,
} from './copy';
import { timeInvestmentView } from './time-investment-view';
import { useRevealWhen } from '../ui/reveal-in-scroll';
import { AnswerStack } from '../ui/answer-choices';
import { ChoiceButton, ChoiceRow, DisclosureButton } from '../ui/controls';
import { CountedField } from '../ui/counted-field';
import { textStyle, useThemed } from '../ui/theme';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    control: {
      gap: tokens.space.md,
    },
    figure: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export const DAY_OR_WEEK: readonly TimePeriod[] = ['day', 'week'];

function Choices({
  inRows,
  children,
}: {
  readonly inRows: boolean;
  readonly children: readonly React.ReactNode[];
}): React.JSX.Element {
  return inRows ? <ChoiceRow>{children}</ChoiceRow> : <AnswerStack flush>{children}</AnswerStack>;
}

export function ExactAmount({
  investment,
  onChange,
  periods,
  inRows = false,
  showFigure = true,
}: {
  readonly investment: TimeInvestment;
  readonly onChange: (value: TimeInvestment) => void;
  readonly periods?: readonly TimePeriod[];
  readonly inRows?: boolean;
  readonly showFigure?: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const view = timeInvestmentView(investment, inRows ? PERIOD_UNDER_DIAL_LABEL : PERIOD_LABEL);
  return (
    <View style={styles.control}>
      {showFigure ? <Text style={styles.figure}>{view.figure}</Text> : null}
      <CountedField
        fewerDisabled={view.dial.fewerDisabled}
        fewerLabel={LESS_TIME}
        moreDisabled={view.dial.moreDisabled}
        moreLabel={MORE_TIME}
        noun={view.dial.noun}
        onFewer={() => {
          onChange(withAmountStep(investment, -1));
        }}
        onMore={() => {
          onChange(withAmountStep(investment, 1));
        }}
        value={view.dial.value}
      />
      <Choices inRows={inRows}>
        {view.units.map((unit) => (
          <ChoiceButton
            key={unit.value}
            label={unit.label}
            leading={!inRows}
            onPress={() => {
              onChange(withUnit(investment, unit.value));
            }}
            selected={unit.selected}
          />
        ))}
      </Choices>
      <Choices inRows={inRows}>
        {view.periods
          .filter(
            (period) => periods === undefined || periods.includes(period.value) || period.selected,
          )
          .map((period) => (
            <ChoiceButton
              key={period.value}
              label={period.label}
              leading={!inRows}
              onPress={() => {
                onChange({ ...investment, period: period.value });
              }}
              selected={period.selected}
            />
          ))}
      </Choices>
    </View>
  );
}

export function TimeInvestmentControl({
  investment,
  onChange,
  periods,
}: {
  readonly investment: TimeInvestment;
  readonly onChange: (value: TimeInvestment) => void;
  readonly periods: readonly TimePeriod[];
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const view = timeInvestmentView(investment);
  const [showingExact, setShowingExact] = useState(view.exact);
  const exactAnchor = useRevealWhen(showingExact);
  return (
    <View style={styles.control}>
      <AnswerStack flush>
        {view.choices.map((choice) => (
          <ChoiceButton
            key={choice.value}
            label={choice.label}
            leading
            onPress={() => {
              onChange(choice.investment);
            }}
            selected={choice.selected}
          />
        ))}
      </AnswerStack>
      <DisclosureButton
        expanded={showingExact}
        label={showingExact ? HIDE_EXACT_TIME : SET_EXACT_TIME}
        onPress={() => {
          setShowingExact(!showingExact);
        }}
      />
      {showingExact ? (
        <View ref={exactAnchor}>
          <ExactAmount inRows investment={investment} onChange={onChange} periods={periods} />
        </View>
      ) : null}
    </View>
  );
}
