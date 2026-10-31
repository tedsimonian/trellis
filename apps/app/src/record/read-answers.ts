import { supabase } from '../backend/supabase';

const READ_TIMEOUT_MS = 10_000;

const PAGE_ROWS = 1000;

const ANSWER_COLUMNS =
  'task_key,occurred_at,answer,answered_on,effective_on,source,last_of_it,every_day,card,sow_again,received_at';

async function readPage(since: string | null, from: number): Promise<readonly unknown[] | null> {
  const rows = supabase.from('answers').select(ANSWER_COLUMNS);
  const { data, error } = await (since === null ? rows : rows.gte('received_at', since))
    .order('received_at')
    .order('task_key')
    .order('occurred_at')
    .range(from, from + PAGE_ROWS - 1)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return error === null && Array.isArray(data) ? data : null;
}

// PostgREST may answer a page with fewer rows than asked for when its own row cap is lower, so only
// an empty page ends the read. https://docs.postgrest.org/en/v13/references/configuration.html#db-max-rows
export async function readAccountAnswers(since: string | null): Promise<readonly unknown[] | null> {
  const rows: unknown[] = [];
  let page = await readPage(since, 0);
  while (page !== null && page.length > 0) {
    rows.push(...page);
    page = await readPage(since, rows.length);
  }
  return page === null ? null : rows;
}
