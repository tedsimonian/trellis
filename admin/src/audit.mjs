import { nextId } from './store.mjs';

/**
 * Appends one staff action to the audit trail. Rows are never edited later.
 *
 * @param state - Dashboard state
 * @param entry - Actor, action, target, before, after, and reason
 * @returns The audit row that was written
 */
export function writeAudit(state, entry) {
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
  return row;
}
