import type {
  CalendarDay,
  CapabilityTier,
  Result,
  TaskCandidate,
  TaskCandidateStatus,
  TaskStatus,
  Urgency,
} from '@trellis/domain';

export const REVIEW_VERDICTS = [
  'approved',
  'vetoed',
] as const satisfies readonly TaskCandidateStatus[];

export type ReviewVerdictValue = (typeof REVIEW_VERDICTS)[number];

export interface ReviewVerdict {
  readonly candidate_id: string;
  readonly verdict: ReviewVerdictValue;
  readonly reason: string;
}

export interface ReviewDiaryNote {
  readonly effective_on: CalendarDay;
  readonly actor: 'user' | 'engine';
  readonly headline: string;
  readonly body: string;
}

export interface ReviewTaskRecord {
  readonly asked_on: CalendarDay;
  readonly headline: string;
  readonly status: TaskStatus;
  readonly window_closes_on: CalendarDay;
}

export interface ReviewContext {
  readonly garden_space_id: string;
  /** A calendar day in the garden's own zone, as `YYYY-MM-DD`. An instant would read as the next day for a garden east of UTC+5. */
  readonly today: CalendarDay;
  readonly garden_summary: string;
  readonly forecast_summary: string;
  readonly diary: readonly ReviewDiaryNote[];
  readonly recent_tasks: readonly ReviewTaskRecord[];
}

export interface WeatherClauseRequest {
  readonly template_id: string;
  readonly headline: string;
  readonly available_slots: Readonly<Record<string, string>>;
  readonly offered_clauses: readonly string[];
  readonly max_chars: number;
}

export type AgentFailureKind = 'no_conforming_model' | 'call_failed' | 'output_rejected';

export interface AgentFailure {
  readonly kind: AgentFailureKind;
  readonly reason: string;
  readonly model_id: string | null;
}

export interface AgentOutcome<TValue> {
  readonly result: Result<TValue, AgentFailure>;
  readonly run: AgentRunRecord;
}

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
  readonly price_snapshot: PriceSnapshot | null;
  readonly verdict_counts: Readonly<Record<string, number>> | null;
  readonly degraded_reason: string | null;
  readonly started_at: Date;
  readonly finished_at: Date;
}

export interface PriceSnapshot {
  readonly input_usd_per_mtok: number;
  readonly output_usd_per_mtok: number;
  readonly cache_read_usd_per_mtok: number | null;
}

export const AGENT_PURPOSE_IDS = ['review.task_batch', 'synthesis.weather_clause'] as const;

export type AgentPurposeId = (typeof AGENT_PURPOSE_IDS)[number];

export interface TaskBatchReviewer {
  review(
    candidates: readonly TaskCandidate[],
    context: ReviewContext,
  ): Promise<AgentOutcome<readonly ReviewVerdict[]>>;
}

export interface WeatherClauseWriter {
  write(request: WeatherClauseRequest): Promise<AgentOutcome<string>>;
}

export const DEGRADED_PROMOTION_URGENCY: Urgency = 4;
