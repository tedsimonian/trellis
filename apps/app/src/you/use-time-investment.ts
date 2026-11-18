import { sameInvestment, type TimeInvestment } from '@trellis/domain';

import { ACCOUNT_DEFAULT_TIME_INVESTMENT } from './time-investment';
import { readTimeInvestment, writeTimeInvestment } from './time-investment-account';
import { useAccountSetting, type AccountSettingSource } from './use-account-setting';

export interface TimeInvestmentHandle {
  readonly investment: TimeInvestment;
  readonly ready: boolean;
  readonly saved: TimeInvestment | null;
  readonly setInvestment: (investment: TimeInvestment) => void;
  readonly saveFailed: boolean;
  readonly afterSetup: (chosen: TimeInvestment, written: boolean) => void;
}

const TIME_INVESTMENT: AccountSettingSource<TimeInvestment> = {
  setting: 'time_investment',
  read: readTimeInvestment,
  write: writeTimeInvestment,
  same: sameInvestment,
  fallback: ACCOUNT_DEFAULT_TIME_INVESTMENT,
};

export function useTimeInvestment(): TimeInvestmentHandle {
  const setting = useAccountSetting(TIME_INVESTMENT);
  return {
    investment: setting.chosen,
    ready: setting.ready,
    saved: setting.saved,
    saveFailed: setting.saveFailed,
    afterSetup: (chosen, written) => {
      if (written) {
        setting.readAgain();
        return;
      }
      setting.keepSaved(chosen);
    },
    setInvestment: (investment) => {
      setting.change(() => investment);
    },
  };
}
