import { writeAudit } from './audit.mjs';
import { gardenerById, nextId, staffById } from './store.mjs';
import { isStaffRole, roleMay } from './permissions.mjs';

function requireReason(reason) {
  const text = typeof reason === 'string' ? reason.trim() : '';
  if (text.length < 3) return { error: 'A reason of at least three characters is required.', status: 400 };
  return { reason: text };
}

function requireGardener(state, gardenerId) {
  const gardener = gardenerById(state, gardenerId);
  if (gardener === undefined) return { error: 'No sample gardener matches that id.', status: 404 };
  return { gardener };
}

/**
 * Adds a support note to a sample gardener account.
 *
 * @param request - State, staff actor, gardener id, and note text
 * @returns The note, or an error
 */
export function addNote(request) {
  const found = requireGardener(request.state, request.gardenerId);
  if (found.error) return found;
  const text = typeof request.text === 'string' ? request.text.trim() : '';
  if (text.length < 3) return { error: 'A note needs at least three characters.', status: 400 };
  const note = {
    id: nextId(request.state.notes, 'note'),
    gardenerId: found.gardener.id,
    authorId: request.actor.id,
    text,
    at: new Date().toISOString(),
  };
  request.state.notes.unshift(note);
  writeAudit(request.state, {
    actorId: request.actor.id,
    actorName: request.actor.name,
    action: 'support.note',
    target: found.gardener.id,
    before: null,
    after: text,
    reason: text,
  });
  return { note };
}

function grantAmount(role, amount, cap) {
  if (!Number.isInteger(amount) || amount === 0) {
    return { error: 'Credits must be a non-zero whole number.', status: 400 };
  }
  if (roleMay(role, 'credits.grant')) return { amount };
  if (!roleMay(role, 'credits.grant.capped')) {
    return { error: 'This role cannot grant credits.', status: 403 };
  }
  if (amount < 0 || amount > cap) {
    return { error: `Support may grant between 1 and ${cap} credits.`, status: 403 };
  }
  return { amount };
}

/**
 * Grants or deducts sample credits and writes a ledger row.
 *
 * @param request - State, staff actor, gardener id, amount, and reason
 * @returns The ledger row, or an error
 */
export function grantCredits(request) {
  const found = requireGardener(request.state, request.gardenerId);
  if (found.error) return found;
  const reason = requireReason(request.reason);
  if (reason.error) return reason;
  const allowed = grantAmount(request.actor.role, request.amount, request.state.supportCreditCap);
  if (allowed.error) return allowed;
  const before = found.gardener.credits;
  found.gardener.credits = before + allowed.amount;
  const row = {
    id: nextId(request.state.ledger, 'led'),
    gardenerId: found.gardener.id,
    delta: allowed.amount,
    balance: found.gardener.credits,
    reason: reason.reason,
    actorId: request.actor.id,
    at: new Date().toISOString(),
  };
  request.state.ledger.unshift(row);
  writeAudit(request.state, {
    actorId: request.actor.id,
    actorName: request.actor.name,
    action: 'credits.grant',
    target: found.gardener.id,
    before,
    after: found.gardener.credits,
    reason: reason.reason,
  });
  return { ledger: row, credits: found.gardener.credits };
}

function paymentById(state, paymentId) {
  return state.payments.find((row) => row.id === paymentId);
}

function applyPaymentFix(state, payment, kind) {
  const gardener = gardenerById(state, payment.gardenerId);
  if (kind === 'retry' && payment.status === 'failed') {
    payment.status = 'paid';
    if (gardener !== undefined && gardener.status === 'payment_failed') gardener.status = 'active';
    return { ok: true };
  }
  if (kind === 'restore-credits' && payment.status === 'captured_ungranted') {
    payment.status = 'resolved';
    if (gardener !== undefined) gardener.credits += payment.creditsDue ?? 0;
    return { ok: true };
  }
  if (kind === 'mark-resolved' && payment.status !== 'paid') {
    payment.status = 'resolved';
    return { ok: true };
  }
  return { error: 'That payment cannot take this fix.', status: 409 };
}

/**
 * Applies a sample payment fix: retry, restore missing credits, or mark resolved.
 *
 * @param request - State, staff actor, payment id, fix kind, and reason
 * @returns The updated payment, or an error
 */
export function fixPayment(request) {
  const payment = paymentById(request.state, request.paymentId);
  if (payment === undefined) return { error: 'No sample payment matches that id.', status: 404 };
  const reason = requireReason(request.reason);
  if (reason.error) return reason;
  const before = payment.status;
  const applied = applyPaymentFix(request.state, payment, request.kind);
  if (applied.error) return applied;
  writeAudit(request.state, {
    actorId: request.actor.id,
    actorName: request.actor.name,
    action: `payments.${request.kind}`,
    target: payment.id,
    before,
    after: payment.status,
    reason: reason.reason,
  });
  return { payment };
}

/**
 * Turns a sample feature flag on or off.
 *
 * @param request - State, staff actor, flag id, enabled value, and reason
 * @returns The updated flag, or an error
 */
export function setFlag(request) {
  const flag = request.state.flags.find((row) => row.id === request.flagId);
  if (flag === undefined) return { error: 'No sample flag matches that id.', status: 404 };
  const reason = requireReason(request.reason);
  if (reason.error) return reason;
  if (typeof request.enabled !== 'boolean') {
    return { error: 'enabled must be true or false.', status: 400 };
  }
  const before = flag.enabled;
  flag.enabled = request.enabled;
  writeAudit(request.state, {
    actorId: request.actor.id,
    actorName: request.actor.name,
    action: 'flags.write',
    target: flag.id,
    before,
    after: flag.enabled,
    reason: reason.reason,
  });
  return { flag };
}

/**
 * Changes a sample staff member's role. Admin only, enforced by the caller.
 *
 * @param request - State, staff actor, target staff id, role, and reason
 * @returns The updated staff record, or an error
 */
export function setRole(request) {
  const person = staffById(request.state, request.staffId);
  if (person === undefined) return { error: 'No sample staff member matches that id.', status: 404 };
  const reason = requireReason(request.reason);
  if (reason.error) return reason;
  if (!isStaffRole(request.role)) return { error: 'That role is not recognised.', status: 400 };
  if (person.id === request.actor.id && request.role !== 'admin') {
    return { error: 'An admin cannot remove their own admin role.', status: 409 };
  }
  const before = person.role;
  person.role = request.role;
  writeAudit(request.state, {
    actorId: request.actor.id,
    actorName: request.actor.name,
    action: 'roles.write',
    target: person.id,
    before,
    after: person.role,
    reason: reason.reason,
  });
  return { staff: person };
}
