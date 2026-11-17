import { belongsTo, type AccountIdLedger } from '../../model/account-id-ledger';

export type ClaimOutcome = 'kept' | 'cleared';

export interface ClaimSteps {
  readonly readLedger: () => PromiseLike<AccountIdLedger>;
  readonly forgetGardener: () => PromiseLike<unknown>;
  readonly claim: (profile: string) => PromiseLike<unknown>;
}

export async function handHandsetTo(steps: ClaimSteps, profile: string): Promise<ClaimOutcome> {
  const ledger = await steps.readLedger();
  if (belongsTo(ledger, profile)) {
    await steps.claim(profile);
    return 'kept';
  }
  await steps.forgetGardener();
  await steps.claim(profile);
  return 'cleared';
}
