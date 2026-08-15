import type { TaskFamily } from '@trellis/domain';

/**
 * The words the product uses for the act of finishing one kind of job.
 *
 * It lives in the engine rather than in the app because two surfaces now say
 * it, and they must say it identically. The app asks "Which day did you pot it
 * on?" when a job is filed after its window closed, and the engine asks "Did
 * you pot it on?" when a window closed with nothing said at all. Those are the
 * same question a step apart, and two tables of verbs would let the two halves
 * of one conversation use different words for the same work.
 *
 * It sits beside the template catalogue for the same reason that file is one
 * file: `eslint.config.mjs` names both in the folk-measure and hardcoded-unit
 * gates, so a dimension written here would have to be a number and a unit and
 * the unit would have to come from the gardener's own setting.
 */

/**
 * The verb each kind of job is finished with, as the question of when says it.
 *
 * The design system names the work rather than the tap: "Which day did you pot
 * it on?", not "Which day did you do it?". A gardener answering three days late
 * is looking at a list of days and nothing else, so the sentence above it is the
 * only thing left saying which job is being filed.
 *
 * **The record is exhaustive over `TaskFamily`, and that is the whole mechanism.**
 * A family added to `data/enums/task_family.yaml` with no verb here fails to
 * compile, which is what the captain settled on 2026-08-10: a new kind of job
 * cannot ship without its own verb. There is deliberately no fallback sentence,
 * because a fallback is how the flat wording would come back months later with
 * nothing failing. `copy.test.ts` in the app and `confirm.test.ts` here prove both halves.
 *
 * **The verb is written bare, not inflected.** "Did you" already carries the
 * past tense, so the phrase after it is "pot it on" rather than "potted it on".
 * The past-tense form of the same action is the diary's job and the task
 * catalogue already writes it, one `diary_headline` per template.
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
export const COMPLETION_VERB_BY_FAMILY: Readonly<Record<TaskFamily, string>> = {
  // "Sow {plant_name} indoors" / "outdoors", and the next batch of a crop
  // already growing. One verb covers all three, because the list of days is
  // already about one job and the sowing is what the gardener remembers.
  'sow.indoor': 'sow it',
  'sow.direct': 'sow it',
  'sow.succession': 'sow it',
  // `pot it on` is the one specimen `scenario-late-completion.html` draws, and
  // the card states that every other verb is derived from its own family's
  // templates with the source named. `harden it off` is one of those: it comes
  // from "Harden off the {plant_name}, day {hardening_day}" in `templates.ts`,
  // and it appears on no card.
  pot_on: 'pot it on',
  harden_off: 'harden it off',
  // "Plant out the {plant_name}". The gardener's word for it, not the schema's.
  transplant: 'plant it out',
  'water.outdoor': 'water it',
  'water.indoor': 'water it',
  'water.greenhouse': 'water it',
  // "Cover the {plant_name} tonight". The family also covers moving a plant, and
  // the card that was drawn is what says which; this names the common one.
  'frost.protect': 'cover it',
  // "Protect the {plant_name} from the heat", which is the template's own verb.
  'heat.protect': 'protect it from the heat',
  // "Thin the {plant_name} seedlings". Plural, because seedlings are.
  thin: 'thin them',
  // "Put a {support_kind} in for the {plant_name}". The kind is a slot the
  // question has no room for, so it says the support.
  support: 'put the support in',
  // "Pinch out the side shoots" and "the tips". Both plural.
  'prune.pinch': 'pinch them out',
  // "Watch for the female {plant_name} flowers". The job is the watching.
  pollinate: 'watch for the flowers',
  // Moving a plant or changing a grow light. The light is what changed either
  // way, which is the one thing both actions have in common.
  'light.adjust': 'adjust the light',
  // "Hold the greenhouse for the {plant_name}", which is the template's verb.
  'greenhouse.condition': 'hold the greenhouse',
  // Opening or closing it. One word covers both directions, and it is the
  // family's own.
  'greenhouse.vent': 'vent the greenhouse',
  // The one number the app cannot derive, which a thermometer carries.
  'greenhouse.read': 'read the thermometer',
  // "Harvest the {plant_name}" on the card, "Picked the {plant_name}" in the
  // diary. The diary's word, because this sentence is about what happened.
  harvest: 'pick it',
  // "Got the {plant_name} seed in". Never a shop and never a price, per design
  // system amendment A10, so the verb stops at having it.
  acquire: 'get it in',
  // A question the engine cannot answer any other way. What the gardener did
  // was look.
  'observe.confirm': 'check it',
  // "The planting is finished. Clear it and record the outcome."
  end_of_life: 'clear it',
};
