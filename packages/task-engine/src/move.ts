import { movesThePlant, type TaskFamily } from '@trellis/domain';

import { TEMPLATES_BY_ID } from './templates.js';

/**
 * A job that moves a plant from one container to another.
 *
 * The captain's instruction of 24 August 2026: a gardener can swap containers
 * where a task asks for it. Three families ask for it, and each was already in
 * the catalogue as an act rather than as a move: planting out takes a plant
 * raised in a tray and puts it in the bed it will grow in, potting on is the
 * same act one container earlier, and grafting joins a scion to a rootstock,
 * after which the one plant lives where the roots already are.
 *
 * `MOVES_THE_PLANT_BY_FAMILY` is where that is declared, beside every other
 * exhaustive family table, so a family added to `data/enums/task_family.yaml`
 * has to answer whether it moves the plant before the compile passes. This
 * module is the engine's own reading of it, for the reason `once.ts` is the
 * engine's own reading of `REPEAT_BY_FAMILY`: the scripted gardener in the
 * season simulator and the real one on the phone have to mean the same thing by
 * finishing one of these jobs, and two spellings of that would be two gardens.
 *
 * **A move is not an ending and it is not destructive.** Nothing about the plant
 * is lost, and it can be moved again the next time a card asks, which is why the
 * surface behind it is an ordinary choice screen rather than the destructive
 * confirmation.
 *
 * **This says which jobs ask, and nothing here folds the answer.** The fold is
 * `withContainer` in `@trellis/domain`, which is one field, and the question of
 * whether a job may move a plant at all is settled once where the offer is made
 * rather than a second time where the answer is written: `apps/app/src/day/
 * moving.ts` reads this before it draws the control, so a card that does not ask
 * has no way to reach the fold. A second guard beside the write would be a
 * second answer to keep in step.
 */

/**
 * The family behind a template, or null where the catalogue no longer holds it.
 *
 * Soft rather than `familyOf`, which throws, for the reason `once.ts` reads its
 * own record softly: a template renamed out of the catalogue between seasons is
 * a job nobody can name any more, and ending the pass over it would be worse
 * than declining to move a plant nobody asked to move.
 *
 * @param templateId - The template the answered job was written from.
 * @returns The family, or null.
 */
function familyOfTemplate(templateId: string): TaskFamily | null {
  return TEMPLATES_BY_ID.get(templateId)?.family ?? null;
}

/**
 * Whether finishing this job puts the plant somewhere else.
 *
 * @param templateId - The template the job was written from.
 * @returns True where the job's own act is a move between containers.
 */
export function jobMovesThePlant(templateId: string): boolean {
  const family = familyOfTemplate(templateId);
  return family !== null && movesThePlant(family);
}
