import type { GardenSpace } from './garden.js';

/**
 * What each plan lets a gardener have, and how a garden is measured against it.
 *
 * Every figure here was settled by the captain on 10 August 2026 and none of it
 * is schema. The whole point of this module is that changing one of these
 * numbers is one edit to one table: there is no column holding a ceiling, no
 * check constraint restating one, no generated artefact carrying one, and no
 * migration to write. `entitlements.test.ts` proves the first half by putting a
 * different table through the same functions, and `packages/db` proves the
 * second half by reading the migrations and finding no name for any of this.
 *
 * **The two counts are different questions and must never become one number.**
 * The interface counts individuals, because drawing asks how crowded the picture
 * is: `garden-density.html` decides how to draw a bed from how many plants stand
 * in it, and `garden-scale.html` decides how to draw a space from how many
 * containers the gardener owns. The entitlement asks how much garden there is,
 * which is a different question with a different answer for plantings: one
 * sowing, one bed of radishes, one row is one planting whether it holds three
 * seedlings or thirty. So `plantings` here counts records and `plantCount` in
 * the app counts plants, and the two are meant to disagree.
 *
 * Containers are the case where both questions have the same answer, and that is
 * deliberate rather than an accident of the code. Three grow bags by the fence
 * are three things in the garden and three things in the picture, and the
 * captain's reasoning for the figure rests on that: three sits inside the rung
 * `garden-scale.html` draws at full size, so a free garden is always drawn in
 * the simplest form the system has. Counting container records instead would
 * break the reasoning, because one record of ten grow bags would pass a ceiling
 * of three and then be drawn as a shortlist.
 *
 * **None of those figures is in force today.** `MVP_ALLOWANCES` is what the
 * product measures a garden against while the MVP is being tested, and it
 * meters no count at all; `allowancesInForce` is the one switch between the two
 * tables, and it is called once, in `apps/app/src/entitlement/plan.ts`. Read
 * that pair before reading a figure below as something a gardener can reach.
 */

/**
 * Which plan a gardener is on.
 *
 * A TypeScript union rather than a value in `data/enums`, on purpose. The
 * catalogue is the source of every closed vocabulary that reaches the database,
 * and adding one there regenerates `0001_enums.sql`; no column anywhere holds a
 * tier, so declaring it would create a Postgres type with nothing to type. It
 * moves into the catalogue on the day a column needs it, which is the day
 * billing lands.
 */
export type PlanTier = 'free' | 'paid';

/**
 * A ceiling a plan sets, or null where it sets none.
 *
 * Null is "this plan does not meter this", which is a statement about the
 * product as it stands rather than a promise of infinity. The free tier is the
 * one the captain gave figures for, so it is the one with numbers in it.
 */
export type Ceiling = number | null;

/** What a plan lets a gardener keep in their garden. */
export interface GardenCeilings {
  readonly spaces: Ceiling;
  /** Individual containers, which is what the gardener owns and what is drawn. */
  readonly containers: Ceiling;
  /** Plantings, meaning sowings and rows, never individual plants. */
  readonly plantings: Ceiling;
}

/**
 * The period an allowance is counted over.
 *
 * Two shapes because the captain stated two, and collapsing them would quietly
 * change one of the numbers. Eight photo diagnoses are "a month", which resets
 * with the calendar. Four review cycles are "per 30 days", which is a window
 * that trails the day it is asked about. A gardener who is asked on the 28th
 * gets a different answer under each rule, so the difference is kept.
 */
export type AllowanceWindow =
  { readonly kind: 'calendar_month' } | { readonly kind: 'rolling_days'; readonly days: number };

/** How many of something a plan pays for, and over what period. */
export interface MeteredAllowance {
  readonly count: number;
  readonly window: AllowanceWindow;
}

/**
 * What a plan gives outright rather than metering, and how far the gift goes.
 *
 * Two ceilings and not two meters, which is the whole reason the gift can sit on
 * the allowance table at all. A meter is a count a plan pays for inside a
 * window, so a null `MeteredAllowance` reads as "this plan pays for none" and
 * the shape has no way to say unlimited. A grant is a count of a thing already
 * given, so `Ceiling` is what it is, and null on it reads the way null reads
 * everywhere else in this module: no ceiling, and every reader offers
 * everything.
 */
export interface DiagnosisGrant {
  /**
   * How many photo diagnoses the account is given outright, for the whole life
   * of it, or null where the plan puts no count on the gift.
   */
  readonly lifetime: Ceiling;
  /**
   * How many healthy verdicts the grant pays for before any further photo
   * spends it, or null where a healthy verdict never spends it.
   */
  readonly healthyVerdicts: Ceiling;
}

/** Everything one plan allows. */
export interface PlanAllowances {
  readonly garden: GardenCeilings;
  /**
   * How many AI review cycles the plan pays for, or null where it meters none.
   *
   * The counter is `agent_runs`, which already holds one row per completed model
   * call and is the whole cost model. Nothing schedules a review per gardener
   * yet, so this is the figure and its window rather than a ledger.
   */
  readonly aiReviewCycles: MeteredAllowance | null;
  /** How many photo diagnoses the plan includes, or null where it includes none. */
  readonly photoDiagnoses: MeteredAllowance | null;
  /**
   * The photo diagnoses the plan gives outright, and how far that gift goes.
   *
   * On the table since 20 August 2026, and it was two module constants read
   * straight by the two functions at the foot of this file until then. That put
   * both figures out of `allowancesInForce`'s reach, so the one table that
   * exists to meter nothing could not switch either off, and with
   * `photoDiagnoses` null on every table the grant is the only thing that ever
   * answers: a second photo diagnosis answered `none` under a posture that locks
   * nothing behind a plan. Neither figure moved; where they are read from did,
   * and `LIFETIME_FREE_DIAGNOSES` and `FREE_HEALTHY_VERDICTS` still carry the
   * captain's reasoning for them.
   */
  readonly diagnosisGrant: DiagnosisGrant;
}

/**
 * How long the free trial runs, in days.
 *
 * Long enough to contain a real gardening event, which a seven-day trial often
 * is not. The store enforces trial eligibility per account, so nobody trials
 * twice and nothing here has to.
 */
export const TRIAL_DAYS = 14;

/**
 * How many photo diagnoses a gardener is given outright, for the life of the
 * account.
 *
 * It belongs to the free tier and it survives a trial: the trial pays while it
 * is running, so a gardener who trials and declines still has this waiting.
 */
export const LIFETIME_FREE_DIAGNOSES = 1;

/**
 * How many healthy verdicts that grant pays for before any further photo spends
 * it.
 *
 * One free "this looks fine". It keeps the gift from being a trap for a curious
 * beginner in week one, without leaving it open to being spent on a run of
 * healthy plants.
 */
export const FREE_HEALTHY_VERDICTS = 1;

/**
 * How many garden spaces the free plan holds.
 *
 * **It was the last count at which the app still drew a way in to adding one.**
 * `garden/add-entry.ts` drew the "Add a space" card on the first two rungs of
 * `garden-scale.html`'s ladder and on no other, and that module is deleted: one
 * space, where the card was alone in the row under the plot, and two or three,
 * where it was the last card of the switcher row. From four the tab opened on the
 * garden index, which carried no add control at all, so four was the count at
 * which the way in disappeared. A plan that held four would have taken the
 * refusal off the screen along with the flow, and the refusal has to stay
 * reachable until a paid tier exists.
 *
 * **That premise is gone and the figure is kept.** The index gained a way in of
 * its own on 22 August 2026, and the captain's playtest of 11 September 2026
 * replaced the switcher with the overview, where the card that adds a space is
 * among the cards that open one. So every shape of the tab now carries its own
 * way in at every count, and `garden/screen.test.ts` holds that as the
 * invariant. Nothing about the figure follows from the ladder any more, which
 * is why the rest of this note is the reasoning that does not rest on it.
 *
 * It was one until 17 August 2026, and one made the add card a control that led
 * to a wall. The free tier is the only tier this product can put anybody on, so
 * the six-step flow behind that card was finished work no gardener could reach.
 * The captain's decision `free-plan-space-allowance` raised it for the MVP.
 * Nothing about the cost model moved: the spread between a light and a heavy
 * gardener is still driven by spaces and review cadence, which is why this is
 * three rather than the eight the design system's own You screen draws.
 *
 * On 18 August 2026 it stopped gating anything at all, along with the other two
 * counts; see `MVP_ALLOWANCES`. The figure and the reasoning are kept because
 * this is the number that comes back when plans do, and re-deriving it would
 * mean re-deriving the ladder it rests on. One thing it was holding up went
 * with it, and it has since been closed at the other end: three was chosen as
 * the last count at which the add card is drawn, and every count draws one now,
 * so a garden of any size keeps the way in whether or not a ceiling stands
 * under it.
 */
export const FREE_GARDEN_SPACES = 3;

/**
 * What each plan allows.
 *
 * The captain's figures of 10 August 2026, and the only place any of them is
 * written. Where a plan sets no figure the entry is null and says so, because
 * the alternative is a number nobody chose.
 *
 * Nothing measures a garden against this table today. `MVP_ALLOWANCES` below
 * says why, and `allowancesInForce` is what picks between them.
 */
export const PLAN_ALLOWANCES: Readonly<Record<PlanTier, PlanAllowances>> = {
  free: {
    // Three containers sits inside the rung `garden-scale.html` draws at full
    // size, and it is also the largest exact answer onboarding's own count
    // question can give: `offeredWithin` drops "Four or more" the moment a plan
    // sets any ceiling, so a container figure above three would need the design
    // system to write more answers first. Ten plantings is a real garden, and
    // it cannot be reached by a single sowing. The space figure is above.
    garden: { spaces: FREE_GARDEN_SPACES, containers: 3, plantings: 10 },
    // The budget-safe number rather than the generous one. Four cycles puts a
    // free gardener at about the modelled monthly constraint; eight would be
    // 2.3 times it and only pays off if conversion beats three percent.
    aiReviewCycles: { count: 4, window: { kind: 'rolling_days', days: 30 } },
    // None as an allowance. What a free gardener has is the lifetime grant
    // below, which is a gift rather than a meter.
    photoDiagnoses: null,
    // The grant, which is the free tier's own: the two constants above carry the
    // captain's reasoning for both figures and this is the row they belong to.
    diagnosisGrant: { lifetime: LIFETIME_FREE_DIAGNOSES, healthyVerdicts: FREE_HEALTHY_VERDICTS },
  },
  paid: {
    // No ceiling the captain has set. The free tier is where the caps live, and
    // inventing a paid one here would be firstmate choosing a number.
    garden: { spaces: null, containers: null, plantings: null },
    // Not metered today. The figure the captain settled for the paid tier is
    // the diagnosis one below; the review cadence has no paid figure yet, and a
    // number written here would be one nobody chose.
    aiReviewCycles: null,
    // Eight holds diagnosis to about 15 percent of what is actually netted.
    // Beyond eight the gardener buys a credit pack, which is a later slice.
    photoDiagnoses: { count: 8, window: { kind: 'calendar_month' } },
    // The free tier's two figures again, and repeating them is the point rather
    // than an oversight: the grant is a fact about the account and not a feature
    // of a plan. It survives a trial, so a gardener the trial has made paid
    // still has it waiting, and `payerForDiagnosis` still falls through to it
    // once the month above is spent. The two module constants already answered
    // for both tiers, so writing the same figures here moves nothing a gardener
    // meets. A paid figure of the captain's own would replace them.
    diagnosisGrant: { lifetime: LIFETIME_FREE_DIAGNOSES, healthyVerdicts: FREE_HEALTHY_VERDICTS },
  },
};

/**
 * What a gardener is allowed while the MVP is being tested, which is every
 * feature and as much garden as they care to describe.
 *
 * The captain's direction of 18 August 2026, in their own words: "right now
 * everything is on develop and we are developing an MVP, so we need to test out
 * every feature, we will introduced paid plans and locked features after the
 * MVP has settled". It is quoted as it was said, which is why it names a branch
 * that no longer exists: there were two long-lived branches then and there is
 * one since 31 August 2026, and the direction is about the MVP rather than
 * about where the work sits. So no space, no container and no planting is refused
 * because of a plan, and nobody setting up is told that a bigger garden comes
 * with a paid one. There is no store, no receipt and no purchase flow, so a
 * ceiling in force today is a refusal with nothing behind it and a sentence
 * about money that cannot be spent.
 *
 * **Every count is null rather than a large number, and that is the whole
 * point.** `Ceiling` already publishes null as "this plan does not meter this",
 * every reader already treats it as offer everything, and onboarding's own
 * count question already keeps its open ended answer for it. A large number
 * would be the same gate wearing a different literal: the gardener would still
 * be counted, still read a total back off a screen, and still be one step from
 * a paywall that does not exist.
 *
 * **Neither meter carries a figure from another tier, and that is the same
 * point again.** Both read `PLAN_ALLOWANCES.free` until 19 August 2026, which
 * left four AI review cycles per rolling thirty days inside the one table that
 * exists because the MVP has no ceilings. Nothing reads either meter today, so
 * no gardener ever met one, but the table would have enforced the free tier the
 * first day a reader was written and nobody would have had to edit this file to
 * do it.
 *
 * **Null means the opposite thing on a count and on a meter, which is why
 * neither meter is a number.** A null `Ceiling` is no ceiling and every reader
 * treats it as offer everything. A null `MeteredAllowance` is "this plan pays
 * for none": `payerForDiagnosis` answers one by falling through to the grant
 * below. So a meter has no way to say unlimited, and a count written on one
 * here would be a figure firstmate chose rather than the captain. Null is what
 * is true today, because neither feature is built and there is nothing to
 * spend. The day one of them is built while the MVP runs, the direction above
 * covers it and the gap to close is the shape rather than these two lines.
 *
 * **The grant is the one thing here that really can say unlimited, because it
 * is two ceilings rather than a meter.** Both figures were module constants read
 * straight by `payerForDiagnosis` and `grantSurvives` until 20 August 2026, so
 * this table could not reach either of them: with `photoDiagnoses` null the
 * grant is the only thing that ever answers, and a second photo diagnosis
 * answered `none` on the table that exists because nothing is locked behind a
 * plan. Null on both is the posture stated in the shape that already publishes
 * it, and it is not the meters' null wearing a different name: the grant asks
 * how many have been spent, which is a count against a ceiling, so no reader
 * had to learn a new state here either.
 */
export const MVP_ALLOWANCES: PlanAllowances = {
  garden: { spaces: null, containers: null, plantings: null },
  aiReviewCycles: null,
  photoDiagnoses: null,
  diagnosisGrant: { lifetime: null, healthyVerdicts: null },
};

/**
 * Which table a garden is measured against, which is the unmetered one today.
 *
 * The posture is an argument rather than a constant read in here, for the
 * reason every allowance in this module is an argument: the same code answers
 * for either, so a test proves both and turning plans back on is one word at
 * the one call site. `apps/app/src/entitlement/plan.ts` is that site and there
 * is deliberately no second one.
 *
 * @param tier - The tier the gardener holds, which decides nothing at all until
 *        plans are in force.
 * @param plansAreInForce - Whether a plan's figures are enforced.
 * @returns The allowances to measure a garden against.
 */
export function allowancesInForce(tier: PlanTier, plansAreInForce: boolean): PlanAllowances {
  return plansAreInForce ? PLAN_ALLOWANCES[tier] : MVP_ALLOWANCES;
}

/** How much garden there is, as the entitlement counts it. */
export interface GardenScale {
  readonly spaces: number;
  readonly containers: number;
  readonly plantings: number;
}

/**
 * How many individual containers a space holds.
 *
 * A container record carries a quantity, so three grow bags by the fence are one
 * row in the data and three things in the garden. Both the ladder that decides
 * how a space is drawn and the ceiling that decides how much of one a plan holds
 * read this, because the captain's reasoning for the container figure is that
 * the two agree.
 *
 * @param space - The space.
 * @returns The count of individual containers.
 */
export function containerCount(space: GardenSpace): number {
  return space.containers.reduce((total, container) => total + container.quantity, 0);
}

/**
 * How much garden a set of spaces is.
 *
 * @param spaces - Every space the gardener has.
 * @returns The three counts, measured the way the entitlement measures them.
 */
export function gardenScale(spaces: readonly GardenSpace[]): GardenScale {
  let containers = 0;
  let plantings = 0;
  for (const space of spaces) {
    containers += containerCount(space);
    // Records and never quantities. A row of thirty radishes is one sowing.
    plantings += space.plantings.length;
  }
  return { spaces: spaces.length, containers, plantings };
}

/** Which of the three garden ceilings is being asked about. */
export type GardenCap = keyof GardenCeilings;

/** Where a garden stands against one ceiling. */
export interface CapState {
  /** How many the gardener has. */
  readonly held: number;
  /** What the plan allows, or null where it sets no figure. */
  readonly ceiling: Ceiling;
  /** How many more the plan allows, or null where it sets no figure. */
  readonly left: number | null;
  /** True where the plan allows no more. */
  readonly reached: boolean;
}

/**
 * Where a garden stands against one of the three ceilings.
 *
 * The allowances are an argument rather than a lookup inside this function,
 * which is what makes the figures configuration: the same code answers for any
 * table, so changing a number is changing the table and nothing else.
 *
 * @param scale - How much garden there is.
 * @param allowances - What the gardener's plan allows.
 * @param cap - Which ceiling.
 * @returns Where the garden stands against it.
 */
export function capState(scale: GardenScale, allowances: PlanAllowances, cap: GardenCap): CapState {
  const held = scale[cap];
  const ceiling = allowances.garden[cap];
  if (ceiling === null) return { held, ceiling, left: null, reached: false };
  const left = Math.max(0, ceiling - held);
  return { held, ceiling, left, reached: left === 0 };
}

/** What the store says a gardener pays for, and when their trial began. */
export interface Subscription {
  /** The plan they hold outside any trial. */
  readonly plan: PlanTier;
  /**
   * The day the trial began, as a calendar date, or null where none ever did.
   *
   * A calendar date rather than an instant, because a trial is counted in days
   * on the gardener's own calendar and an instant would end one a few hours
   * early for anybody who started theirs in the evening.
   */
  readonly trialStartedOn: string | null;
}

/** How many milliseconds there are in a day, for counting a trial out. */
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * How many whole days there are between two calendar dates.
 *
 * @param from - The earlier date, as `YYYY-MM-DD`.
 * @param to - The later date, in the same shape.
 * @returns The count, which is negative where `to` comes first.
 */
function daysBetween(from: string, to: string): number {
  return Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MILLISECONDS_PER_DAY,
  );
}

/**
 * How many days of a trial are left.
 *
 * @param subscription - What the store says.
 * @param today - The gardener's own calendar date.
 * @returns The count, which is nought where no trial is running.
 */
export function trialDaysLeft(subscription: Subscription, today: string): number {
  const started = subscription.trialStartedOn;
  if (started === null) return 0;
  return Math.max(0, TRIAL_DAYS - daysBetween(started, today));
}

/**
 * Which plan's allowances apply today.
 *
 * A running trial is paid, because the trial is what pays while it runs. That
 * is the whole of why the lifetime grant survives one: the grant belongs to the
 * free tier and a trial never reaches it.
 *
 * @param subscription - What the store says.
 * @param today - The gardener's own calendar date.
 * @returns The tier whose allowances apply.
 */
export function tierOn(subscription: Subscription, today: string): PlanTier {
  return trialDaysLeft(subscription, today) > 0 ? 'paid' : subscription.plan;
}

/** What a photo diagnosis was paid for by. */
export type DiagnosisPayer = 'plan' | 'grant' | 'none';

/** What is known about a gardener's diagnoses when one more is asked for. */
export interface DiagnosisLedger {
  /** Which tier's allowances apply, which `tierOn` answers. */
  readonly tier: PlanTier;
  /** How many the plan has already covered inside its own window. */
  readonly usedInWindow: number;
  /** How many of the lifetime grant have been spent. */
  readonly grantSpent: number;
}

/**
 * Whether one more of something fits under a ceiling.
 *
 * The one place null-is-no-ceiling is turned into an answer outside `capState`,
 * which asks the same question of a garden and reports the arithmetic as well.
 *
 * @param spent - How many have gone already.
 * @param ceiling - What the plan allows, or null where it sets no figure.
 * @returns True where the next one is covered.
 */
function fitsUnder(spent: number, ceiling: Ceiling): boolean {
  return ceiling === null || spent < ceiling;
}

/**
 * What would pay for one more photo diagnosis.
 *
 * The plan first and the grant second, which is the captain's own order: the
 * trial pays while it is running and the grant survives it. A paid gardener
 * past their monthly allowance answers `none`, because the decision file sends
 * them to a credit pack and a credit pack is a slice that does not exist.
 *
 * Both halves are read off the table it is given, which is what lets
 * `allowancesInForce` answer for the MVP as well as for a plan. The grant used
 * to be a module constant here, so the unmetered table could not switch it off
 * and the second diagnosis of a posture that locks nothing answered `none`.
 *
 * @param ledger - The tier, what the plan has covered and what the grant has.
 * @param allowances - What that tier allows.
 * @returns What pays, or `none` where nothing does.
 */
export function payerForDiagnosis(
  ledger: DiagnosisLedger,
  allowances: PlanAllowances,
): DiagnosisPayer {
  const metered = allowances.photoDiagnoses;
  if (metered !== null && ledger.usedInWindow < metered.count) return 'plan';
  return fitsUnder(ledger.grantSpent, allowances.diagnosisGrant.lifetime) ? 'grant' : 'none';
}

/** What an inspected photo turned out to be. */
export type DiagnosisVerdict = 'healthy' | 'problem';

/**
 * Whether the lifetime grant survives the diagnosis it just paid for.
 *
 * A healthy verdict is free once and then it is not. The first "this looks
 * fine" leaves the grant where it was; anything after it spends the grant,
 * whatever the verdict.
 *
 * The count is an argument like every other figure in this module, and it was a
 * module constant read in here until 20 August 2026, which put it out of
 * `allowancesInForce`'s reach along with the lifetime figure it guards.
 *
 * @param verdict - What the photo turned out to be.
 * @param healthyVerdictsSoFar - How many healthy verdicts this account has had.
 * @param allowances - What the gardener's plan allows.
 * @returns True where the grant is left unspent.
 */
export function grantSurvives(
  verdict: DiagnosisVerdict,
  healthyVerdictsSoFar: number,
  allowances: PlanAllowances,
): boolean {
  return (
    verdict === 'healthy' &&
    fitsUnder(healthyVerdictsSoFar, allowances.diagnosisGrant.healthyVerdicts)
  );
}
