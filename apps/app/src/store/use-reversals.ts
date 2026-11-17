import { ANSWER_REVERSALS_KEY } from '../device/device-keys';
import { useStoredOnPhone } from '../device/use-stored-on-phone';
import { NO_REVERSALS, reversalsFrom, sameReversal, type Reversal } from '../model/reversals';
import { reversalsKept } from './season-folds';

export interface ReversalsHeld {
  readonly reversals: readonly Reversal[];
  readonly owe: (owed: readonly Reversal[]) => void;
  readonly markReversalsSent: (sent: readonly Reversal[]) => void;
}

export function useReversals(): ReversalsHeld {
  const [reversals, changeReversals] = useStoredOnPhone(
    ANSWER_REVERSALS_KEY,
    reversalsFrom,
    NO_REVERSALS,
    reversalsKept,
  );
  return {
    reversals,
    owe: (owed) => {
      if (owed.length > 0) changeReversals((held) => [...held, ...owed]);
    },
    markReversalsSent: (sent) => {
      if (sent.length === 0) return;
      changeReversals((held) =>
        held.filter((reversal) => !sent.some((one) => sameReversal(one, reversal))),
      );
    },
  };
}
