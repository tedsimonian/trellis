import { logFailure } from '../crash/log';

export type AccountSetting = 'units' | 'notifications' | 'time_investment';

const NOT_WRITTEN: Readonly<Record<AccountSetting, string>> = {
  units: 'a change to the units did not reach the account',
  notifications: 'a change to the notifications did not reach the account',
  time_investment: 'a change to the time investment did not reach the account',
};

export interface OwedWrite<T> {
  readonly value: T;
  readonly write: (value: T) => Promise<void>;
  readonly landed: (value: T) => void;
  readonly refused: (value: T) => void;
}

export interface AccountWrites<T> {
  readonly offer: (owed: OwedWrite<T>) => void;
}

function reasonFrom(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

export function accountWrites<T>(setting: AccountSetting): AccountWrites<T> {
  let inTheAir = false;

  return {
    offer(owed: OwedWrite<T>): void {
      if (inTheAir) return;
      inTheAir = true;
      owed.write(owed.value).then(
        () => {
          inTheAir = false;
          owed.landed(owed.value);
        },
        (thrown: unknown) => {
          inTheAir = false;
          logFailure(NOT_WRITTEN[setting], reasonFrom(thrown));
          owed.refused(owed.value);
        },
      );
    },
  };
}
