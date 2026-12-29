import { writeAudit } from './audit.mjs';
import { staffAuthConnection, writeStaffRole } from './staff.mjs';
import { gardenStoreConnected, persistNote } from './persist.mjs';
import { gardenerById, nextId, staffById } from './store.mjs';
import { isStaffRole } from './permissions.mjs';

function requireReason(reason) {
  const text = typeof reason === 'string' ? reason.trim() : '';
  if (text.length < 3) return { error: 'A reason of at least three characters is required.', status: 400 };
  return { reason: text };
}

/**
 * Adds a support note to a user account.
 *
 * @param request - State, staff actor, user id, and note text
 * @returns The note, or an error when it is too short or could not be stored
 */
export async function addNote(request) {
  const gardener = gardenerById(request.state, request.gardenerId);
  if (gardener === undefined && request.liveUser !== true) {
    return { error: 'No user matches that id.', status: 404 };
  }
  const text = typeof request.text === 'string' ? request.text.trim() : '';
  if (text.length < 3) return { error: 'A note needs at least three characters.', status: 400 };
  const note = {
    id: nextId(request.state.notes, 'note'),
    gardenerId: request.gardenerId,
    authorId: request.actor.id,
    text,
    at: new Date().toISOString(),
  };
  if (!(await keepNote(note))) {
    return { error: 'The note was not saved. Try again later.', status: 503 };
  }
  request.state.notes.unshift(note);
  await writeAudit(request.state, {
    actorId: request.actor.id,
    actorName: request.actor.name,
    action: 'support.note',
    target: request.gardenerId,
    before: null,
    after: note.id,
    reason: 'Support note added',
  });
  return { note };
}

/**
 * Stores a note. With no store connected the dashboard shows sample users only, and their notes
 * last as long as the process.
 *
 * @param note - Note record
 * @returns True when the note was kept
 */
async function keepNote(note) {
  return gardenStoreConnected() ? persistNote(note) : true;
}

/**
 * Changes a staff member's role. Admin only, enforced by the caller.
 *
 * @param request - State, staff actor, target staff id, role, and reason
 * @returns The updated staff record, or an error
 */
export async function setRole(request) {
  const reason = requireReason(request.reason);
  if (reason.error) return reason;
  if (!isStaffRole(request.role)) return { error: 'That role is not recognised.', status: 400 };
  if (request.staffId === request.actor.id && request.role !== 'admin') {
    return { error: 'An admin cannot remove their own admin role.', status: 409 };
  }
  if (staffAuthConnection().live) {
    return setLiveRole(request, reason.reason);
  }
  return setSampleRole(request, reason.reason);
}

async function setLiveRole(request, reason) {
  const before = request.actor.role;
  const written = await writeStaffRole({ staffId: request.staffId, role: request.role });
  if (written.error) return written;
  await writeAudit(request.state, {
    actorId: request.actor.id,
    actorName: request.actor.name,
    action: 'roles.write',
    target: request.staffId,
    before,
    after: request.role,
    reason,
  });
  return written;
}

async function setSampleRole(request, reason) {
  const person = staffById(request.state, request.staffId);
  if (person === undefined) return { error: 'No sample staff member matches that id.', status: 404 };
  const before = person.role;
  person.role = request.role;
  await writeAudit(request.state, {
    actorId: request.actor.id,
    actorName: request.actor.name,
    action: 'roles.write',
    target: person.id,
    before,
    after: person.role,
    reason,
  });
  return { staff: person };
}
