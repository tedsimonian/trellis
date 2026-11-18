import { tokens } from '@trellis/design-tokens';
import { minutesAWeekOf, type TimeInvestment } from '@trellis/domain';
import { StyleSheet } from 'react-native';

import { TIME_BODY, timeNote } from '../garden/setup/onboarding-copy';
import { Note } from '../garden/setup/onboarding-frame';
import { ListedBlock } from '../ui/listed-block';
import { PushedScreen } from '../ui/pushed-screen';
import { TIME_INVESTMENT } from '../you/copy';
import { DAY_OR_WEEK, TimeInvestmentControl } from '../you/time-investment-control';
import { BACK } from '../ui/copy';
import { BodyText } from '../ui/body-text';

const styles = StyleSheet.create({
  page: {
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
    <PushedScreen backLabel={BACK} body="listed" onBack={onBack} title={TIME_INVESTMENT}>
      <ListedBlock style={styles.page}>
        <BodyText tone="muted">{TIME_BODY}</BodyText>
        <TimeInvestmentControl investment={investment} onChange={onChange} periods={DAY_OR_WEEK} />
        <Note>{timeNote(minutesAWeekOf(investment))}</Note>
      </ListedBlock>
    </PushedScreen>
  );
}
