import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { withAmountStep, withUnit, type TimeInvestment } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useThemed } from '../ui/theme';
import { Band } from '../ui/band';
import { ChoiceButton } from '../ui/controls';
import { CountedField } from '../ui/counted-field';
import { PushedScreen } from '../ui/pushed-screen';
import {
  BACK_TO_YOU,
  LESS_TIME,
  MORE_TIME,
  PLANNED_A_WEEK_AT_A_TIME,
  TIME_INVESTMENT,
} from '../you/copy';
import { timeInvestmentView } from '../you/time-investment-view';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    answers: {
      gap: tokens.space.xs,
    },
    figure: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
    },
    block: {
      gap: tokens.space.md,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function TimeInvestmentScreen({
  investment,
  onChange,
  onBack,
}: {
  readonly investment: TimeInvestment;
  readonly onChange: (value: TimeInvestment) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const view = timeInvestmentView(investment);
  return (
    <PushedScreen backLabel={BACK_TO_YOU} listed onBack={onBack} title={TIME_INVESTMENT}>
      <View style={styles.block}>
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
    </PushedScreen>
  );
}
