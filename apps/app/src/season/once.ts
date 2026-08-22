import type { GardenSpace, TaskCandidate } from '@trellis/domain';
import { REPEAT_BY_FAMILY } from '@trellis/domain';
import { plantingAfterOneTimeJob } from '@trellis/task-engine';

import { candidatesById, type Season } from '../day/season';
import type { WireSeededSeason } from '../generated/seeded-season';
import { completions, type AnswerLog } from '../record/answers';

/**
 * The gardener finishing a job that only ever happens once, and the job staying
 * finished.
 *
 * A rule stops firing when answering it changes the garden in a way the rule
 * itself reads. Staking changed nothing at all: `ruleSupport` fires on the
 * plant's stage, the stage does not move when a stake goes in, and the card came
 * back every seven days until the season ended. A cherry tomato walked alone
 * through the committed recording was handed twenty-two of them on this path and
 * twenty-six in the season simulator, which plans the same garden under a cap of
 * its own. Thinning has the same shape, one card too many per batch.
 *
 * The engine gained the whole mechanism on 21 August 2026: `REPEAT_BY_FAMILY`
 * says which families are one act, `plantings.jobs_done` is where the answer
 * lands, and `oneTimeJobIsDone` is what the validator consults before it
 * releases another. Nothing in the app wrote the record, so a gardener on the
 * phone still got the weekly card. This is that write.
 *
 * **Two differences from `season/stocked.ts`, which is otherwise this file's
 * twin.**
 *
 * A supply job is settled across every plant sharing a crop or a container,
 * because a crop's seed is bought once however many sowings of it are planned.
 * A job done is not: driving a stake in settles the one plant it went next to
 * and says nothing whatever about the plant beside it. So there is no grouping
 * here and none is wanted.
 *
 * And the first answer is the true one. A supply mark is a state the gardener
 * can take back; this is a fact about a day that has already happened, so a
 * replayed log keeps the day it first recorded rather than moving it to the day
 * of the replay. `withJobDone` in the domain is where that is held, and
 * `set_job_done` in `0030_a_job_done_once_stays_done.sql` says the same thing in
 * SQL with `ON CONFLICT DO NOTHING`.
 *
 * Pure, and no React in it, which is the split every rule in this app keeps.
 * `season/use-once.ts` is the wiring and `use-season.tsx` holds the result.
 */

/** One job the answer log says is finished for good, and the plant it was about. */
export interface OneTimeJob {
  /** The space the plant stands in, which is what the fold walks. */
  readonly spaceId: string;
  /** The one plant the work was done to, and never a group. */
  readonly plantingId: string;
  /**
   * The template the card was written from, which is what the record is keyed on.
   *
   * The template and not the family, because that is the rule the schema already
   * keeps: `tasks` stores a template and `familyOf` derives the family from it.
   * `oneTimeJobIsDone` derives it back at the far end, so two templates that are
   * one job in different words cannot slip past each other.
   */
  readonly templateId: string;
  /**
   * The day the work happened, as `YYYY-MM-DD`.
   *
   * The gardener's own answer and never the day they gave it, which is the same
   * reading `season/worked.ts` takes: a job answered after its window has closed
   * is asked which day the work happened on. See `day/completion.ts`.
   */
  readonly on: string;
}

/** What one answered job settles for good, or null where it settles nothing. */
function oneTimeJobBehind(candidate: TaskCandidate | undefined, on: string): OneTimeJob | null {
  // Three guards rather than one expression, because a job the plan no longer
  // offers, a job about no plant at all and a job that comes back next week are
  // three different reasons to record nothing.
  if (candidate === undefined) return null;
  const { garden_space_id: spaceId, planting_id: plantingId, template_id: templateId } = candidate;
  if (plantingId === null) return null;
  if (REPEAT_BY_FAMILY[candidate.family] !== 'once_per_planting') return null;
  return { spaceId, plantingId, templateId, on };
}

/**
 * Every job the gardener's answers say is finished for good.
 *
 * `REPEAT_BY_FAMILY` is read here as well as inside `plantingAfterOneTimeJob`,
 * and that is a second reader rather than a second answer: the table is the one
 * declaration and the engine's move still refuses anything this let through by
 * mistake. Reading it here is what keeps a watering answer from walking the
 * whole garden to write nothing.
 *
 * Only the standing answer for each job counts, which is what `completions`
 * already returns: a job answered Done and then declined is a job the gardener
 * took back, and it settles nothing.
 *
 * @param season - The season as it is drawn.
 * @param log - Everything the gardener has answered.
 * @returns One entry per answered job that only ever happens once, oldest first.
 */
export function oneTimeJobsFrom(season: Season, log: AnswerLog): readonly OneTimeJob[] {
  const byId = candidatesById(season);
  const settled: OneTimeJob[] = [];
  for (const completion of completions(log)) {
    const job = oneTimeJobBehind(byId.get(completion.taskId), completion.effectiveOn);
    if (job !== null) settled.push(job);
  }
  return settled;
}

/**
 * One space, with this finished job written on the one plant it was about.
 *
 * @param space - The space as it stands.
 * @param job - What the gardener finished.
 * @returns The space, or exactly the one that came in.
 */
function settledSpace(space: GardenSpace, job: OneTimeJob): GardenSpace {
  if (space.id !== job.spaceId) return space;
  const plantings = space.plantings.map((planting) =>
    planting.id === job.plantingId
      ? plantingAfterOneTimeJob(planting, job.templateId, job.on)
      : planting,
  );
  return plantings.every((planting, at) => planting === space.plantings[at])
    ? space
    : { ...space, plantings };
}

/**
 * The stored season with every one-time job the gardener has finished on it.
 *
 * The wire and not the drawn season, for the reason every other fold in this
 * folder is on the wire: the wire is what is written back to the device, and
 * rebuilding one shape from the other is how the drawn season and the stored one
 * come to disagree.
 *
 * The same object back where nothing moved, which is what stops a rebuild and a
 * write firing on an answer that settled nothing. That is the ordinary morning:
 * a watering and a picking are new jobs every time and settle nothing at all.
 *
 * @param wire - The season as it is stored.
 * @param jobs - What the answer log said, from `oneTimeJobsFrom`.
 * @returns The season, with those jobs finished for good.
 */
export function withOneTimeJobs(
  wire: WireSeededSeason,
  jobs: readonly OneTimeJob[],
): WireSeededSeason {
  return jobs.reduce<WireSeededSeason>((carried, job) => {
    const spaces = carried.spaces.map((space) => settledSpace(space, job));
    return spaces.every((space, at) => space === carried.spaces[at])
      ? carried
      : { ...carried, spaces };
  }, wire);
}
