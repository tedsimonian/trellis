import type { TaskFamily } from '@trellis/domain';

/**
 * The words the product uses for the act of finishing one kind of job.
 *
 * It lives in the engine rather than in the app because three surfaces now say
 * it, and they must say it identically. The app asks "Which day did you pot it
 * on?" when a job is filed after its window closed, the engine asks "Did you
 * pot it on?" when a window closed with nothing said at all, and the task detail
 * view's primary says "I have potted it on". Those are one act stated three
 * ways, and separate tables of verbs would let three halves of one conversation
 * use different words for the same work.
 *
 * It sits beside the template catalogue for the same reason that file is one
 * file: `eslint.config.mjs` names both in the folk-measure and hardcoded-unit
 * gates, so a dimension written here would have to be a number and a unit and
 * the unit would have to come from the gardener's own setting.
 */

/**
 * One kind of job's own words, in the two forms the product needs.
 *
 * Two fields on one record rather than two records, because they are two
 * inflections of one phrase and nothing may be able to add one without the
 * other. A family added to `data/enums/task_family.yaml` therefore has to
 * declare both or the build stops, which is the same mechanism the single verb
 * had and the reason it is not two tables sitting next to each other.
 */
export interface CompletionWords {
  /**
   * The bare verb, for a question about the act.
   *
   * "Did you" and "Which day did you" both already carry the past tense, so the
   * phrase after them is "pot it on" rather than "potted it on".
   */
  readonly asked: string;
  /**
   * The same act claimed in the first person, for a control that finishes it.
   *
   * "I have" takes the past participle, so this is the one place an irregular
   * verb has to be written out: "sow it" asked is "sown them" claimed, and no
   * rule turns one into the other.
   *
   * **The pronoun is each form's own.** A question is about the job, so it says
   * "it"; a claim is about the thing in the ground, so a sowing says "them".
   * That is why this is a written phrase rather than a suffix on the one above.
   */
  readonly claimed: string;
}

/**
 * The words each kind of job is finished with.
 *
 * The design system names the work rather than the tap: "Which day did you pot
 * it on?", not "Which day did you do it?", and "I have sown them" on the task
 * detail view rather than "Done". A gardener answering three days late is
 * looking at a list of days and nothing else, so the sentence above it is the
 * only thing left saying which job is being filed.
 *
 * **The record is exhaustive over `TaskFamily`, and that is the whole mechanism.**
 * A family added to `data/enums/task_family.yaml` with no entry here fails to
 * compile, which is what the captain settled on 2026-08-10: a new kind of job
 * cannot ship without its own verb. There is deliberately no fallback sentence,
 * because a fallback is how the flat wording would come back months later with
 * nothing failing. `completion-verb.test.ts` in the app and `confirm.test.ts`
 * here prove both halves.
 *
 * Every phrase below is taken from the family's own templates in
 * `packages/task-engine/src/templates.ts` where it has any, and from the
 * family's rationale in `data/enums/task_family.yaml` where it has none yet.
 * Nothing here is a new register: the words are the ones the catalogue already
 * puts on the card and in the diary. That derivation is what the design system
 * states, settled 16 August 2026: `scenario-late-completion.html` draws one
 * specimen, names the catalogue as the source of the rest, and leaves
 * completeness to the build rather than to a list of two dozen verbs that would
 * go stale the first time a family was added.
 */
export const COMPLETION_WORDS_BY_FAMILY: Readonly<Record<TaskFamily, CompletionWords>> = {
  // "Sow {plant_name} indoors" / "outdoors", and the next batch of a crop
  // already growing. One phrase covers all three, because the list of days is
  // already about one job and the sowing is what the gardener remembers. The
  // claim is `timeline-task-detail.html`'s own drawn words.
  'sow.indoor': { asked: 'sow it', claimed: 'sown them' },
  'sow.direct': { asked: 'sow it', claimed: 'sown them' },
  'sow.succession': { asked: 'sow it', claimed: 'sown them' },
  // `pot it on` is the one specimen `scenario-late-completion.html` draws, and
  // the card states that every other verb is derived from its own family's
  // templates with the source named. `harden it off` is one of those: it comes
  // from "Harden off the {plant_name}, day {hardening_day}" in `templates.ts`,
  // and it appears on no card.
  pot_on: { asked: 'pot it on', claimed: 'potted it on' },
  harden_off: { asked: 'harden it off', claimed: 'hardened it off' },
  // "Plant out the {plant_name}". The gardener's word for it, not the schema's.
  transplant: { asked: 'plant it out', claimed: 'planted it out' },
  // "Graft the {plant_name} onto the rootstock". The gardener's own word for
  // it, and the one act both halves of the phrase name.
  graft: { asked: 'graft it', claimed: 'grafted it' },
  'water.outdoor': { asked: 'water it', claimed: 'watered it' },
  'water.indoor': { asked: 'water it', claimed: 'watered it' },
  'water.greenhouse': { asked: 'water it', claimed: 'watered it' },
  // "Cover the {plant_name}". The family also covers moving a plant, and the
  // card that was drawn is what says which; this names the common one.
  'frost.protect': { asked: 'cover it', claimed: 'covered it' },
  // "Protect the {plant_name} from the heat", which is the template's own verb.
  'heat.protect': { asked: 'protect it from the heat', claimed: 'protected it from the heat' },
  // "Thin the {plant_name} seedlings". Plural, because seedlings are.
  thin: { asked: 'thin them', claimed: 'thinned them' },
  // "Put a {support_kind} in for the {plant_name}". The kind is a slot neither
  // sentence has room for, so both say the support.
  support: { asked: 'put the support in', claimed: 'put the support in' },
  // "Pinch out the side shoots" and "the tips". Both plural.
  'prune.pinch': { asked: 'pinch them out', claimed: 'pinched them out' },
  // "Watch for the female {plant_name} flowers". The job is the watching, and
  // the claim leans on the headline above it for what was watched for.
  pollinate: { asked: 'watch for the flowers', claimed: 'watched for them' },
  // Moving a plant or changing a grow light. The light is what changed either
  // way, which is the one thing both actions have in common.
  'light.adjust': { asked: 'adjust the light', claimed: 'adjusted the light' },
  // "Hold the greenhouse for the {plant_name}", which is the template's verb.
  'greenhouse.condition': { asked: 'hold the greenhouse', claimed: 'held the greenhouse' },
  // Opening or closing it. One word covers both directions, and it is the
  // family's own.
  'greenhouse.vent': { asked: 'vent the greenhouse', claimed: 'vented the greenhouse' },
  // The one number the app cannot derive, which a thermometer carries.
  'greenhouse.read': { asked: 'read the thermometer', claimed: 'read the thermometer' },
  // "Harvest the {plant_name}" on the card, "Picked the {plant_name}" in the
  // diary. The diary's word, because both sentences are about what happened.
  harvest: { asked: 'pick it', claimed: 'picked it' },
  // "Got the {plant_name} seed in". Never a shop and never a price, per design
  // system amendment A10, so the words stop at having it.
  acquire: { asked: 'get it in', claimed: 'got it in' },
  // A question the engine cannot answer any other way. What the gardener did
  // was look.
  'observe.confirm': { asked: 'check it', claimed: 'checked it' },
  // "The planting is finished. Clear it and record the outcome."
  end_of_life: { asked: 'clear it', claimed: 'cleared it' },
};
