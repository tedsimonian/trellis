import { Resolver } from 'node:dns/promises';

/**
 * The domain every hosted Supabase project answers under.
 *
 * A project reference is the subdomain of it, so the reference and the hostname
 * are two readings of one fact and this is the one place that turns either into
 * the other.
 */
const SUPABASE_DOMAIN = 'supabase.co';

/**
 * What a Supabase project reference looks like.
 *
 * Twenty lower-case letters, which is what the dashboard URL carries and what
 * the address below is built from. Held here rather than in each tool that
 * reads one, so a half-filled environment file fails on the same shape wherever
 * it is read.
 */
export const PROJECT_REF_PATTERN = /^[a-z]{20}$/;

/**
 * The hostname a project reference answers on.
 *
 * @param projectRef - The Supabase project reference.
 * @returns The hostname that reference has.
 */
export function projectHostname(projectRef: string): string {
  return `${projectRef}.${SUPABASE_DOMAIN}`;
}

/**
 * The address every Supabase project answers on.
 *
 * @param projectRef - The Supabase project reference.
 * @returns The address that reference must have.
 */
export function projectAddress(projectRef: string): string {
  return `https://${projectHostname(projectRef)}`;
}

/**
 * The project reference an address names, where it names one.
 *
 * The app's half of the environment carries the address rather than the
 * reference, so this is how a check about a project reaches one from
 * `EXPO_PUBLIC_SUPABASE_URL`. Anything that is not a Supabase project address
 * answers null rather than throwing: a value this cannot read is a value this
 * has nothing to say about, and refusing over it would be refusing for a reason
 * that has nothing to do with whether a project is there.
 *
 * @param address - Whatever an environment file holds as a project address.
 * @returns The reference, or null where the address does not name one.
 */
export function projectRefIn(address: string): string | null {
  const hostname = hostnameOf(address);
  if (hostname?.endsWith(`.${SUPABASE_DOMAIN}`) !== true) return null;
  const subdomain = hostname.slice(0, -`.${SUPABASE_DOMAIN}`.length);
  return PROJECT_REF_PATTERN.test(subdomain) ? subdomain : null;
}

/**
 * The host part of an address, where the address is one.
 *
 * @param address - Whatever an environment file holds.
 * @returns The hostname, or null where it does not parse.
 */
function hostnameOf(address: string): string | null {
  try {
    return new URL(address).hostname;
  } catch {
    return null;
  }
}

/**
 * How long one lookup may take before the answer is that nothing is known.
 *
 * Short on purpose, and short costs nothing here. A name server that has the
 * answer says so in milliseconds, and it says a name is absent just as fast as
 * it says a name is there, so this ceiling is only ever reached by a lookup
 * that was never going to answer. Reaching it lands in `cannot-tell`, which
 * carries on, so the whole of what a tighter ceiling can cost is a warning
 * somebody did not need.
 */
const LOOKUP_TIMEOUT_MS = 2_000;

/**
 * How many times the resolver asks before it gives up.
 *
 * Once. A retry only helps where a first attempt was lost, and a lost attempt
 * is the `cannot-tell` answer this check is happy to give.
 */
const LOOKUP_TRIES = 1;

/**
 * The one resolver code that is proof a project is not there.
 *
 * NXDOMAIN, which c-ares reports under this name: a name server answered, and
 * what it answered is that this name does not exist. That is proof because
 * `supabase.co` carries no wildcard, measured on 1 September 2026 against both
 * a deleted project and a name no project ever had, so a project that is there
 * resolves and a project that is gone does not.
 *
 * **Every other code is a lookup that did not get an answer, and none of them
 * may ever be added to this.** A resolver that timed out, refused the
 * connection, served a failure, answered with no address, or was cancelled has
 * said nothing at all about whether the project exists. A developer on a train,
 * a runner with restricted egress and a flaky resolver all arrive here, and
 * each of them is entitled to their own tooling. Refuse only on proof of
 * absence, never on absence of proof.
 */
const NAME_DOES_NOT_EXIST = 'ENOTFOUND';

/**
 * What asking whether a hosted project is still there came to.
 *
 * Three answers rather than two, and the third is the one that decides whether
 * this check is worth having. Collapsing `cannot-tell` into `gone` locks a
 * developer out of their own tooling the moment a resolver hiccups; collapsing
 * it into `answers` is honest but says so silently. So it is its own answer,
 * carrying the reason, and the caller carries on and says why.
 */
export type ProjectExistence =
  /** The name resolved, so there is a project behind it. */
  | { readonly kind: 'answers' }
  /** A name server said the name does not exist. Proof, and the only proof. */
  | { readonly kind: 'gone' }
  /** Nothing was established either way, and this is why. */
  | { readonly kind: 'cannot-tell'; readonly reason: string };

/**
 * One lookup of one hostname.
 *
 * Settles when the name resolves and rejects with the resolver's own error when
 * it does not, which is the shape `node:dns` already has. A parameter rather
 * than a call, so the three answers can be tested without a network and without
 * a resolver to arrange.
 */
export type LookUpHost = (hostname: string) => Promise<unknown>;

/**
 * The code a rejected lookup carried, where it carried one.
 *
 * @param error - Whatever the lookup rejected with.
 * @returns The code, or undefined where there was none.
 */
function codeOf(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const code: unknown = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code : undefined;
}

/**
 * Turns whatever a failed lookup rejected with into one of the three answers.
 *
 * Exported so the split between proof and no answer is a thing a test can hold
 * directly, because it is the whole of what makes this check an asset rather
 * than a daily obstruction.
 *
 * @param error - Whatever the lookup rejected with.
 * @returns `gone` for NXDOMAIN alone, and `cannot-tell` for everything else.
 */
export function existenceFromLookupFailure(error: unknown): ProjectExistence {
  if (codeOf(error) === NAME_DOES_NOT_EXIST) return { kind: 'gone' };
  const reason = error instanceof Error ? error.message : String(error);
  return { kind: 'cannot-tell', reason };
}

/**
 * Asks the DNS whether one hostname is there, under a ceiling it cannot pass.
 *
 * The resolver's own timeout is the first bound and the cancel below is the
 * second, because a resolver that never calls back would otherwise hang a
 * command that was only checking.
 *
 * @param hostname - The name to look up.
 * @returns The addresses, where the name has any.
 * @throws {Error} The resolver's own error, carrying its own code.
 */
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

/**
 * Asks whether the hosted project a reference names is still there.
 *
 * @param projectRef - The Supabase project reference.
 * @param lookUp - How to look a hostname up. The DNS, unless a test says
 *   otherwise.
 * @returns Which of the three answers the lookup came to.
 */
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

/**
 * What a command says when it refuses, which names the reference and the file.
 *
 * @param projectRef - The project that is not there.
 * @param namedIn - Where the reference was read from.
 * @returns The refusal.
 */
export function goneRefusal(projectRef: string, namedIn: string): string {
  return (
    `${projectRef} is not there. ${namedIn} names it, and ${projectHostname(projectRef)} ` +
    `does not exist in the DNS, which is a name server answering rather than a lookup that ` +
    `could not be made. Nothing was read and nothing was written. ` +
    `Correct ${namedIn} so that it names a project that exists, or leave this command alone ` +
    `until one does.`
  );
}

/**
 * What a command says when the lookup itself did not answer.
 *
 * @param projectRef - The project nothing could be established about.
 * @param reason - What the lookup came back with.
 * @returns The warning.
 */
export function cannotTellWarning(projectRef: string, reason: string): string {
  return (
    `Could not tell whether ${projectRef} is still there: ${reason}. Carrying on, because a ` +
    `lookup that did not answer is not proof a project is gone.`
  );
}

/**
 * Refuses a command aimed at a hosted project that provably is not there.
 *
 * Every command in this repository that resolves a project reference out of an
 * environment file calls this before it reads or writes anything, because the
 * files are not in git and so nothing merged can correct the copy on somebody's
 * machine. That is not hypothetical: there is one database as of 2 September
 * 2026, and between 31 August and that day `.env.production` still named a
 * project which had been deleted, so a push of those values would have
 * overwritten working ones and a migration run would have aimed at nothing.
 * Another machine's copy can still be in that state, because correcting one
 * copy corrects one machine.
 *
 * It throws on proof and warns on anything else. See `NAME_DOES_NOT_EXIST` for
 * why that asymmetry is the whole point of the check.
 *
 * @param projectRef - The reference the environment file named.
 * @param namedIn - The file it was read from, quoted in both messages so a
 *   reader knows which of the two files to go and correct.
 * @param lookUp - How to look a hostname up. The DNS, unless a test says
 *   otherwise.
 * @throws {Error} When a name server says the project does not exist.
 */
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
