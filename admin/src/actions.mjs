import { writeAudit } from './audit.mjs';
import { gardenerById, nextId, staffById } from './store.mjs';
import { isStaffRole } from './permissions.mjs';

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
