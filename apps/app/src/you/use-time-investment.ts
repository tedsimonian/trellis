import { sameInvestment, type TimeInvestment } from '@trellis/domain';
import { useEffect, useRef, useState } from 'react';

import { accountWrites } from '../backend/account-writes';

import { ACCOUNT_DEFAULT_TIME_INVESTMENT } from './time-investment';
import { readTimeInvestment, writeTimeInvestment } from './time-investment-account';

export interface TimeInvestmentHandle {
  readonly investment: TimeInvestment;
  readonly ready: boolean;
  readonly saved: TimeInvestment | null;
  readonly setInvestment: (value: TimeInvestment) => void;
  readonly saveFailed: boolean;
  readonly afterSetup: (chosen: TimeInvestment, written: boolean) => void;
}

export function useTimeInvestment(): TimeInvestmentHandle {
  const [investment, setInvestmentState] = useState<TimeInvestment>(
    ACCOUNT_DEFAULT_TIME_INVESTMENT,
  );
  const [ready, setReady] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [stored, setStored] = useState<TimeInvestment | null>(null);
  const writes = useRef(accountWrites<TimeInvestment>('time_investment'));

  const [reads, setReads] = useState(0);

  useEffect(() => {
    let subscribed = true;
    readTimeInvestment().then(
      (read) => {
        if (!subscribed) return;
        setStored(read);
        setInvestmentState(read);
        setReady(true);
      },
      () => {
        // Deliberately empty.
      },
    );
    return () => {
      subscribed = false;
    };
  }, [reads]);

  useEffect(() => {
    if (!ready || saveFailed) return;
    if (stored !== null && sameInvestment(investment, stored)) return;

    writes.current.offer({
      value: investment,
      write: writeTimeInvestment,
      landed: (value) => {
        setStored(value);
        setSaveFailed(false);
      },
      refused: () => {
        if (stored !== null) setInvestmentState(stored);
        setSaveFailed(true);
      },
    });
  }, [ready, investment, stored, saveFailed]);

  return {
    investment,
    ready,
    saved: stored,
    saveFailed,
    afterSetup: (chosen, written) => {
      if (written) {
        setReads((count) => count + 1);
        return;
      }
      setStored(chosen);
      setInvestmentState(chosen);
    },
    setInvestment: (value) => {
      setInvestmentState(value);
      setSaveFailed(false);
    },
  };
}
