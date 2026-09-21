import type { TimeInvestment } from '@trellis/domain';

import { PushedScreen } from '../ui/pushed-screen';
import { BACK_TO_YOU, TIME_INVESTMENT } from '../you/copy';
import { TimeInvestmentControl } from '../you/time-investment-control';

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
      <TimeInvestmentControl investment={investment} onChange={onChange} />
    </PushedScreen>
  );
}
