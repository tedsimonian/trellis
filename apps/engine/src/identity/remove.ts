import { err, ok, type Result } from '@trellis/domain';

export type IdentityRefusal =
  | 'no_session'
  | 'the_account_is_still_here'
  | 'the_product_could_not_be_asked'
  | 'the_platform_kept_it';

export type IdentityRemoval =
  | { readonly kind: 'deleted' }
  | { readonly kind: 'refused'; readonly because: IdentityRefusal; readonly reason: string };

const ACCOUNT_STILL_HERE =
  'The product still holds a profile for this identity, so the account has not been deleted yet.';

export interface IdentityRemovalSteps {
  readonly readCaller: (token: string) => PromiseLike<Result<string, string>>;
  readonly accountIsStillHere: (profileId: string) => PromiseLike<Result<boolean, string>>;
  readonly deleteIdentity: (profileId: string) => PromiseLike<Result<void, string>>;
}

function refused(because: IdentityRefusal, reason: string): IdentityRemoval {
  return { kind: 'refused', because, reason };
}

async function clearedToGo(
  steps: IdentityRemovalSteps,
  token: string,
): Promise<Result<string, IdentityRemoval>> {
  const caller = await steps.readCaller(token);
  if (!caller.ok) return err(refused('no_session', caller.error));
  const stillHere = await steps.accountIsStillHere(caller.value);
  if (!stillHere.ok) return err(refused('the_product_could_not_be_asked', stillHere.error));
  return stillHere.value
    ? err(refused('the_account_is_still_here', ACCOUNT_STILL_HERE))
    : ok(caller.value);
}

export async function removeIdentity(
  steps: IdentityRemovalSteps,
  token: string,
): Promise<IdentityRemoval> {
  const identity = await clearedToGo(steps, token);
  if (!identity.ok) return identity.error;
  const gone = await steps.deleteIdentity(identity.value);
  return gone.ok ? { kind: 'deleted' } : refused('the_platform_kept_it', gone.error);
}
