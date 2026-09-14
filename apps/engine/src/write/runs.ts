import { send } from '@trellis/db/postgrest';
import type { AgentRunRecord } from '@trellis/agent';

import type { EngineClient } from '../supabase.js';

export async function writeAgentRun(
  client: EngineClient,
  record: AgentRunRecord,
  profileId: string,
  gardenSpaceId: string,
): Promise<void> {
  await send('agent_runs', () =>
    client.from('agent_runs').insert({
      profile_id: profileId,
      garden_space_id: gardenSpaceId,
      purpose: record.purpose,
      provider_id: record.provider_id,
      model_id: record.model_id,
      capability_tier: record.capability_tier,
      key_owner: record.key_owner,
      input_tokens: record.input_tokens,
      cache_read_tokens: record.cache_read_tokens,
      output_tokens: record.output_tokens,
      cost_usd: record.cost_usd,
      price_snapshot: record.price_snapshot,
      verdict_counts: record.verdict_counts,
      degraded_reason: record.degraded_reason,
      started_at: record.started_at.toISOString(),
      finished_at: record.finished_at.toISOString(),
    }),
  );
}
