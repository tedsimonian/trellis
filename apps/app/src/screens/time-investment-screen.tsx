import { tokens } from '@trellis/design-tokens';
import type { TimeInvestment } from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import { Band } from '../ui/band';
import { PushedScreen } from '../ui/pushed-screen';
import { BACK_TO_YOU, PLANNED_A_WEEK_AT_A_TIME, TIME_INVESTMENT } from '../you/copy';
import { TimeInvestmentControl } from '../you/time-investment-control';

const styles = StyleSheet.create({
  block: {
    gap: tokens.space.md,
  },
});

export function TimeInvestmentScreen({
  investment,
  onChange,
  onBack,
}: {
  readonly investment: TimeInvestment;
  readonly onChange: (value: TimeInvestment) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <PushedScreen backLabel={BACK_TO_YOU} listed onBack={onBack} title={TIME_INVESTMENT}>
      <View style={styles.block}>
        <TimeInvestmentControl investment={investment} onChange={onChange} />
        <Band hue="rest" mark="clock" sentence={PLANNED_A_WEEK_AT_A_TIME} />
      </View>
    </PushedScreen>
  );
}
