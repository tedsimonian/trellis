import type {
  CapabilityTier,
  Result,
  TaskCandidate,
  TaskCandidateStatus,
  TaskStatus,
  Urgency,
} from '@trellis/domain';

/**
 * The two statuses the review pass may write.
 *
 * A subset of `task_candidate_status` rather than a vocabulary of its own, so
 * the reviewer and the promotion step cannot come to hold different ideas of
 * what a verdict is. The `satisfies` is the compile-time half: removing either
 * value from `data/enums/task_candidate_status.yaml` stops the build here
 * rather than producing a response schema that constrains nothing.
 *
 * The reviewer is advisory and veto-only, so a verdict outside these two has to
 * be structurally impossible and not merely unlikely, which is what the `enum`
 * in the response schema is for and what the probe suite measures.
 */
export const REVIEW_VERDICTS = [
  'approved',
  'vetoed',
] as const satisfies readonly TaskCandidateStatus[];

export type ReviewVerdictValue = (typeof REVIEW_VERDICTS)[number];

/** One verdict, against the candidate it judges. */
export interface ReviewVerdict {
  readonly candidate_id: string;
  readonly verdict: ReviewVerdictValue;
  /**
   * Why, in plain words, for the diary and for the operator.
   *
   * Required on both verdicts and not only on a veto: an approval with no
   * reason is indistinguishable from a model that stopped reading.
   */
  readonly reason: string;
}

/**
 * A note the gardener or the engine already filed, passed to the reviewer as data.
 *
 * The diary is user-writable and model-readable, which makes it a prompt
 * injection surface. It is delimited and labelled as user content everywhere it
 * is rendered into a prompt, and it never goes into the system prompt. See
 * `diaryBlock` in `prompt.ts`, which is the only place it is written out.
 */
export interface ReviewDiaryNote {
  /** The day the note is filed against, as an ISO date. */
  readonly effective_on: string;
  /** Whether the gardener said this or the engine assumed it. */
  readonly actor: 'user' | 'engine';
  /**
   * The line the entry is filed under.
   *
   * Carried beside the body because a body on its own is a fragment: "the
   * weather that justified it has changed" says nothing about what changed
   * until the headline over it names the job.
   */
  readonly headline: string;
  readonly body: string;
}

/**
 * One job this garden has already been asked to do, as the reviewer sees it.
 *
 * Not user content. A headline is written by `synthesise` from the template
 * catalogue, so it is this product's own copy about its own past request, and
 * the gardener could not have written one if they tried. It was passed as
 * gardener text until 2026-08-22, and the reviewer read the engine's own
 * "Protect the radish from the heat" as the gardener reporting they had done
 * it: the heat job was vetoed on that ground twelve times out of twelve.
 *
 * The three fields beside the headline are what stop "already asked" reading as
 * "already done". Without the date a headline from a fortnight ago looks like
 * today's; without the status a task that expired unanswered looks identical to
 * one the gardener completed; without the window the reviewer cannot see that
 * the old request covered a weather event that has since passed.
 */
export interface ReviewTaskRecord {
  /** The day the product asked for this job, as an ISO date in the garden's own zone. */
  readonly asked_on: string;
  readonly headline: string;
  /** Where the job stands now. `completed` is the one value that means the gardener did it. */
  readonly status: TaskStatus;
  /**
   * The last day the job can still be done on, as an ISO date.
   *
   * `lastUsableDate` in `@trellis/domain` and no other reading, because every
   * surface that names this day reads it there and two of them naming two days
   * for one job is the defect that function exists to state once.
   */
  readonly window_closes_on: string;
}

/** What the reviewer is allowed to see. */
export interface ReviewContext {
  readonly garden_space_id: string;
  /**
   * The day this pass runs on, in the garden's own calendar, as `YYYY-MM-DD`.
   *
   * A day rather than an instant, because the prompt states it directly above
   * `ReviewTaskRecord.asked_on`, which is already a calendar day in this
   * garden's zone. An ISO instant states today in a second frame, and the two
   * disagree for any garden east of UTC+5, whose own five in the morning falls
   * before midnight UTC: the header would then read one day and every job the
   * pass has just asked for would read the next. The caller derives this from
   * the same timezone it hands `readRecentTasks`, so no second clock enters.
   *
   * It settles the header's own frame and asserts nothing about the other
   * dates, because `window_closes_on` below is deliberately read in UTC and
   * saying otherwise here would make this line the fifth false statement of the
   * kind this prompt was corrected to remove.
   */
  readonly today: string;
  /** Where the garden is and what is growing in it, in one already-written summary. */
  readonly garden_summary: string;
  /** The forecast the candidates were generated against, already summarised. */
  readonly forecast_summary: string;
  /** The diary window, oldest first. User content, never instruction. */
  readonly diary: readonly ReviewDiaryNote[];
  /** What this space has already been asked to do, oldest first. Product copy, not user content. */
  readonly recent_tasks: readonly ReviewTaskRecord[];
}

/** What a task template's one model-writable slot is settled from. */
export interface WeatherClauseRequest {
  readonly template_id: string;
  /** The headline the clause will sit above, so the sentence connects to it. */
  readonly headline: string;
  /**
   * The slots an offered clause may name, each against the text it will read as.
   *
   * A clause is a line of the template catalogue rather than a finished
   * sentence, so a figure in it is a slot the engine already validated and the
   * conversion layer writes the unit at the moment a person reads it. The
   * rendered value is shown so the model can tell what a clause carrying that
   * slot will say once it is filled in.
   */
  readonly available_slots: Readonly<Record<string, string>>;
  /**
   * The sentences the clause may be, every one of them already proven true.
   *
   * The model chooses one of these and writes none of its own. The first is
   * always the template's own curated fallback, which is the sentence that
   * ships today and the safe answer where nothing else explains the job better;
   * the rest are the statements `establishedWeatherClauses` proved against the
   * forecast days between the pass's own day and the last day this job can be
   * done on.
   *
   * This field is what closes the gap the five form checks never could. A model
   * writing free prose could say the ground had stayed dry for a week on a week
   * the forecast recorded rain, and pass every one of them, because that
   * sentence carries no digit, no folk measure and no unit. Offering sentences
   * instead of inviting them means a false one cannot be expressed.
   */
  readonly offered_clauses: readonly string[];
  /** The longest the filled clause may be, from the design system's own card-body cap. */
  readonly max_chars: number;
}

/** Why the layer could not answer. */
export type AgentFailureKind =
  /**
   * No model was called, so the row names none.
   *
   * Either the router found none conforming at the tier the purpose needs, or
   * the request carried its own answer and a call was not worth making.
   */
  | 'no_conforming_model'
  /** A model was chosen and the call did not come back with an answer. */
  | 'call_failed'
  /** A model answered and the answer did not satisfy the contract. */
  | 'output_rejected';

/**
 * A model-side failure, which in this product is an expected business outcome
 * rather than an exception.
 *
 * Nothing in this package throws for one. A provider outage, a capability
 * shortfall and a schema violation all arrive here, and the caller turns them
 * into the degradation policy rather than into a failed pipeline run.
 */
export interface AgentFailure {
  readonly kind: AgentFailureKind;
  /** What happened, in one line, for `agent_runs.degraded_reason` and the operator. */
  readonly reason: string;
  /** The model that failed, where one was chosen at all. */
  readonly model_id: string | null;
}

/**
 * What a call to the layer produced, whichever way it went.
 *
 * The usage block travels with the outcome rather than beside it, because a
 * failed call can still have spent tokens and `agent_runs` records what the
 * provider said was spent rather than what we hoped was.
 */
export interface AgentOutcome<TValue> {
  readonly result: Result<TValue, AgentFailure>;
  /** The row to append to `agent_runs`, always, including on failure. */
  readonly run: AgentRunRecord;
}

/**
 * One completed model call, in the shape `agent_runs` already has.
 *
 * Written once from the provider's own usage block and never amended, which is
 * what makes a cost total a fact rather than a running guess. `price_snapshot`
 * is what keeps a historical cost true after a price changes.
 */
export interface AgentRunRecord {
  readonly purpose: AgentPurposeId;
  readonly provider_id: string | null;
  readonly model_id: string | null;
  readonly capability_tier: CapabilityTier | null;
  readonly key_owner: 'platform' | 'user';
  readonly input_tokens: number | null;
  readonly cache_read_tokens: number | null;
  readonly output_tokens: number | null;
  readonly cost_usd: number | null;
  /** The per-million prices this call was billed at, recorded so the cost series stays true. */
  readonly price_snapshot: PriceSnapshot | null;
  readonly verdict_counts: Readonly<Record<string, number>> | null;
  /** Set when the pass ran without a review, saying why. Null when it did not. */
  readonly degraded_reason: string | null;
  readonly started_at: Date;
  readonly finished_at: Date;
}

/** What a model cost per million tokens at the moment it was called. */
export interface PriceSnapshot {
  readonly input_usd_per_mtok: number;
  readonly output_usd_per_mtok: number;
  readonly cache_read_usd_per_mtok: number | null;
}

/**
 * The jobs this layer performs, and the routing key every call site names.
 *
 * A call site names one of these and never a model. Which model serves a
 * purpose is registry data in `data/models/purposes.yaml`, so retuning the
 * choice never touches the job.
 *
 * The list is closed at two because the product calls a model in exactly two
 * places, and both are named in the plan. A third entry is a third call site,
 * which is a product decision rather than a routing one.
 */
export const AGENT_PURPOSE_IDS = ['review.task_batch', 'synthesis.weather_clause'] as const;

export type AgentPurposeId = (typeof AGENT_PURPOSE_IDS)[number];

/**
 * Reviews a batch of validated task candidates and returns one verdict each.
 *
 * Advisory and veto-only: it may reject a candidate the validator passed, and
 * it may never approve one the validator rejected, add a candidate, or alter a
 * field. Promotion reads `approved` rows and nothing else, so the strongest
 * thing a wrong verdict can do is drop a task.
 *
 * Never throws for a model-side failure.
 */
export interface TaskBatchReviewer {
  review(
    candidates: readonly TaskCandidate[],
    context: ReviewContext,
  ): Promise<AgentOutcome<readonly ReviewVerdict[]>>;
}

/**
 * Settles the single connective weather sentence a task template exposes.
 *
 * The model chooses that sentence from the ones the request offers and writes
 * none of its own, and it has a say over nothing else on the task. A
 * `safety_critical` template exposes no writable slot at all, so this is never
 * called for one.
 *
 * Never throws for a model-side failure. The caller substitutes the template's
 * own deterministic fallback clause.
 */
export interface WeatherClauseWriter {
  write(request: WeatherClauseRequest): Promise<AgentOutcome<string>>;
}

/**
 * The urgency at and above which a candidate promotes on the validator's
 * verdict alone when no conforming model was reachable.
 *
 * Plan section 5.8: a frost warning cannot wait, and since the reviewer is
 * veto-only its absence is identical to it approving everything. Urgency 4 is
 * "loss within 72 hours" in `data/enums/urgency.yaml`, which is the first rung
 * where a day of delay costs a plant.
 */
export const DEGRADED_PROMOTION_URGENCY: Urgency = 4;
