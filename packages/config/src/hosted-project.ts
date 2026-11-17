import { Resolver } from 'node:dns/promises';

const SUPABASE_DOMAIN = 'supabase.co';

export const PROJECT_REF_PATTERN = /^[a-z]{20}$/;

export function projectHostname(projectRef: string): string {
  return `${projectRef}.${SUPABASE_DOMAIN}`;
}

export function projectAddress(projectRef: string): string {
  return `https://${projectHostname(projectRef)}`;
}

export function projectRefIn(address: string): string | null {
  const hostname = hostnameOf(address);
  if (hostname?.endsWith(`.${SUPABASE_DOMAIN}`) !== true) return null;
  const subdomain = hostname.slice(0, -`.${SUPABASE_DOMAIN}`.length);
  return PROJECT_REF_PATTERN.test(subdomain) ? subdomain : null;
}

function hostnameOf(address: string): string | null {
  try {
    return new URL(address).hostname;
  } catch {
    return null;
  }
}

const LOOKUP_TIMEOUT_MS = 2_000;

const LOOKUP_TRIES = 1;

const NAME_DOES_NOT_EXIST = 'ENOTFOUND';

export type ProjectExistence =
  | { readonly kind: 'answers' }
  | { readonly kind: 'gone' }
  | { readonly kind: 'cannot-tell'; readonly reason: string };

export type LookUpHost = (hostname: string) => Promise<unknown>;

function codeOf(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const code: unknown = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code : undefined;
}

/**
 * Reads a failed lookup as proof the project is gone only when the name does not exist. c-ares
 * reports NXDOMAIN as `ENOTFOUND`, and `supabase.co` has no wildcard record, so an absent name
 * means no project.
 */
export function existenceFromLookupFailure(error: unknown): ProjectExistence {
  if (codeOf(error) === NAME_DOES_NOT_EXIST) return { kind: 'gone' };
  const reason = error instanceof Error ? error.message : String(error);
  return { kind: 'cannot-tell', reason };
}

async function lookUpThroughDns(hostname: string): Promise<unknown> {
  const resolver = new Resolver({ timeout: LOOKUP_TIMEOUT_MS, tries: LOOKUP_TRIES });
  const giveUp = setTimeout(() => {
    resolver.cancel();
  }, LOOKUP_TIMEOUT_MS);
  try {
    return await resolver.resolve4(hostname);
  } finally {
    clearTimeout(giveUp);
  }
}

export async function askWhetherProjectAnswers(
  projectRef: string,
  lookUp: LookUpHost = lookUpThroughDns,
): Promise<ProjectExistence> {
  try {
    await lookUp(projectHostname(projectRef));
    return { kind: 'answers' };
  } catch (error) {
    return existenceFromLookupFailure(error);
  }
}

export function goneRefusal(projectRef: string, namedIn: string): string {
  return (
    `${projectRef} is not there. ${namedIn} names it, and ${projectHostname(projectRef)} ` +
    `does not exist in the DNS, which is a name server answering rather than a lookup that ` +
    `could not be made. Nothing was read and nothing was written. ` +
    `Correct ${namedIn} so that it names a project that exists, or leave this command alone ` +
    `until one does.`
  );
}

export function cannotTellWarning(projectRef: string, reason: string): string {
  return (
    `Could not tell whether ${projectRef} is still there: ${reason}. Carrying on, because a ` +
    `lookup that did not answer is not proof a project is gone.`
  );
}

export async function refuseAProjectThatIsGone(
  projectRef: string,
  namedIn: string,
  lookUp?: LookUpHost,
): Promise<void> {
  const existence = await askWhetherProjectAnswers(projectRef, lookUp);
  if (existence.kind === 'answers') return;
  if (existence.kind === 'gone') throw new Error(goneRefusal(projectRef, namedIn));
  console.warn(cannotTellWarning(projectRef, existence.reason));
}
