import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { minutesAWeekOf, type TimeInvestment } from '@trellis/domain';
import { StyleSheet, Text } from 'react-native';

import { TIME_BODY, timeNote } from '../garden/setup/onboarding-copy';
import { Note } from '../garden/setup/onboarding-frame';
import { ListedBlock } from '../ui/listed-block';
import { PushedScreen } from '../ui/pushed-screen';
import { textStyle, useThemed } from '../ui/theme';
import { TIME_INVESTMENT } from '../you/copy';
import { DAY_OR_WEEK, TimeInvestmentControl } from '../you/time-investment-control';
import { BACK } from '../ui/copy';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    page: {
      gap: tokens.space.md,
    },
    purpose: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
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
  return (
    <PushedScreen backLabel={BACK} body="listed" onBack={onBack} title={TIME_INVESTMENT}>
      <ListedBlock style={styles.page}>
        <Text style={styles.purpose}>{TIME_BODY}</Text>
        <TimeInvestmentControl investment={investment} onChange={onChange} periods={DAY_OR_WEEK} />
        <Note>{timeNote(minutesAWeekOf(investment))}</Note>
      </ListedBlock>
    </PushedScreen>
  );
}
