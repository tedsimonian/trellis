import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { withAmountStep, withUnit, type TimeInvestment } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import { LESS_TIME, MORE_TIME, PLANNED_A_WEEK_AT_A_TIME } from './copy';
import { timeInvestmentView } from './time-investment-view';
import { Band } from '../ui/band';
import { ChoiceButton } from '../ui/controls';
import { CountedField } from '../ui/counted-field';
import { textStyle, useThemed } from '../ui/theme';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    answers: {
      gap: tokens.space.xs,
    },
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

export function TimeInvestmentControl({
  investment,
  onChange,
}: {
  readonly investment: TimeInvestment;
  readonly onChange: (value: TimeInvestment) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const view = timeInvestmentView(investment);
  return (
    <View style={styles.control}>
      <Text style={styles.figure}>{view.figure}</Text>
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
      <View style={styles.answers}>
        {view.units.map((unit) => (
          <ChoiceButton
            key={unit.value}
            label={unit.label}
            leading
            onPress={() => {
              onChange(withUnit(investment, unit.value));
            }}
            selected={unit.selected}
          />
        ))}
      </View>
      <View style={styles.answers}>
        {view.periods.map((period) => (
          <ChoiceButton
            key={period.value}
            label={period.label}
            leading
            onPress={() => {
              onChange({ ...investment, period: period.value });
            }}
            selected={period.selected}
          />
        ))}
      </View>
      <Band hue="rest" mark="clock" sentence={PLANNED_A_WEEK_AT_A_TIME} />
    </View>
  );
}
