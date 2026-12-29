import { persistAudit, readAuditTrail } from './persist.mjs';
import { nextId } from './store.mjs';

/**
 * Appends one staff action to the audit trail. Rows are never edited later, except that deleting an
 * account takes that person's details out of the rows about them.
 *
 * @param state - Dashboard state
 * @param entry - Actor, action, target, before, after, and reason
 * @returns The audit row that was written
 */
export async function writeAudit(state, entry) {
  const row = {
    id: nextId(state.audit, 'aud'),
    actorId: entry.actorId,
    actorName: entry.actorName,
    action: entry.action,
    target: entry.target,
    before: entry.before,
    after: entry.after,
    reason: entry.reason,
    at: new Date().toISOString(),
  };
  state.audit.unshift(row);
  await persistAudit(row);
  return row;
}

/**
 * Loads the durable audit trail, falling back to the in-process rows.
 *
 * @param state - Dashboard state
 * @returns Audit rows newest first
 */
export async function loadAudit(state) {
  const persisted = await readAuditTrail();
  if (persisted.length > 0) return persisted;
  return state.audit;
}
