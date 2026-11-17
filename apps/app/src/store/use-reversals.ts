import { ANSWER_REVERSALS_KEY } from '../device/device-keys';
import { useStoredOnPhone } from '../device/use-stored-on-phone';
import { NO_REVERSALS, reversalsFrom, sameReversal, type Reversal } from '../model/reversals';
import { reversalsKept } from './season-folds';

export interface ReversalsHandle {
  readonly reversals: readonly Reversal[];
  readonly owe: (owed: readonly Reversal[]) => void;
  readonly markReversalsSent: (sent: readonly Reversal[]) => void;
}

export function useReversals(): ReversalsHandle {
  const [reversals, changeReversals] = useStoredOnPhone(
    ANSWER_REVERSALS_KEY,
    reversalsFrom,
    NO_REVERSALS,
    reversalsKept,
  );
  return {
    reversals,
    owe: (owed) => {
      if (owed.length > 0) changeReversals((current) => [...current, ...owed]);
    },
    markReversalsSent: (sent) => {
      if (sent.length === 0) return;
      changeReversals((current) =>
        current.filter((reversal) => !sent.some((one) => sameReversal(one, reversal))),
      );
    },
  };
}
