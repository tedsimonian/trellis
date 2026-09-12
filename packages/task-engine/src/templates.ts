import type {
  CropCategory,
  HeatRelief,
  HeatStressResponse,
  MeasurementUnit,
  TaskFamily,
} from '@trellis/domain';

/**
 * How a measurement slot is written out.
 *
 * `figure` states the measurement itself. `water_over_area` states the same depth
 * as the volume it is over one unit of area, which is the second sentence of the
 * watering task and not a second figure.
 */
export type MeasurementRendering = 'figure' | 'water_over_area';

/** A slot carrying a measurement, and the unit the source states it in. */
export interface MeasurementSlot {
  readonly unit: MeasurementUnit;
  readonly rendering: MeasurementRendering;
}

/**
 * The technique behind a figure, and the question that opens it.
 *
 * Two labels rather than one plus a rotating glyph, because the design system's
 * disclosure has no glyph: the label is already the state, and it says what the
 * next press will do. `component-controls.html` states that, and
 * `DisclosureButton` in the app takes the label for the same reason.
 */
export interface TaskTechnique {
  /** What the control says while it is closed, in the gardener's own words. */
  readonly question: string;
  /** What it says once it is open, which is what the next press will do. */
  readonly hide: string;
  /** The technique itself, uncapped, and never written by a model. */
  readonly method: string;
}

/**
 * One piece of work the product asks a gardener for.
 *
 * **A template is how a job is written; a work group is the job itself.** Several
 * families re-issue one piece of work under a second template as the day changes
 * around it: an acquisition is `acquire.seed` while the sowing is still ahead and
 * `acquire.seed.sowing_open` once it stands, a hardening-off run walks
 * `first_day`, `sheltered`, `open_sun` and `overnight` across a fortnight, an
 * outdoor watering flips to `keep_it_even` the day the plant reaches a stage its
 * record names a consistency fault at, and *is it finished* takes the combined
 * body once the picking period runs out under a run that had already fired. In
 * every one of those the gardener has one job in front of them, and the template
 * it is written from is the wrong thing to identify it by.
 *
 * **It is stated here and never parsed off a name.** `familyOf` is too coarse:
 * `acquire.seed` and `acquire.growing_medium` share the family `acquire` for one
 * planting on one day and genuinely are two different jobs, so a rule reading the
 * family would fold two shopping trips into one. A prefix of the identifier is no
 * better, because the identifiers were written to read well rather than to be
 * split on. So the grouping is a field a person fills in, and a template that
 * arrives without one stops the build.
 *
 * **Every template in a group belongs to one family.** The family is what
 * `REPEAT_BY_FAMILY`, `WITHHOLDING_COST_BY_FAMILY` and `JOB_SUBJECT_BY_FAMILY` are
 * keyed on, so two templates in one group with two families would be one job with
 * two repeat rules and two grains. `one-job-written-two-ways.test.ts` refuses one.
 *
 * The six stage questions are six groups rather than one, because they are six
 * different questions asked at six different points of a plant's life. The three
 * heat templates are one, because a crop's heat response is a fact about its
 * record and the job is the same shade cloth either way.
 */
export type WorkGroup =
  | 'sow.direct'
  | 'sow.indoor'
  | 'sow.succession'
  | 'harden_off.run'
  | 'transplant.plant_out'
  | 'water.outdoor'
  | 'water.greenhouse'
  | 'thin.seedlings'
  | 'pot_on'
  | 'support.stake'
  | 'prune.pinch.side_shoots'
  | 'prune.pinch.growing_tip'
  | 'pollinate.by_insects'
  | 'frost.protect.cover'
  | 'heat.protect'
  | 'greenhouse.condition.hold_band'
  | 'greenhouse.vent'
  | 'greenhouse.read'
  | 'graft'
  | 'acquire.seed'
  | 'acquire.plant'
  | 'acquire.growing_medium'
  | 'acquire.support'
  | 'harvest'
  | 'observe.confirm.missed_job'
  | 'end_of_life.is_it_finished'
  | StageObservation;

/**
 * One written template.
 *
 * The captain chose the hybrid: a template per plant and task type, with
 * validated data in named slots, plus at most one connective weather sentence
 * a model has any say over, and even that one it chooses rather than writes.
 * Every other slot is a value from a crop record or a forecast, and no model
 * ever touches one.
 *
 * **No template names a unit.** Design system amendment A6: the gardener chooses
 * whether they read millimetres or inches and Celsius or Fahrenheit, so a slot
 * carrying a dimension declares the unit its *source* stated it in and the
 * conversion layer writes the figure and the unit together. A template that said
 * `{sow_depth} mm` would read wrongly for most of the launch market, and an
 * ESLint rule over this file rejects one that tries.
 *
 * **Five copy fields, and each one is drawn somewhere different.** The headline
 * and the card body are what the task card shows, and the design system caps
 * both: `renderRule.taskHeadlineMaxChars` and `renderRule.cardBodyMaxChars`. The
 * instructions are the whole thing, which the system puts behind a disclosure or
 * in the task detail view and does not cap. The diary headline and the diary
 * note are the dated entry a completed task files, and they are the one place
 * in the catalogue written in the past tense. `copy-length.test.ts` renders
 * every template and fails when any capped field is over, reading the caps from
 * `@trellis/design-tokens` so a change to the system moves the gate with it.
 *
 * **No headline carries free text the gardener typed.** A container label is
 * whatever a person named their bed, so a headline holding one has no length a
 * gate could hold it to. The plant name is curated, so the headline may carry
 * that and nothing else the gardener wrote; the container label belongs in the
 * card body, which sits directly under it on the same card.
 */
export interface TaskTemplate {
  readonly id: string;
  readonly family: TaskFamily;
  /**
   * The piece of work this template writes, which is what two jobs are the same
   * job by.
   *
   * Required rather than defaulted to the identifier, because the whole failure
   * this answers is a second template for an existing job arriving without
   * anybody having thought about it. A default would let the next split through
   * in silence; a required field asks the one question the author of a split
   * template already knows the answer to. See `WorkGroup`.
   */
  readonly work_group: WorkGroup;
  /** Slots the template needs. A missing one is a rejection, not an empty string. */
  readonly required_slots: readonly string[];
  /**
   * The slots that carry a dimension, against the unit their source used.
   *
   * Every one of these reaches the gardener through the conversion layer, which
   * is what makes the same sentence correct in two unit systems. A slot absent
   * from this map is written out as it stands, which is right for a name, a date
   * or a count of days.
   */
  readonly measurement_slots: Readonly<Record<string, MeasurementSlot>>;
  /** The card's first line. Capped, and never carries text the gardener typed. */
  readonly headline: string;
  /**
   * The one line of instruction the card shows under the headline.
   *
   * Capped, so it states the where, the figure that decides the job and nothing
   * else. It is a summary of the instructions and never a replacement for them:
   * the full set stays below, because the detail is the whole value of the
   * product and a card that truncated it would be throwing that away.
   */
  readonly card_body: string;
  /** The whole instruction, uncapped, several lines long. */
  readonly instructions: string;
  /**
   * The line the diary files when the gardener says this job was done, or
   * absent where the job files nothing.
   *
   * Past tense, because the diary is the one surface that reports rather than
   * asks, and it is capped at the same length as the headline: it is the same
   * kind of line, drawn at the same size band, one entry down the same lane. It
   * carries no `{container_label}` for the same reason the headline does not.
   *
   * **Absent on `observe.confirm` and nowhere else.** The diary is a record of
   * what happened in the garden, and answering a question is not something that
   * happened in the garden: it is how the record of something else gets settled.
   * A confirmation that filed its own entry would put "checked the beetroot"
   * beside "watered the beetroot" for one action, which is the log the design
   * system's diary card says a diary must not become. The pair is absent
   * together with `diary_note`, and `diaryPairOf` is what reads them.
   */
  readonly diary_headline?: string;
  /**
   * The sentence under it, which is what makes the entry worth reading back.
   *
   * A diary line with no figure in it teaches nothing a season later, so this
   * states the figure the work was actually done to and where it happened. The
   * design system's ceiling for it is two lines rather than a character count,
   * and the system carries no token for that, so the gate holds it to the card
   * body's cap, which is the nearest length the system does state.
   *
   * Present exactly when `diary_headline` is, and `diaryPairOf` is what refuses
   * a template carrying one without the other.
   */
  readonly diary_note?: string;
  /**
   * What the gardener will see if this went right, in their own bed.
   *
   * The one part of a job no other surface carries, and the reason the detail
   * view has it: a week after sowing, this is what tells a slow seed from a
   * dead one. It states what to look for rather than a date, because the date
   * is the window bar's job and looking is the gardener's.
   *
   * Required on every template, which is the mechanism rather than the wish. A
   * job added with no answer to "how will I know" stops the build, in the same
   * way a task family added with no completion verb does.
   */
  readonly success_criterion: string;
  /**
   * The named action behind a figure, one tap from it, or absent where there is
   * none.
   *
   * The task detail view's rule, from `timeline-task-detail.html`: a beginner
   * told to thin to a distance still does not know what thinning is, so every
   * figure with a real technique behind it carries a closed disclosure and what
   * opens is the technique. Only where there is a real one: a control that
   * opened onto a restatement of the figure would teach the gardener that these
   * controls are not worth pressing.
   *
   * It carries no slot, and that is what keeps it off the task. A copy field
   * with a slot in it is written once per task and stored with it, because the
   * figure it carries is that task's. A technique is the same explanation of
   * the same named action for every task the template ever writes, so it stays
   * catalogue prose and the surface reads it back through `techniqueFor`.
   */
  readonly technique?: TaskTechnique;
  /**
   * Slots a model may settle, and only those.
   *
   * What it settles is which sentence of this product's own goes in the slot,
   * from the offer `establishedWeatherClauses` and this template's own fallback
   * make between them; it writes no text of its own anywhere. A
   * `safety_critical` template declares none, and the validator enforces it, so
   * no slot a model has a say over touches edibility, toxicity or chemical use,
   * and every greenhouse condition template is safety critical because a
   * temperature target is a number from a record, never a sentence from a model.
   *
   * Declaring none does not mean the template has no clause. A template may
   * carry a curated clause in `fallback_clauses` and leave this empty, which is
   * what `sow.indoor.open_window` does, and `clauseSlots` reads both.
   */
  readonly model_writable_slots: readonly string[];
  readonly safety_critical: boolean;
  /**
   * This product's own clause for the slot, which is also the one the offer
   * leads with.
   *
   * Every template carrying a clause slot has one, so a refused or unmade
   * choice produces flatter copy rather than no task, and a template may keep
   * one while declaring the slot unwritable.
   */
  readonly fallback_clauses: Readonly<Record<string, string>>;
}

/** A dimension a crop record states in millimetres, such as a sowing depth. */
const MILLIMETRES: MeasurementSlot = { unit: 'mm', rendering: 'figure' };

/** A dimension a crop record states in centimetres, such as a spacing. */
const CENTIMETRES: MeasurementSlot = { unit: 'cm', rendering: 'figure' };

/** A temperature, which every curated record and every forecast states in Celsius. */
const TEMPERATURE: MeasurementSlot = { unit: 'C', rendering: 'figure' };

/** A depth of water, stated as the volume it is over one unit of area. */
const WATER_OVER_AREA: MeasurementSlot = { unit: 'mm', rendering: 'water_over_area' };

/** A volume a container holds, which the gardener states about their own space. */
const LITRES: MeasurementSlot = { unit: 'l', rendering: 'figure' };

/**
 * The six named actions the design system says carry a technique.
 *
 * `timeline-task-detail.html` names them in one line: "Transplanting, hardening
 * off, pinching a side shoot, staking, and judging ripeness are all the same
 * shape", with thinning as the worked example. Each is written once and shared
 * by every template that asks a gardener to perform it, so two templates cannot
 * explain one action two ways.
 *
 * None of them restates a figure. The figure is already on the screen, in the
 * table directly above the control, and a technique that repeated it would be
 * the restatement the card warns against.
 */

/** Thinning, which is the design card's own worked example. */
const THINNING: TaskTechnique = {
  question: 'How do I thin?',
  hide: 'Hide how to thin',
  method: [
    'Pull the weaker seedling of each close pair and leave the stronger one standing.',
    'Do it when the soil is damp, and take each one off at ground level rather than tugging it out, so the roots of the one you are keeping stay where they are.',
    'It feels wasteful, and it is the difference between a row of roots and a row of leaves.',
  ].join(' '),
};

/** Hardening off, which is a run rather than a job and has to say so. */
const HARDENING_OFF: TaskTechnique = {
  question: 'What does hardening off mean?',
  hide: 'Hide what hardening off means',
  method: [
    'A plant raised under cover has soft leaves and has never felt wind.',
    'Going outside for a little longer each day thickens the leaf surface and stiffens the stem, until it can stand a full day and then a night outside.',
    'Nothing about the plant looks wrong before you start, which is why this run is easy to skip and expensive to skip.',
  ].join(' '),
};

/** Planting out, which is where a beginner damages the roots. */
const TRANSPLANTING: TaskTechnique = {
  question: 'How do I plant one out?',
  hide: 'Hide how to plant one out',
  method: [
    'Water the plant in its pot an hour beforehand, then tip the pot over and let the root ball slide out rather than pulling the plant up by its stem.',
    'Set it in the hole at the same depth it was growing, firm the soil back around it, and water it in straight away so the soil settles against the roots.',
  ].join(' '),
};

/** Telling a side shoot from a leaf, which is the whole difficulty of that job. */
const PINCHING_SIDE_SHOOTS: TaskTechnique = {
  question: 'How do I tell a side shoot from a leaf?',
  hide: 'Hide how to tell them apart',
  method: [
    'A leaf joins the main stem on its own. A side shoot comes out of the V between that leaf and the stem, and it carries small leaves of its own.',
    'Take it out while it is still soft and it snaps off cleanly with nothing but your fingertips. Left a week it is a stem, and removing it then leaves a wound.',
  ].join(' '),
};

/** Taking out a growing tip, which is the opposite instruction and reads like it. */
const PINCHING_TIPS: TaskTechnique = {
  question: 'How do I pinch out a tip?',
  hide: 'Hide how to pinch out a tip',
  method: [
    'Follow a stem up to the topmost pair of leaves you want to keep, and take off the growth above it just clear of them.',
    'Soft young growth comes away cleanly and needs no tool.',
    'The plant answers by branching from the pair of leaves below the cut, which is how one stem becomes a bushy plant.',
  ].join(' '),
};

/** Tying a stem in, which is the half of staking that goes wrong later. */
const STAKING: TaskTechnique = {
  question: 'How do I tie it in?',
  hide: 'Hide how to tie it in',
  method: [
    'Loop the tie around the support, cross it over itself, then bring it around the stem, so the stem sits in one loop and the support in the other.',
    'That figure of eight holds the stem clear of the support and leaves it room to thicken.',
    'Look at the ties every few weeks and loosen any that have gone tight.',
  ].join(' '),
};

/** Judging and taking one fruit without disturbing the rest of the plant. */
const JUDGING_RIPENESS: TaskTechnique = {
  question: 'How do I pick one?',
  hide: 'Hide how to pick one',
  method: [
    'Hold the stem steady and lift or twist the fruit away from it, so the plant itself is not pulled about.',
    'Anything that does not come away easily is not ready yet.',
    'Pick while it is still cool in the morning, and take what is ready rather than clearing the plant.',
  ].join(' '),
};

/**
 * The six questions that ask a gardener what their plant looks like.
 *
 * Every curated record gates its second stage on a `user_observation` and 125
 * of those gates exist across the catalogue, so until something asked, no
 * planting in any garden reached any stage past its first. `observe.ts` is the
 * rule that asks and these are the words it asks in.
 *
 * **The question itself is the record's own and none of it is written here.**
 * The prompt is curated, cited where a citation is possible, and held to design
 * system amendments A5 and A6 by a gate in the crop schema. It arrives as the
 * `observation` slot and it is the whole of the card body: six of the 125 fit
 * the 48 character headline cap and the median is 66, so the prompt could never
 * have been the headline, and shortening one to fit would be the product
 * rewriting a cited field.
 *
 * **The headline is per stage, and it is an instruction rather than a second
 * question.** Every other card in the catalogue heads itself with the job in the
 * imperative, and the job here is to go and look. So the six read as the product
 * already speaks, they name the plant because that is what tells one card on the
 * day from another, and the question underneath them is the one that decides.
 *
 * **No diary pair, like the one confirmation beside them.** Answering a question
 * is not something that happened in the garden. What a Yes does is move the
 * plant along its own spine, which the Garden tab draws and which releases the
 * work the next stage asks for; see `TaskTemplate.diary_headline`.
 *
 * **No technique.** The design system names six actions that carry one and
 * looking at a plant is not among them.
 */
const STAGE_OBSERVATIONS = [
  'observe.confirm.germinated',
  'observe.confirm.seedling',
  'observe.confirm.vegetative',
  'observe.confirm.flowering',
  'observe.confirm.fruiting',
  'observe.confirm.harvest',
] as const;

/**
 * One of the six stage questions, as a type.
 *
 * Declared as a list rather than as the keys of the headline map, so each of the
 * six is a work group the compiler knows the name of. See `WorkGroup`, which
 * takes these six as they stand rather than restating them.
 */
export type StageObservation = (typeof STAGE_OBSERVATIONS)[number];

/** The headline each of the six is built from. */
const STAGE_OBSERVATION_HEADLINES: Readonly<Record<StageObservation, string>> = {
  'observe.confirm.germinated': 'Look for the first {plant_name} shoots',
  'observe.confirm.seedling': 'Look at the {plant_name} seedlings',
  'observe.confirm.vegetative': 'Look at how the {plant_name} is growing',
  'observe.confirm.flowering': 'Look for flowers on the {plant_name}',
  'observe.confirm.fruiting': 'Look for fruit on the {plant_name}',
  'observe.confirm.harvest': 'Check whether the {plant_name} is ready',
};

/**
 * One of the six, built from its headline.
 *
 * Built rather than written out six times, because everything except the
 * headline is identical: the same curated question fills the body, the same
 * three lines explain what each answer settles, and the same criterion says what
 * answering buys. Six copies of that would be six places for one sentence to
 * drift, and the clone detector would be right to say so.
 *
 * @param id - The template identifier, which `observe.ts` maps a stage to.
 * @returns The template.
 */
function stageObservationTemplate(id: StageObservation): TaskTemplate {
  return {
    id,
    family: 'observe.confirm',
    // A group of its own per stage, because the six are six different
    // questions asked at six different points of one plant's life rather than
    // one question written six ways. See `WorkGroup`.
    work_group: id,
    required_slots: ['plant_name', 'container_label', 'observation'],
    measurement_slots: {},
    headline: STAGE_OBSERVATION_HEADLINES[id],
    // The curated prompt and nothing else. A sentence of the product's own
    // beside it would push the longest of the 125 past the card body's cap, and
    // the plant is already named in the headline and the place in the
    // instructions below.
    card_body: '{observation}',
    instructions: [
      'Go and look at the {plant_name} in the {container_label}, and answer what you see.',
      '{observation}',
      'If it is there, the plant moves on and the work its new stage needs starts arriving on your day.',
      'If it is not there yet, say so. Nothing is wrong and nothing is late: I will ask again in a few days rather than deciding either way on my own.',
      'Nothing else about this plant moves until one of the two is answered, which is why it is worth the walk.',
    ].join('\n'),
    success_criterion:
      'The plant stands where you say it stands rather than where an average one would, and the jobs its stage asks for arrive on the day they are due.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  };
}

/**
 * The body of the question that asks whether a crop is finished, one per shape
 * of the evidence behind it.
 *
 * `voice-is-it-finished.html` publishes the sentence with both halves drawn and
 * rules that "where only one trigger fired, only that half is drawn". Three
 * bodies rather than one with an optional clause, for the reason
 * `sow.direct.open_window_unread` is its own template: a slot a candidate cannot
 * fill is a slot `fill` throws on, and a half-sentence about a figure the
 * product does not have is worse than not saying it.
 *
 * The question comes first in all three, because the question is what the
 * gardener is being asked and the evidence is why. Both halves are read off the
 * record rather than described, so the reasoning can be checked from the card.
 *
 * The count and its noun agree through the slot pair `synthesise` already
 * publishes, so a run of exactly one reads "one time" rather than "one times",
 * even though the threshold means no card the gardener can reach carries fewer
 * than three.
 */
const FINISHED_BODIES: Readonly<Record<string, string>> = {
  'end_of_life.is_it_finished':
    'Is it finished? You have been out for it {empty_handed_count} {empty_handed_count:time|times} with nothing to pick, and its picking time ran out on {picking_ran_out_on}.',
  'end_of_life.is_it_finished.nothing_to_pick':
    'Is it finished? You have been out for it {empty_handed_count} {empty_handed_count:time|times} with nothing to pick.',
  'end_of_life.is_it_finished.picking_time_over':
    'Is it finished? Its picking time ran out on {picking_ran_out_on}.',
};

/**
 * Which slots each of the three needs, derived from the body it writes.
 *
 * Derived rather than listed, because the body is the only thing that differs
 * between them and a second list would be a second place for one of them to fall
 * out of step with its own sentence.
 */
function finishedSlots(body: string): readonly string[] {
  const named = ['plant_name'];
  if (body.includes('{empty_handed_count}')) named.push('empty_handed_count');
  if (body.includes('{picking_ran_out_on}')) named.push('picking_ran_out_on');
  return named;
}

/**
 * One of the three, built from its body.
 *
 * Built rather than written out three times for the reason the six stage
 * questions are: everything except the body is identical, and three copies of
 * one instruction would be three places for it to drift.
 *
 * **The headline is the job and the question is the body**, which is the card's
 * own rule and the shape every observation job already keeps: *Have a look at
 * the radish* is what the gardener is being asked to do, and the question is
 * longer than a headline holds.
 *
 * **No diary pair, like the questions beside it.** A plant ending is something
 * that happened in the garden and the diary files it; answering a question is
 * how the product learned, and this system already rules that a question files
 * nothing of its own. The entry itself belongs to the diary's own second voice,
 * which speaks off the garden rather than off an answer log, and
 * `voice-is-it-finished.html` proposes its sentence to the card that owns the
 * book rather than settling it here. See
 * `docs/design-requests/2026-08-24-when-a-crop-is-finished.md`.
 *
 * **No technique.** The design system names six actions that carry one and
 * looking at a plant is not among them.
 *
 * @param id - The template identifier, which `ruleAskIfFinished` chooses.
 * @returns The template.
 */
function finishedTemplate(id: string): TaskTemplate {
  const body = FINISHED_BODIES[id];
  if (body === undefined) {
    throw new Error(`No body is written for the finished question ${id}.`);
  }
  return {
    id,
    family: 'end_of_life',
    // Each of the three is one job: the run reached three and then the picking
    // period ran out, so a plant already carrying the run's own card takes the
    // combined one the next morning. See `WorkGroup`.
    work_group: 'end_of_life.is_it_finished',
    required_slots: finishedSlots(body),
    measurement_slots: {},
    headline: 'Have a look at the {plant_name}',
    card_body: body,
    instructions: [
      'Go and look at the {plant_name}, and tell me whether it is done for this year.',
      'If it is finished I will stop planning for it, and I will ask whether you want it taken out of your garden as well. Those are two different questions and you can answer them differently: a crop left standing for its seed is finished and still in the bed.',
      'If there is more to come, say so and I will leave it alone and stop asking.',
      'Until one of the two is answered I go on watering it and asking you to pick it, which is the whole reason this is worth the walk.',
    ].join('\n'),
    success_criterion:
      'The {plant_name} stops asking for water and picking once you say it is done, and goes on asking while you say there is more to come.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  };
}

/**
 * The template catalogue.
 *
 * Written in the same plain register the product speaks in. No dash longer than
 * a hyphen, no jargon, and every instruction is something a person who has
 * never gardened can carry out without looking anything up.
 */
export const TEMPLATES: readonly TaskTemplate[] = [
  {
    id: 'sow.direct.open_window',
    family: 'sow.direct',
    work_group: 'sow.direct',
    // The crop's own germination minimum and never the day's soil reading. The
    // reading is the volatile figure: the forecast serves it as null whenever
    // the vendor likes and covers a week where a plan covers a season, so a card
    // that stated it had a shape that followed the vendor. It was stated until
    // 23 August 2026, first from `soil ?? 0`, which put a nought degrees nobody
    // published in front of the clause writer, and then from a second template
    // chosen by the day, whose shape then followed the vendor. The soil gate
    // still reads the day and still refuses a morning measurably too cold;
    // `sowDirectCopy` in `generate.ts` holds the whole argument.
    //
    // The clause closes on the verdict rather than on the requirement, from 31
    // August 2026. A card raised because the ground is warm enough, or because
    // nobody could read it, said only what the crop wants, so it named a
    // condition and left it hanging on the one screen whose reader is the
    // gardener unsure whether to bother. Ten of the eleven connective clauses in
    // this catalogue answer the condition they raise; this was the eleventh, and
    // at 19 words it was also the only one over the 18-word rule. The verdict is
    // in the `I` voice because it is the agent's own decision rather than a
    // reading of the soil, which is what keeps it true on a pass the forecast
    // served no soil field for.
    required_slots: ['plant_name', 'container_label', 'sow_depth', 'spacing', 'soil_temp_min'],
    measurement_slots: {
      sow_depth: MILLIMETRES,
      spacing: CENTIMETRES,
      soil_temp_min: TEMPERATURE,
    },
    headline: 'Sow {plant_name} outdoors',
    card_body:
      'Sow thinly in the {container_label}, about {sow_depth} deep, then thin the seedlings to {spacing} apart.',
    instructions: [
      '{connective_weather_clause}',
      'Make a shallow drill about {sow_depth} deep and sow thinly along the row.',
      'Cover lightly and firm the soil down.',
      'Thin the seedlings to about {spacing} apart once they have their first proper leaves.',
    ].join('\n'),
    diary_headline: 'Sowed the {plant_name} outdoors',
    diary_note: 'Sown thinly in the {container_label}, about {sow_depth} deep.',
    success_criterion:
      'The first seedlings break the surface in a line you can follow along the row. A long bare stretch where nothing came up is usually seed that went in too deep.',
    technique: THINNING,
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause:
        'This is the stretch of the year this crop goes in outdoors. It wants the ground at {soil_temp_min}, and I am not holding the sowing back.',
    },
  },
  {
    id: 'sow.direct.open_window_unread',
    family: 'sow.direct',
    work_group: 'sow.direct',
    // The same job as `sow.direct.open_window`, for a crop whose record
    // publishes no germination minimum. Eight of the thirty-five do not, so the
    // sentence the other template falls back to has no figure to state. It
    // stated one anyway, from `minimum ?? 0`, which put a nought degrees the
    // record never published in front of the clause writer. So the difference
    // between the two templates is the one slot and the half-sentence that
    // states it, and nothing else. The verdict that closes both is the same
    // sentence word for word. Which of the two a crop takes is fixed by its
    // record and never by the day; `sowDirectCopy` in `generate.ts` says why
    // that has to hold.
    required_slots: ['plant_name', 'container_label', 'sow_depth', 'spacing'],
    measurement_slots: {
      sow_depth: MILLIMETRES,
      spacing: CENTIMETRES,
    },
    headline: 'Sow {plant_name} outdoors',
    card_body:
      'Sow thinly in the {container_label}, about {sow_depth} deep, then thin the seedlings to {spacing} apart.',
    instructions: [
      '{connective_weather_clause}',
      'Make a shallow drill about {sow_depth} deep and sow thinly along the row.',
      'Cover lightly and firm the soil down.',
      'Thin the seedlings to about {spacing} apart once they have their first proper leaves.',
    ].join('\n'),
    diary_headline: 'Sowed the {plant_name} outdoors',
    diary_note: 'Sown thinly in the {container_label}, about {sow_depth} deep.',
    success_criterion:
      'The first seedlings break the surface in a line you can follow along the row. A long bare stretch where nothing came up is usually seed that went in too deep.',
    technique: THINNING,
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause:
        'This is the stretch of the year this crop goes in outdoors. I am not holding the sowing back.',
    },
  },
  {
    id: 'sow.indoor.open_window',
    family: 'sow.indoor',
    work_group: 'sow.indoor',
    required_slots: ['plant_name', 'sow_depth', 'weeks_to_planting_out'],
    measurement_slots: { sow_depth: MILLIMETRES },
    headline: 'Sow {plant_name} indoors',
    card_body:
      'Sow about {sow_depth} deep in damp compost, somewhere warm and bright. These go outside in about {weeks_to_planting_out} {weeks_to_planting_out:week|weeks}.',
    instructions: [
      '{connective_weather_clause}',
      'Fill a small pot or tray with damp compost and sow about {sow_depth} deep.',
      'Keep it somewhere warm and bright, and keep the compost just damp.',
      'These plants go outside in about {weeks_to_planting_out} {weeks_to_planting_out:week|weeks}, once the frosts have finished.',
    ].join('\n'),
    diary_headline: 'Sowed the {plant_name} indoors',
    diary_note:
      'About {sow_depth} deep in damp compost, somewhere warm and bright. Outside in about {weeks_to_planting_out} {weeks_to_planting_out:week|weeks}.',
    success_criterion:
      'Green shows at the surface of the compost, evenly across the tray rather than in one corner. Compost that dried out at the top is the usual reason nothing comes up.',
    // The one template that carries a connective clause and lets no model near
    // it. The act is a tray under a cover, so `jobWeather` answers that neither
    // the day's weather nor the night's minimum is the weather this job happens
    // in, and no statement in `weather-clauses.ts` can ever be true of it. The
    // declaration bought a billed call whose only possible answer was the
    // sentence below, on every indoor sowing of every daily pass. The sentence
    // itself is unchanged, because it is what a gardener has always read here.
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: 'It is too cold outside for this one yet, so it starts indoors.',
    },
  },
  {
    id: 'sow.succession.next_batch',
    family: 'sow.succession',
    work_group: 'sow.succession',
    required_slots: ['plant_name', 'container_label', 'sow_depth', 'days_since_last_sowing'],
    // A count of days is the same figure in every unit system, so it is written
    // out as it stands and only the depth goes through the conversion layer.
    measurement_slots: { sow_depth: MILLIMETRES },
    headline: 'Sow another batch of {plant_name}',
    card_body:
      'One short row in the {container_label}, about {sow_depth} deep. The last one went in {days_since_last_sowing} {days_since_last_sowing:day|days} ago.',
    instructions: [
      'Sow one short row rather than a whole bed, so the crop arrives a few at a time instead of all at once.',
      'Make a shallow drill about {sow_depth} deep and sow thinly along it, then cover lightly and firm the soil down.',
      'Leave what is already growing where it is. This sowing follows on behind it.',
    ].join('\n'),
    diary_headline: 'Sowed another batch of {plant_name}',
    diary_note:
      'One short row in the {container_label}, about {sow_depth} deep. The batch before it went in {days_since_last_sowing} {days_since_last_sowing:day|days} earlier.',
    // No connective clause, because nothing about this task turns on the
    // weather. It is offered because a date arrived, and the date came from
    // when the gardener last sowed rather than from a forecast.
    success_criterion:
      'A young row comes up behind the one already growing, so the bed is carrying two batches at different sizes rather than one that all arrives at once.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  // The four hardening-off templates, which are one run and not one task.
  //
  // A single card saying "harden off your plants" tells a beginner nothing they
  // can act on, and it is markable as done on the first day, after which the
  // product believes a soft plant is ready. So the run is a card a day, and the
  // day the gardener is on decides which of these four they read.
  //
  // The split is the sources' own. Day one is its own sentence because it is the
  // only day that has to explain what this is for and why a healthy-looking
  // plant needs it. The sheltered days and the open-sun days are two different
  // instructions, because the shaded, wind-sheltered spot the short sessions
  // happen in is not where a plant spends a full day. The nights out are the
  // last two days and are not measured in hours at all.
  //
  // A count of days, a count of hours and a date are the same figure in every
  // unit system, so none of them is a measurement and none goes through the
  // conversion layer.
  //
  // All four declare a connective weather clause and none of the four can be
  // offered a sentence for it today, for two different reasons. No statement in
  // `weather-clauses.ts` names the three daytime steps in `argues_for`, because
  // the only weather statements written so far are about the night or about
  // rain on the ground, and these three end with the plants coming back
  // indoors. `harden_off.overnight` is named by the frost statement and is
  // refused by its own stated stretch instead: a day of the run is exactly
  // twenty-four hours and opens on the day the card is released, so the run of
  // days it names is that one day, and that sentence is written as a stretch
  // between now and the last day to do the job.
  //
  // The declaration is kept on all four as a hook, and that is deliberately not
  // what was done to `sow.indoor.open_window`. There no statement could ever be
  // true of a tray under a roof, so the slot was false as a declaration. Here a
  // statement naming a daytime hardening step could be written, and a wording
  // the overnight step's own one-day stretch could keep could be written too;
  // until one of them is, the offer is the fallback alone, `clauseFor` asks
  // nothing, and no model call and no `agent_runs` row are spent on it.
  {
    id: 'harden_off.first_day',
    family: 'harden_off',
    work_group: 'harden_off.run',
    required_slots: ['plant_name', 'hardening_days', 'planting_out_date'],
    measurement_slots: {},
    headline: 'Start hardening off the {plant_name}',
    card_body:
      'One hour outside today, in the shade and out of the wind, then back in. A little longer each day for {hardening_days} {hardening_days:day|days}.',
    instructions: [
      '{connective_weather_clause}',
      'Put the plants outside for one hour today, somewhere shaded and out of the wind, then bring them back in.',
      'Tomorrow they go out for a little longer, and a little longer again the day after, for {hardening_days} {hardening_days:day|days} in all.',
      'Nothing about them will look wrong before you start. That is the point of this: the damage only shows once they are already outside.',
      'They go into the ground on about {planting_out_date}.',
    ].join('\n'),
    diary_headline: 'Started hardening off the {plant_name}',
    diary_note:
      'One hour outside, shaded and out of the wind. {hardening_days} {hardening_days:day|days} of this before the ground is safe for them.',
    success_criterion:
      'The plants come back in looking exactly as they went out. Anything wilted or bleached means the spot was brighter or windier than a first day can take.',
    technique: HARDENING_OFF,
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause:
        'A plant moved straight from a windowsill to open ground gets a check it may not recover from.',
    },
  },
  {
    id: 'harden_off.sheltered',
    family: 'harden_off',
    work_group: 'harden_off.run',
    required_slots: ['plant_name', 'hardening_day', 'outdoor_hours', 'planting_out_date'],
    measurement_slots: {},
    headline: 'Harden off the {plant_name}, day {hardening_day}',
    card_body:
      '{outdoor_hours} {outdoor_hours:hour|hours} outside today, still shaded and out of the wind, then back in. Planting out on about {planting_out_date}.',
    instructions: [
      '{connective_weather_clause}',
      'Put the plants outside for {outdoor_hours} {outdoor_hours:hour|hours} today, in the same shaded, sheltered spot, then bring them back in.',
      'Full sun comes later in the run. Right now the leaves would burn in it.',
      'If you cannot get to it today, do this day tomorrow instead. The run picks up where you left it rather than skipping ahead.',
    ].join('\n'),
    diary_headline: 'Hardened off the {plant_name}, day {hardening_day}',
    diary_note:
      '{outdoor_hours} {outdoor_hours:hour|hours} outside, still shaded and out of the wind. Planting out on about {planting_out_date}.',
    success_criterion:
      'The leaves stay firm and green through the whole session. A plant that flags in the shade is short of water rather than short of shelter.',
    technique: HARDENING_OFF,
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause:
        'Day {hardening_day} of the run, and a little longer than yesterday.',
    },
  },
  {
    id: 'harden_off.open_sun',
    family: 'harden_off',
    work_group: 'harden_off.run',
    required_slots: ['plant_name', 'hardening_day', 'outdoor_hours', 'planting_out_date'],
    measurement_slots: {},
    headline: 'Harden off the {plant_name}, day {hardening_day}',
    card_body:
      '{outdoor_hours} {outdoor_hours:hour|hours} out in the open sun today, then back in for the night. Planting out on about {planting_out_date}.',
    instructions: [
      '{connective_weather_clause}',
      'Put the plants out in the open today, in full sun, for {outdoor_hours} {outdoor_hours:hour|hours}.',
      'Bring them back in for the night. The nights out come at the end of the run.',
      'Keep the compost just damp. They will dry out faster in the open than they did indoors.',
    ].join('\n'),
    diary_headline: 'Hardened off the {plant_name}, day {hardening_day}',
    diary_note:
      '{outdoor_hours} {outdoor_hours:hour|hours} out in the open sun, then back in for the night. Planting out on about {planting_out_date}.',
    success_criterion:
      'The leaves take a full day of sun without bleaching or scorching. Pale patches mean the run reached the open too quickly, so give them another shaded day before trying again.',
    technique: HARDENING_OFF,
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: 'They have had enough gradual sun to stand a full day of it now.',
    },
  },
  {
    id: 'harden_off.overnight',
    family: 'harden_off',
    work_group: 'harden_off.run',
    required_slots: ['plant_name', 'hardening_day', 'planting_out_date'],
    measurement_slots: {},
    headline: 'Leave the {plant_name} out overnight',
    card_body:
      'Leave them outside tonight rather than bringing them in. They go in the ground on about {planting_out_date}.',
    instructions: [
      '{connective_weather_clause}',
      'Leave the plants outside tonight rather than bringing them in.',
      'This is the last thing the run asks for. A plant that has stood out overnight is ready for the ground.',
      'They go in on about {planting_out_date}.',
    ].join('\n'),
    diary_headline: 'Left the {plant_name} out overnight',
    diary_note:
      'Day {hardening_day}, and the last of the run. They go in the ground on about {planting_out_date}.',
    success_criterion:
      'The plants stand out all night and look the same in the morning as they did at dusk. That is a plant ready for the ground.',
    technique: HARDENING_OFF,
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: 'Day {hardening_day}, and no frost is forecast tonight.',
    },
  },
  {
    id: 'transplant.plant_out',
    family: 'transplant',
    work_group: 'transplant.plant_out',
    required_slots: ['plant_name', 'container_label', 'spacing'],
    measurement_slots: { spacing: CENTIMETRES },
    headline: 'Plant out the {plant_name}',
    card_body:
      'Into the {container_label}, {spacing} apart and at the same depth they were growing, then water them in well.',
    instructions: [
      '{connective_weather_clause}',
      'Dig a hole a little wider than the pot and set the plant in at the same depth it was growing.',
      'Space the plants about {spacing} apart.',
      'Firm the soil around each one and water it in well.',
    ].join('\n'),
    diary_headline: 'Planted out the {plant_name}',
    diary_note:
      'Into the {container_label}, about {spacing} apart and at the same depth they were growing.',
    success_criterion:
      'The plants stand up again within a day or two and start putting out new leaves. A little wilting on the first afternoon is normal and passes once the roots take hold.',
    technique: TRANSPLANTING,
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: 'The frosts have finished, so these can go outside now.',
    },
  },
  {
    id: 'water.outdoor.dry_spell',
    family: 'water.outdoor',
    work_group: 'water.outdoor',
    required_slots: [
      'plant_name',
      'container_label',
      'water_depth',
      'water_per_area',
      'rain_depth',
    ],
    // A depth of water over an area is a volume, exactly. `water_per_area` is
    // the same figure as `water_depth`, which is why the generator supplies the
    // one number twice: the second sentence is that conversion and never a
    // second measurement. The conversion layer derives the volume from the
    // rounded depth, so the two sentences can never disagree.
    measurement_slots: {
      water_depth: MILLIMETRES,
      water_per_area: WATER_OVER_AREA,
      rain_depth: MILLIMETRES,
    },
    headline: 'Water the {plant_name}',
    card_body:
      'About {water_depth} of water over the {container_label}. Water the soil at the base of the plants and not the leaves.',
    instructions: [
      '{connective_weather_clause}',
      'Give the bed about {water_depth} of water.',
      'That is {water_per_area} of bed.',
      'Water the soil at the base of the plants and not the leaves.',
    ].join('\n'),
    diary_headline: 'Watered the {plant_name}',
    diary_note:
      'About {water_depth} over the {container_label}, at the base of the plants rather than over the leaves.',
    success_criterion:
      'The soil is damp well below the surface rather than only on top, and the plants that flagged in the afternoon are standing up again by evening.',
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause:
        'Only {rain_depth} of rain is forecast over the next few days, which is not enough for this crop.',
    },
  },
  {
    id: 'water.outdoor.keep_it_even',
    family: 'water.outdoor',
    work_group: 'water.outdoor',
    // The same job as `water.outdoor.dry_spell`, on a crop whose record names a
    // fault that uneven watering causes. It is a second template rather than a
    // second sentence on the first, because the fault names come from the crop
    // record and a crop that names none must not be handed a sentence with an
    // empty slot in it.
    required_slots: [
      'plant_name',
      'container_label',
      'water_depth',
      'water_per_area',
      'rain_depth',
      'fault_names',
    ],
    measurement_slots: {
      water_depth: MILLIMETRES,
      water_per_area: WATER_OVER_AREA,
      rain_depth: MILLIMETRES,
    },
    headline: 'Water the {plant_name}',
    card_body:
      'About {water_depth} of water over the {container_label}. Keeping it even is what stops {fault_names}.',
    instructions: [
      '{connective_weather_clause}',
      'Give the bed about {water_depth} of water.',
      'That is {water_per_area} of bed.',
      'Water the soil at the base of the plants and not the leaves.',
      'Keep it even from here on. Letting the soil dry out and then soaking it is what causes {fault_names} on this crop, and that damage looks like a disease when it is not one.',
    ].join('\n'),
    diary_headline: 'Watered the {plant_name}',
    diary_note:
      'About {water_depth} over the {container_label}. Keeping it even is what holds off {fault_names}.',
    success_criterion:
      'The soil stays evenly damp between waterings rather than swinging from dry to soaked. That is what holds off {fault_names}, and the fruit that follows shows it first.',
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause:
        'Only {rain_depth} of rain is forecast over the next few days, which is not enough for this crop.',
    },
  },
  {
    id: 'thin.seedlings',
    family: 'thin',
    work_group: 'thin.seedlings',
    required_slots: ['plant_name', 'spacing'],
    measurement_slots: { spacing: CENTIMETRES },
    headline: 'Thin the {plant_name} seedlings',
    card_body:
      'Pull out the smaller seedlings so the ones left standing are about {spacing} apart.',
    instructions: [
      'Pull out the smaller seedlings so the ones left standing are about {spacing} apart.',
      'It feels wasteful and it is the difference between a row of roots and a row of leaves.',
    ].join('\n'),
    diary_headline: 'Thinned the {plant_name} seedlings',
    diary_note: 'The ones left standing are about {spacing} apart.',
    success_criterion:
      'The seedlings left standing have light and room on every side, and they thicken up over the next week or two instead of stretching upwards.',
    technique: THINNING,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'pot_on.into_a_bigger_pot',
    family: 'pot_on',
    work_group: 'pot_on',
    // The one step of a plant's route the product could not carry. `pot_on` has
    // been a declared family since the catalogue was written, it is `true` in
    // `MOVES_THE_PLANT_BY_FAMILY`, `apps/app/src/day/copy.ts` has had a window
    // label and both completion verbs for it, and there was no template
    // anywhere, so `generateCandidates` could not produce a single card. A
    // gardener raising a cherry tomato under cover was told to sow it, asked
    // what it looked like, told to harden it off and told to plant it out, and
    // was never once told to move it out of the seed tray it had outgrown.
    //
    // Thirteen curated records ask for it, on a stage's own `actions`, which is
    // the same curated signal `thin` and `support` are dated from. So nothing
    // here is dated from an invented lead time: the stage says when, and the
    // stage's own duration is how long the window may run.
    required_slots: ['plant_name', 'container_label'],
    measurement_slots: {},
    // No size, deliberately, and this is the figure the family is missing. The
    // only container figure a record publishes is
    // `suitability.container_volume_min_l`, which is the smallest container the
    // crop is grown to harvest in rather than the pot a seedling steps through
    // on the way there, and no consulted extension source publishes the
    // intermediate one. So the card says which plant and where it stands now,
    // the gardener chooses the container from their own space through the move
    // control every `MOVES_THE_PLANT_BY_FAMILY` job draws, and the instruction
    // states the test a gardener can actually apply, which is the root ball.
    headline: 'Pot on the {plant_name}',
    card_body:
      'Move each one from the {container_label} into a bigger pot, at the same depth it was growing, and water it in.',
    instructions: [
      'The roots have filled what they are in. Left there they circle the pot and the plant stops putting on growth.',
      'Water them an hour beforehand, then tip each one out rather than pulling it up by the stem, so the root ball comes away whole.',
      'Set it in the new pot at the same depth it was growing and fill around it, then water it in so the compost settles against the roots.',
      'These stay under cover after this. Hardening off and planting out come later, and both are jobs of their own.',
    ].join('\n'),
    diary_headline: 'Potted on the {plant_name}',
    diary_note:
      'Out of the {container_label} and into a bigger pot, at the same depth they were growing.',
    success_criterion:
      'The plants carry on growing without a check, and new leaves come faster than they did in the old pot. Roots showing at the drainage holes again means it is time for the next size up.',
    // No technique. `timeline-task-detail.html` names the six actions that carry
    // one and potting on is not among them, so this states no closed disclosure
    // rather than the product inventing a seventh; see the note over the six.
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'support.stake',
    family: 'support',
    work_group: 'support.stake',
    required_slots: ['plant_name', 'support_kind'],
    measurement_slots: {},
    headline: 'Put a {support_kind} in for the {plant_name}',
    // No figure here either, for the reason the instructions below set out.
    card_body:
      'Push the {support_kind} in until it stands firm, a little clear of the stem, then tie the main stem to it loosely.',
    instructions: [
      // No figure here, deliberately. The depth this line used to state was
      // invented: no crop record carries a stake depth, and no consulted source
      // publishes one, so it was a synthesised number the product had no right
      // to state. The offset from the stem was a body-part comparison, which
      // amendment A5 bans outright. Both come back as measurements the day a
      // curated support field group exists with citations behind it, and not
      // before.
      'Push the {support_kind} into the ground until it stands firm when you pull on the top.',
      'Set it a little clear of the stem, so you do not drive it through the roots.',
      'Tie the main stem to it loosely, in a figure of eight, so the tie does not cut in as the stem thickens.',
    ].join('\n'),
    diary_headline: 'Put a {support_kind} in for the {plant_name}',
    diary_note:
      'In far enough to stand firm, set clear of the stem, with the main stem tied loosely to it.',
    success_criterion:
      'The {support_kind} stays put when you pull on the top of it, and the plant stands upright in wind rather than hanging off the tie.',
    technique: STAKING,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  // The two pinching templates.
  //
  // They are opposite instructions and that is why there are two. One removes a
  // shoot the gardener has to learn to recognise and leaves the growing tip
  // alone; the other removes the growing tip itself. Which one a crop gets is
  // `training.pinch_style` on its record, so a crop that is never pinched gets
  // neither and no rule has to know the difference between a tomato and a herb.
  {
    id: 'prune.pinch.side_shoots',
    family: 'prune.pinch',
    work_group: 'prune.pinch.side_shoots',
    required_slots: ['plant_name', 'container_label'],
    measurement_slots: {},
    headline: 'Pinch out the {plant_name} side shoots',
    card_body:
      'In the {container_label}. Take out the shoot in the V where each leaf meets the main stem, while it is small.',
    instructions: [
      'A new shoot forms in the V where each leaf meets the main stem. It is not a leaf, and left alone it becomes a main stem of its own.',
      // No body part named here, deliberately. Amendment A5 bans one outright
      // and the folk-measure gate cannot tell a comparison from a description,
      // which is the right way round for a gate to fail.
      'Take each one out while it is still small and soft. At that size it snaps off cleanly and needs no tool.',
      'Go over the plant every week. The shoots come back, and a plant that keeps all of them grows past anything you can hold it up on.',
    ].join('\n'),
    diary_headline: 'Pinched out the {plant_name} side shoots',
    diary_note: 'In the {container_label}. They come back, so this is a weekly job from here on.',
    success_criterion:
      'The plant keeps one main stem, and the V where each leaf meets it stays empty. New shoots there next week is this job working, not failing.',
    technique: PINCHING_SIDE_SHOOTS,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'prune.pinch.growing_tip',
    family: 'prune.pinch',
    work_group: 'prune.pinch.growing_tip',
    required_slots: ['plant_name', 'container_label'],
    measurement_slots: {},
    headline: 'Pinch out the {plant_name} tips',
    card_body:
      'In the {container_label}. Cut the top off each stem just above a pair of leaves, and leave a few leaves standing.',
    instructions: [
      'Cut the top off each stem just above a pair of leaves, leaving two to four leaves on the stem below the cut.',
      'Do it as the stems lengthen, and before any flowers open.',
      'The plant answers by branching from the leaves below the cut, which is how one stem becomes a bushy plant.',
    ].join('\n'),
    diary_headline: 'Pinched out the {plant_name} tips',
    diary_note:
      'In the {container_label}. The plant answers by branching from the leaves below the cut.',
    success_criterion:
      'New shoots come away from the pair of leaves below the cut within a week or two, so one stem becomes several.',
    technique: PINCHING_TIPS,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'pollinate.by_insects',
    family: 'pollinate',
    work_group: 'pollinate.by_insects',
    required_slots: ['plant_name'],
    measurement_slots: {},
    // The one task in the catalogue that asks for nothing. It exists because a
    // beginner watching a cucurbit's opening flush of male flowers open and
    // fall concludes the plant has failed, and because a small fruit that
    // swells and then shrivels is pollination rather than disease. Only a crop
    // whose record lists male and female flowers ever reaches it.
    headline: 'Watch for the female {plant_name} flowers',
    card_body:
      'The first flowers are male and drop. The female ones open later with a small {plant_name} already formed behind the petals.',
    instructions: [
      'This crop opens two kinds of flower. The first ones are male: they carry the pollen, they never set fruit, and they open and fall.',
      'The female flowers open later, and each one has a small {plant_name} already formed behind the petals.',
      'An insect has to carry pollen from a male flower to a female one before that small fruit will grow. Bees do most of it, so leave the open flowers to them.',
      'A small fruit that starts to swell and then shrivels was never pollinated. Cold, wet or cloudy weather keeps the insects at home and is the usual reason.',
    ].join('\n'),
    diary_headline: 'Watched for the female {plant_name} flowers',
    diary_note:
      'The first flush is male and drops. A female flower has a small {plant_name} already formed behind the petals.',
    success_criterion:
      'A small {plant_name} behind a spent flower keeps swelling instead of yellowing and dropping off. That one was pollinated.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'frost.protect.cover',
    family: 'frost.protect',
    work_group: 'frost.protect.cover',
    required_slots: [
      'plant_name',
      'container_label',
      'frost_probability_percent',
      'temperature_min',
    ],
    // A probability is not a measurement: percent is the same figure in every
    // unit system, so it is written out as it stands.
    measurement_slots: { temperature_min: TEMPERATURE },
    // The headline and the card body name no night and no time of day,
    // deliberately, and the two absences are separate rules.
    // `coverFirstFrostyNight` offers the card up to three nights before the
    // frost, so "tonight" was false on the Tuesday of a Thursday frost.
    // "Before dusk" came off the body alone: the instructions and the diary
    // note below still say it and the success criterion still says "at dusk",
    // all of them deliberately, so this is a rule about the body rather than
    // licence to strip a time of day out of the rest. Naming the night instead
    // was tried and reversed on 23 August 2026, because a slot is filled at
    // generation and frozen into `tasks.headline` at promotion, so a card
    // already stored on a device carries whatever the phrase said on the day
    // it was written. The design system settles it: released task content
    // never changes, stated in `component-states.html` and again in
    // `timeline-task-card.html`, and that card's own urgency-5 frost specimen
    // names no night in either its headline or its body. When the job has to
    // be done is carried by the window bar and the status kicker, which are
    // read from the window rather than written into the sentence.
    headline: 'Cover the {plant_name}',
    card_body:
      'Frost is likely, at about {frost_probability_percent} percent, with a low around {temperature_min}. Cover the {container_label}.',
    instructions: [
      'Frost is likely, at about {frost_probability_percent} percent, with a low around {temperature_min}.',
      'Cover the plants with fleece, an old sheet or an upturned pot before dusk.',
      'Take the cover off in the morning once the air has warmed up.',
    ].join('\n'),
    diary_headline: 'Covered the {plant_name} against frost',
    diary_note:
      'The {container_label} covered before dusk, with a low around {temperature_min} forecast.',
    success_criterion:
      'The plants look the same in the morning as they did at dusk. Blackened or glassy leaves mean the cover came off too early, or that it never reached the ground.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'heat.protect.bolt',
    family: 'heat.protect',
    work_group: 'heat.protect',
    required_slots: [
      'plant_name',
      'container_label',
      'run_days',
      'peak_temperature',
      'onset_temperature',
      'relief_steps',
    ],
    // A count of days is the same figure in every unit system. Both
    // temperatures go through the conversion layer, and the onset is the
    // record's own curated figure rather than a rounded version of it.
    //
    // The three heat templates write the run's length with the agreement form
    // rather than a bare "days", even though a run shorter than `HEAT_RUN_DAYS`
    // is not a run and that constant is two today. Carrying the singular costs
    // nothing and stops the sentence depending on where a constant happens to
    // sit; every count in this catalogue is written the same way.
    measurement_slots: { peak_temperature: TEMPERATURE, onset_temperature: TEMPERATURE },
    headline: 'Protect the {plant_name} from the heat',
    card_body:
      '{run_days} {run_days:day|days} reaching {peak_temperature} are coming. That is what sends the {plant_name} in the {container_label} to seed.',
    instructions: [
      'The forecast has {run_days} {run_days:day|days} in a row at or above {onset_temperature}, reaching {peak_temperature}.',
      'That is what makes this crop run to seed. It puts up a flower stalk, the plant stays green and standing, and what you were growing it for turns bitter and woody. It does not recover afterwards.',
      '{relief_steps}',
    ].join('\n'),
    diary_headline: 'Protected the {plant_name} from the heat',
    diary_note:
      '{run_days} {run_days:day|days} reaching {peak_temperature} over the {container_label}, which is what sends this crop to seed.',
    success_criterion:
      'No flower stalk comes up through the middle of the plant, and what you are growing it for stays crisp rather than turning bitter and woody.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'heat.protect.flower_drop',
    family: 'heat.protect',
    work_group: 'heat.protect',
    required_slots: [
      'plant_name',
      'container_label',
      'run_days',
      'peak_temperature',
      'onset_temperature',
      'relief_steps',
    ],
    measurement_slots: { peak_temperature: TEMPERATURE, onset_temperature: TEMPERATURE },
    headline: 'Protect the {plant_name} from the heat',
    card_body:
      '{run_days} {run_days:day|days} reaching {peak_temperature} are coming. The {plant_name} in the {container_label} will drop its open flowers.',
    instructions: [
      'The forecast has {run_days} {run_days:day|days} in a row at or above {onset_temperature}, reaching {peak_temperature}.',
      'Flowers that are open in that heat do not pollinate. They yellow at the stem and fall, and the fruit they would have set never forms. The plant itself is fine and starts setting again once it cools.',
      '{relief_steps}',
    ].join('\n'),
    diary_headline: 'Protected the {plant_name} from the heat',
    diary_note:
      '{run_days} {run_days:day|days} reaching {peak_temperature} over the {container_label}, which is what makes it drop its open flowers.',
    success_criterion:
      'Open flowers stay on the plant instead of yellowing at the stem and falling, and small fruit forms behind them once the run breaks.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'heat.protect.poor_fruit_set',
    family: 'heat.protect',
    work_group: 'heat.protect',
    required_slots: [
      'plant_name',
      'container_label',
      'run_days',
      'peak_temperature',
      'onset_temperature',
      'relief_steps',
    ],
    measurement_slots: { peak_temperature: TEMPERATURE, onset_temperature: TEMPERATURE },
    headline: 'Protect the {plant_name} from the heat',
    card_body:
      '{run_days} {run_days:day|days} reaching {peak_temperature} are coming. The {plant_name} in the {container_label} will open flowers that cannot fruit.',
    instructions: [
      'The forecast has {run_days} {run_days:day|days} in a row at or above {onset_temperature}, reaching {peak_temperature}.',
      'This crop carries its two kinds of flower separately, and heat pushes it towards the kind that never becomes fruit. You will see plenty of flowers and very little behind them. Bees also stop working in that heat, so the few that could set often do not.',
      '{relief_steps}',
    ].join('\n'),
    diary_headline: 'Protected the {plant_name} from the heat',
    diary_note:
      '{run_days} {run_days:day|days} reaching {peak_temperature} over the {container_label}, which pushes it towards flowers that cannot fruit.',
    success_criterion:
      'Fruit starts to swell behind the flowers, rather than the plant carrying plenty of flowers and almost nothing behind them.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'greenhouse.condition.hold_band',
    family: 'greenhouse.condition',
    work_group: 'greenhouse.condition.hold_band',
    required_slots: [
      'plant_name',
      'day_temp_min',
      'day_temp_max',
      'night_temp_min',
      'night_temp_max',
      'damage_temp_min',
    ],
    measurement_slots: {
      day_temp_min: TEMPERATURE,
      day_temp_max: TEMPERATURE,
      night_temp_min: TEMPERATURE,
      night_temp_max: TEMPERATURE,
      damage_temp_min: TEMPERATURE,
    },
    headline: 'Hold the greenhouse for the {plant_name}',
    card_body:
      '{day_temp_min} to {day_temp_max} by day and {night_temp_min} to {night_temp_max} at night. Below {damage_temp_min} it stops setting fruit.',
    instructions: [
      'This crop wants {day_temp_min} to {day_temp_max} by day and {night_temp_min} to {night_temp_max} at night.',
      'Below {damage_temp_min} it stops setting fruit, so that is the number to watch.',
      'Open a vent if it climbs above {day_temp_max}, and close up before dusk.',
    ].join('\n'),
    diary_headline: 'Held the greenhouse for the {plant_name}',
    diary_note:
      '{day_temp_min} to {day_temp_max} by day and {night_temp_min} to {night_temp_max} at night.',
    success_criterion:
      'The thermometer sits inside the band by day and by night, and the plant carries on setting fruit rather than flowering and dropping it.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'greenhouse.condition.hold_band_unread',
    family: 'greenhouse.condition',
    work_group: 'greenhouse.condition.hold_band',
    // The same job as `greenhouse.condition.hold_band`, in a house with nothing
    // to read. Plan section 6.5: with no instrument the engine "runs
    // conservatively and says so", so the difference between the two templates
    // is one sentence saying what the app is working from and that it is
    // staying on the cautious side. It is not the equipment recommendation,
    // which is a once-per-space sentence and needs a history the generator does
    // not get; a sentence about equipment on every condition task would be the
    // nag section 6.5 forbids.
    required_slots: [
      'plant_name',
      'day_temp_min',
      'day_temp_max',
      'night_temp_min',
      'night_temp_max',
      'damage_temp_min',
    ],
    measurement_slots: {
      day_temp_min: TEMPERATURE,
      day_temp_max: TEMPERATURE,
      night_temp_min: TEMPERATURE,
      night_temp_max: TEMPERATURE,
      damage_temp_min: TEMPERATURE,
    },
    headline: 'Hold the greenhouse for the {plant_name}',
    card_body:
      '{day_temp_min} to {day_temp_max} by day and {night_temp_min} to {night_temp_max} at night. Below {damage_temp_min} it stops setting fruit.',
    instructions: [
      'This crop wants {day_temp_min} to {day_temp_max} by day and {night_temp_min} to {night_temp_max} at night.',
      'Below {damage_temp_min} it stops setting fruit, so that is the number to watch.',
      'Open a vent if it climbs above {day_temp_max}, and close up before dusk.',
      'We cannot see inside your greenhouse, so everything we say about it is worked from the outdoor forecast and kept on the cautious side.',
    ].join('\n'),
    diary_headline: 'Held the greenhouse for the {plant_name}',
    diary_note:
      '{day_temp_min} to {day_temp_max} by day and {night_temp_min} to {night_temp_max} at night.',
    success_criterion:
      'The plant carries on setting fruit rather than flowering and dropping it, and the leaves stay flat rather than curling in the afternoon.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'greenhouse.vent.excursion_likely',
    family: 'greenhouse.vent',
    work_group: 'greenhouse.vent',
    // Read what this says and what it does not. It states the outdoor maximum
    // and attributes it as outdoor in the fixed text. It states the crop's own
    // curated threshold. It says a closed house "can get a great deal hotter
    // than that", which is a bound and not a number. It never states an
    // interior temperature, because nobody knows one. Plan section 6.5, and
    // `greenhouse-phrasing.test.ts` holds every clause of it.
    required_slots: ['plant_name', 'outdoor_max', 'crop_ceiling'],
    measurement_slots: { outdoor_max: TEMPERATURE, crop_ceiling: TEMPERATURE },
    headline: 'Open the greenhouse this morning',
    card_body:
      'It should reach {outdoor_max} outside today with a lot of sun. The {plant_name} starts to suffer above {crop_ceiling}.',
    instructions: [
      'It should reach {outdoor_max} outside today, with the sun out for most of the daylight.',
      'A closed greenhouse can get a great deal hotter than that, and the {plant_name} starts to suffer above {crop_ceiling}.',
      'Open the vents in the morning, before the sun is on the glass, and close them again before evening.',
    ].join('\n'),
    diary_headline: 'Opened the greenhouse vents',
    diary_note:
      'A bright day reaching {outdoor_max} outside, with the {plant_name} suffering above {crop_ceiling}.',
    success_criterion:
      'The air inside moves rather than sitting still, and the leaves are flat in the afternoon rather than curled or drooping.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'greenhouse.read.min_max',
    family: 'greenhouse.read',
    work_group: 'greenhouse.read',
    // The family that exists because one number cannot be derived. The last
    // sentence is the tone rule for the whole feature: say why you are asking.
    // It asks for a reading and never for a judgement, which is the test plan
    // section 6.5 sets for staying inside the prime directive.
    required_slots: ['plant_name'],
    measurement_slots: {},
    headline: 'Read the greenhouse thermometer',
    card_body:
      'Tell us the highest and lowest it has reached since you last reset it, then reset it again.',
    instructions: [
      'Have a look at the thermometer in the greenhouse and tell us the highest and lowest it has reached since you last reset it.',
      'Then reset it, so the next reading covers a fresh stretch.',
      'That is the only way we can tell whether the {plant_name} is in the right range, because we cannot see inside from the outdoor forecast.',
    ].join('\n'),
    diary_headline: 'Read the greenhouse thermometer',
    diary_note: 'The high and the low since the last reset, and the thermometer reset again.',
    success_criterion:
      'The thermometer is back at a single reading rather than holding two, which is what tells you the reset took.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'water.greenhouse.under_cover',
    family: 'water.greenhouse',
    work_group: 'water.greenhouse',
    // Watering under cover, which is its own family because neither of the
    // other two describes it: rain never reaches these plants, so nothing in
    // the forecast can satisfy the job, and the interior is not a room, so the
    // cadence is not the flat indoor one. It states the outdoor figure that
    // drives the demand and attributes it as outdoor, and it states no interior
    // number at all.
    required_slots: ['plant_name', 'container_label', 'water_depth', 'water_per_area'],
    measurement_slots: { water_depth: MILLIMETRES, water_per_area: WATER_OVER_AREA },
    headline: 'Water the {plant_name} under glass',
    card_body:
      'About {water_depth} over the {container_label}. No rain reaches these plants, so this one is entirely on you.',
    instructions: [
      'Give the {container_label} about {water_depth}.',
      'That is {water_per_area} of bench.',
      'Nothing that falls outside reaches these plants, so a wet week outdoors does not water them.',
      'Water the compost at the base of the plants rather than over the leaves, and do it in the morning so the leaves are dry by night.',
    ].join('\n'),
    diary_headline: 'Watered the {plant_name} under glass',
    diary_note:
      'About {water_depth} over the {container_label}, at the base rather than the leaves.',
    success_criterion:
      'The compost is damp right through rather than only on top, and the pots feel heavy when you lift a corner.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'frost.protect.cover_greenhouse',
    family: 'frost.protect',
    work_group: 'frost.protect.cover',
    // Plan section 6.6: a greenhouse never suppresses a frost warning, and an
    // unheated one gets no offset whatsoever. So this is the outdoor frost task
    // with the instruction changed for a gardener who is standing inside a
    // structure, and nothing about the trigger is softened. It says outright
    // that the glass will not save the plants, because a beginner who has just
    // bought a greenhouse will assume it does.
    required_slots: [
      'plant_name',
      'container_label',
      'frost_probability_percent',
      'temperature_min',
    ],
    measurement_slots: { temperature_min: TEMPERATURE },
    // The headline says where rather than when, because the greenhouse is what
    // this template exists to correct the gardener about. It names no night for
    // the reason the outdoor template names none, which is written out there in
    // full: the card is offered up to three nights ahead, its words are frozen
    // at promotion, and released task content never changes.
    headline: 'Cover the {plant_name} in the greenhouse',
    card_body:
      'Frost is likely, at about {frost_probability_percent} percent, with a low around {temperature_min}. Unheated glass will not hold that off.',
    instructions: [
      'Frost is likely, at about {frost_probability_percent} percent, with a low around {temperature_min}.',
      'An unheated greenhouse loses its heat to a clear sky all night, so by dawn the air inside sits close to the air outside. The glass counts for very little on the night it matters.',
      'Cover the plants in the {container_label} with fleece before dusk, or move them indoors for the night.',
      'Uncover them in the morning once the air has warmed up, or they will cook as soon as the sun is on the glass.',
    ].join('\n'),
    diary_headline: 'Covered the {plant_name} against frost',
    diary_note:
      'Covered under glass before dusk, with a low around {temperature_min} forecast outside.',
    success_criterion:
      'The plants look the same in the morning as they did at dusk. Blackened or glassy leaves mean the cover came off too early, or that it never reached the bench.',
    model_writable_slots: [],
    safety_critical: true,
    fallback_clauses: {},
  },
  {
    id: 'transplant.plant_out_greenhouse',
    family: 'transplant',
    work_group: 'transplant.plant_out',
    // Planting out for a gardener whose plants are not going outside. A plant
    // raised in a tray on the bench moves into the bed beside it, under the
    // same glass, so the outdoor template's own words are wrong twice: its
    // fallback clause says "these can go outside now", and it is silent about
    // the question a greenhouse gardener will certainly ask, which is why the
    // glass has not bought them any of the season.
    //
    // It answers that outright rather than leaving it, which is the same thing
    // `frost.protect.cover_greenhouse` does one family over: a beginner who has
    // just bought a greenhouse assumes it holds the frost off, and the plan says
    // in section 6.1 that no interior offset may be guessed and in 6.6 that a
    // greenhouse never suppresses a frost warning. So the date is the outdoor
    // date, and the instruction says why.
    //
    // Nothing about hardening off appears here, because no day of that run is
    // ever offered in this space. See `hardensOffHere` in `generate.ts`.
    required_slots: ['plant_name', 'container_label', 'spacing'],
    measurement_slots: { spacing: CENTIMETRES },
    headline: 'Plant out the {plant_name}',
    card_body:
      'Into the {container_label}, {spacing} apart and at the same depth they were growing, then water them in well.',
    instructions: [
      '{connective_weather_clause}',
      'A greenhouse loses its heat to a clear sky overnight, so unless yours is heated the last frost inside it falls at very nearly the same time as the one outside. That is why this waits for the same date an open bed does.',
      'Dig a hole a little wider than the pot and set the plant in at the same depth it was growing.',
      'Space the plants about {spacing} apart.',
      'Firm the soil around each one and water it in well.',
    ].join('\n'),
    diary_headline: 'Planted out the {plant_name}',
    diary_note:
      'Into the {container_label} under glass, about {spacing} apart and at the same depth they were growing.',
    success_criterion:
      'The plants stand up again within a day or two and start putting out new leaves. A little wilting on the first afternoon is normal and passes once the roots take hold.',
    technique: TRANSPLANTING,
    model_writable_slots: ['connective_weather_clause'],
    safety_critical: false,
    fallback_clauses: {
      connective_weather_clause: 'The frosts have finished, so these can go in now.',
    },
  },
  {
    id: 'graft.onto_rootstock',
    family: 'graft',
    work_group: 'graft',
    // The second family that moves a plant between containers, and the one that
    // moves it for a reason planting out never has. Planting out takes a plant
    // the gardener already has and puts it in the ground it will grow in; this
    // joins two plants into one, and the one that results lives where the roots
    // already are. So the destination named on this card is a container
    // something is already standing in rather than an empty one, which is why
    // `MOVES_THE_PLANT_BY_FAMILY` answers for both and `transplant` could not
    // have carried this as a second template.
    //
    // Declared and not emitted, exactly as `greenhouse.read.min_max` above is.
    // No curated record publishes a rootstock and no consulted source dates a
    // graft, so a generator rule here would be the product inventing a figure.
    // Every slot it carries comes from the garden the gardener described rather
    // than from a crop record, which is what lets the words be written today
    // without a curation hole behind any of them.
    required_slots: ['plant_name', 'container_label'],
    measurement_slots: {},
    headline: 'Graft the {plant_name} onto the rootstock',
    card_body:
      'Onto the rootstock in the {container_label}, then bind the join and keep it out of direct sun until it takes.',
    instructions: [
      'Cut the scion and the rootstock so the two cut faces meet along as much of their length as they can, and line up the green layer just under the bark on at least one side.',
      'Hold them together and bind the join firmly, then seal it so it cannot dry out.',
      'The plant now lives where the rootstock is, so tell me which container that is and everything I plan for it follows it there.',
      'Keep it out of direct sun and out of the wind while the join knits, and leave the binding on until the two have grown together.',
    ].join('\n'),
    diary_headline: 'Grafted the {plant_name}',
    diary_note: 'Onto the rootstock in the {container_label}, and the join bound and sealed.',
    success_criterion:
      'The scion stays plump rather than shrivelling, and within a few weeks it puts out new growth of its own. That new growth is what tells you the join has taken.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  // The two acquisition templates.
  //
  // The verb is "find", never "buy". Design system amendment A10: the product
  // says what is needed and by when, and where it comes from is the gardener's
  // business. No price, no shop, no link, and no wording that implies one.
  //
  // Both are one job about a stretch of the season rather than one job per
  // item: the seed slot counts every plant of one crop the space has planned,
  // and the fill slot is the whole container and not one planting's share.
  {
    id: 'acquire.seed',
    family: 'acquire',
    work_group: 'acquire.seed',
    // A count of plants is the same figure in every unit system, and a date is
    // too, so neither goes through the conversion layer.
    required_slots: ['plant_name', 'plant_count', 'needed_by'],
    measurement_slots: {},
    headline: 'Find seed for the {plant_name}',
    card_body:
      'Enough for {plant_count} {plant_count:plant|plants}, by {needed_by}. The sowing window opens soon after and does not wait for the post.',
    instructions: [
      'Get enough {plant_name} seed for {plant_count} {plant_count:plant|plants}.',
      'Have it by {needed_by}. That is not the sowing date: it is the day the sowing job appears, and from then on the window is open.',
      'Mark it off once it is here, and this job closes.',
    ].join('\n'),
    diary_headline: 'Got the {plant_name} seed in',
    diary_note:
      'Enough for {plant_count} {plant_count:plant|plants}, and it was wanted by {needed_by}.',
    success_criterion:
      'The seed is in the house before the sowing job appears, so the window opens on a day you can act on.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    // The same job as `acquire.seed` above, said to a gardener whose sowing is
    // already on their list. Two templates rather than one with a conditional
    // clause, because every sentence of the first one is a claim about lead
    // time: "the sowing window opens soon after", "that is not the sowing
    // date", "before the sowing job appears". None of those is true for
    // somebody who set their garden up mid-season, and a card that says them
    // anyway is the product being wrong out loud rather than merely late.
    //
    // `needed_by` carries a different date here, and the copy says which: it is
    // the last day the sowing can still go in, not a delivery date before it.
    id: 'acquire.seed.sowing_open',
    family: 'acquire',
    work_group: 'acquire.seed',
    required_slots: ['plant_name', 'plant_count', 'needed_by'],
    measurement_slots: {},
    headline: 'Find seed for the {plant_name}',
    card_body:
      'Enough for {plant_count} {plant_count:plant|plants}. The sowing is on your list now, and the window for it is open until {needed_by}.',
    instructions: [
      'Get enough {plant_name} seed for {plant_count} {plant_count:plant|plants}.',
      'The sowing job is already waiting on it. The window stays open until {needed_by}, and after that day this crop has no sowing left this year.',
      'Mark it off once it is here, and this job closes.',
    ].join('\n'),
    diary_headline: 'Got the {plant_name} seed in',
    diary_note:
      'Enough for {plant_count} {plant_count:plant|plants}, with the sowing window open until {needed_by}.',
    success_criterion:
      'The seed is in the house with the window still open, so the sowing already on the list is one you can do.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'acquire.plant',
    family: 'acquire',
    work_group: 'acquire.plant',
    required_slots: ['plant_name', 'plant_count', 'needed_by', 'hardening_days'],
    measurement_slots: {},
    // Every sentence here is written to read at one plant as well as at forty,
    // because a first planting holds exactly one. The count carries its own
    // agreement, and the lines that state no count name the crop rather than
    // reaching for a pronoun: "they" is as wrong for one plant as "plants" is.
    headline: 'Find the {plant_name} {plant_count:plant|plants}',
    card_body:
      '{plant_count} {plant_count:plant|plants}, by {needed_by}. That is not planting day: {hardening_days} {hardening_days:day|days} outside come first, a little at a time.',
    instructions: [
      'Get {plant_count} {plant_name} {plant_count:plant|plants}.',
      'Have the {plant_name} here by {needed_by}. That date is not planting day: it is the day the run outside starts, an hour at a time, and it takes {hardening_days} {hardening_days:day|days} before the ground is safe.',
      'A plant off a bench under cover has soft leaves and no wind in it. Straight into open ground it scorches, and the gardener reads that as a frost.',
      'Mark it off once it is here, and this job closes.',
    ].join('\n'),
    diary_headline: 'Got the {plant_name} {plant_count:plant|plants} in',
    diary_note:
      '{plant_count} {plant_count:plant|plants}, with {hardening_days} {hardening_days:day|days} outside to come before the ground is safe.',
    success_criterion:
      'The {plant_name} is here with time to spare before the ground is ready for it, so the run outside can start unhurried.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    // `acquire.plant` says the date is "the day the run outside starts", and
    // once that day has gone by it is not. Same job, same figures, and the one
    // thing that changes is what the date means: the plants have to be here in
    // time for the run to finish inside the season rather than in time for it to
    // start when the frost dates say it should. It is the same pair
    // `acquire.seed` and `acquire.seed.sowing_open` already are, for the same
    // reason, and `acquisitionDates` in `acquire.ts` is what chooses between
    // them.
    //
    // No sentence here says the gardener is late. Plenty of gardeners buy plants
    // after the frost dates would have had them buy seed, and the product's job
    // is to tell them what is left rather than what they missed.
    id: 'acquire.plant.run_open',
    family: 'acquire',
    work_group: 'acquire.plant',
    required_slots: ['plant_name', 'plant_count', 'needed_by', 'hardening_days'],
    measurement_slots: {},
    headline: 'Find the {plant_name} {plant_count:plant|plants}',
    card_body:
      '{plant_count} {plant_count:plant|plants}, by {needed_by}. That is the last day the {hardening_days} {hardening_days:day|days} outside still fit before the season ends.',
    instructions: [
      'Get {plant_count} {plant_name} {plant_count:plant|plants}.',
      'Have the {plant_name} here by {needed_by}. The run outside starts the day they arrive, an hour at a time, and it takes {hardening_days} {hardening_days:day|days} before the ground is safe.',
      'A plant off a bench under cover has soft leaves and no wind in it. Straight into open ground it scorches, and the gardener reads that as a frost.',
      'Mark it off once it is here, and this job closes.',
    ].join('\n'),
    diary_headline: 'Got the {plant_name} {plant_count:plant|plants} in',
    diary_note:
      '{plant_count} {plant_count:plant|plants}, with {hardening_days} {hardening_days:day|days} outside to come before the ground is safe.',
    success_criterion:
      'The {plant_name} is here with the {hardening_days} {hardening_days:day|days} outside still able to finish before the season ends.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'acquire.growing_medium',
    family: 'acquire',
    work_group: 'acquire.growing_medium',
    required_slots: ['plant_name', 'medium_name', 'medium_volume', 'container_label', 'needed_by'],
    measurement_slots: { medium_volume: LITRES },
    headline: 'Find {medium_name} for the {plant_name}',
    card_body:
      'About {medium_volume} of {medium_name} for the {container_label}. Have it by {needed_by}, before anything is sown in.',
    instructions: [
      'It takes about {medium_volume} of {medium_name} to fill the {container_label}.',
      'Have it by {needed_by}, which is before the first sowing.',
      'Garden soil out of the ground is not a substitute in a container. It packs down and leaves the roots no air, which is the failure this fill exists to prevent.',
    ].join('\n'),
    diary_headline: 'Got the {medium_name} in',
    diary_note: 'About {medium_volume} for the {container_label}, before anything was sown in.',
    success_criterion:
      'There is enough {medium_name} to fill the {container_label} to the top, with none of it made up out of garden soil.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    // `acquire.growing_medium` said "before anything is sown in" and "which is
    // before the first sowing", and neither is true once the sowing is on the
    // list. Same job, same figures, and the one thing that changes is what the
    // date means: the fill has to be in before the window shuts rather than
    // before the sowing is offered.
    id: 'acquire.growing_medium.sowing_open',
    family: 'acquire',
    work_group: 'acquire.growing_medium',
    required_slots: ['plant_name', 'medium_name', 'medium_volume', 'container_label', 'needed_by'],
    measurement_slots: { medium_volume: LITRES },
    headline: 'Find {medium_name} for the {plant_name}',
    card_body:
      'About {medium_volume} of {medium_name} for the {container_label}. The sowing is waiting on it, and the window is open until {needed_by}.',
    instructions: [
      'It takes about {medium_volume} of {medium_name} to fill the {container_label}.',
      'The sowing job is already waiting on it. The window stays open until {needed_by}, and nothing goes into the {container_label} before it is filled.',
      'Garden soil out of the ground is not a substitute in a container. It packs down and leaves the roots no air, which is the failure this fill exists to prevent.',
    ].join('\n'),
    diary_headline: 'Got the {medium_name} in',
    diary_note: 'About {medium_volume} for the {container_label}, with the sowing still to go in.',
    success_criterion:
      'There is enough {medium_name} to fill the {container_label} to the top, with none of it made up out of garden soil.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'acquire.support',
    family: 'acquire',
    work_group: 'acquire.support',
    required_slots: ['plant_name', 'support_kind', 'plant_count', 'needed_by'],
    measurement_slots: {},
    // "One for each of the {plant_count} plants" cannot be rescued by agreement
    // alone, because "each of the 1 plant" is wrong however the noun is spelled.
    // So the count is stated as its own sentence and the rule stays "one for
    // each plant", which is true at every count.
    headline: 'Find a {support_kind} for the {plant_name}',
    card_body:
      '{plant_count} {plant_count:plant|plants} to support, by {needed_by}. It goes in the day the plant does, not the day it leans.',
    instructions: [
      'Get one for each plant. That is {plant_count} {plant_count:plant|plants} in this space.',
      'Have them by {needed_by}, which is before anything goes into the ground.',
      'A support goes in at planting time. Driving one in weeks later means driving it through roots that are already there, and by then the plant is usually already leaning.',
    ].join('\n'),
    diary_headline: 'Got the {plant_name} supports in',
    diary_note: '{plant_count} {plant_count:plant|plants} to support, ahead of {needed_by}.',
    success_criterion:
      'There is one support for every plant, in the house on planting day rather than fetched afterwards.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'harvest.pick',
    family: 'harvest',
    work_group: 'harvest',
    // `ripeness_detail` is the crop's own curated cues, and it is the reason
    // this template has a long form at all. The card says the crop is ready and
    // the cues say how to judge one fruit from another, which is more than a
    // card can hold and exactly what the uncapped instruction is for. Colour
    // alone is wrong for several of these crops, so there is no general
    // sentence that could stand in for the record's own.
    required_slots: ['plant_name', 'container_label', 'ripeness_detail'],
    measurement_slots: {},
    headline: 'Harvest the {plant_name}',
    card_body:
      'The {plant_name} in the {container_label} is ready. What a ripe one looks like decides it, not the date.',
    instructions: [
      'Pick by what a ready one looks like rather than by the calendar. On this crop that means:',
      '{ripeness_detail}',
      'Take what is ready and leave the rest to carry on.',
    ].join('\n'),
    diary_headline: 'Picked the {plant_name}',
    diary_note:
      'From the {container_label}, judged by what a ripe one looks like rather than by the date.',
    success_criterion:
      'What you picked matches the cues above rather than the calendar, and what you left behind carries on swelling for the next pick.',
    technique: JUDGING_RIPENESS,
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'harvest.cut',
    family: 'harvest',
    work_group: 'harvest',
    // The same rule as `harvest.pick`, in the words a flower needs. A bedding
    // annual has no fruit and nothing to twist off a stem, and the act that
    // matters is cutting a bloom before it fades, because a plant that is
    // filling seed heads stops opening new flowers. Written as a second
    // template rather than as a softer version of the first, because a
    // sentence that covered both would tell a marigold grower nothing about
    // when to cut and a tomato grower nothing about when to pick.
    //
    // It carries no technique. The design system names six actions that carry
    // one and cutting a flower is not among them, so adding a seventh here
    // would be extending the system from inside a crop record.
    required_slots: ['plant_name', 'container_label', 'ripeness_detail'],
    measurement_slots: {},
    headline: 'Cut the {plant_name}',
    card_body:
      'The {plant_name} in the {container_label} is ready to cut. What the bloom looks like decides it, not the date.',
    instructions: [
      'Judge it by the bloom rather than by the calendar. On this crop that means:',
      '{ripeness_detail}',
      'Cut what is ready and leave anything still in bud.',
    ].join('\n'),
    diary_headline: 'Cut the {plant_name}',
    diary_note:
      'From the {container_label}, judged by the bloom rather than by the date on the packet.',
    success_criterion:
      'What you cut matches the cues above rather than a date on the packet, and anything still in bud is left standing.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  {
    id: 'observe.confirm.missed_job',
    family: 'observe.confirm',
    work_group: 'observe.confirm.missed_job',
    // The question the engine asks instead of assuming.
    //
    // Plan section 5.10: a window closes with nothing said, and the product has
    // two choices. It can write down what it assumes, which turns a silence
    // into a fact nobody stated, or it can ask. Asking is the whole reason this
    // family exists, and `status_actor` is what makes the difference legible
    // afterwards: an expiry the gardener caused is a fact and one the engine
    // caused is an assumption.
    //
    // Four rules from `voice-confirmation.html` shape every line of it.
    //
    //   The question is answerable from memory in two seconds. "Did you water
    //   it?" passes. Anything that needs the gardener to walk outside and look
    //   is work, and work is a task with a window rather than a question.
    //
    //   It is framed as a gap in the record rather than as a reprimand. Three
    //   days late is normal gardening. Nothing here counts the days, nothing
    //   says overdue, and nothing forgives anything.
    //
    //   The consequence is stated, because "everything after it depends on the
    //   answer" is the only reason anybody answers the second one.
    //
    //   It is handed over on the Tasks screen like any other job, "and it is
    //   filed against the thing it asks about", which is why the card body
    //   names the day the window closed rather than today.
    //
    // The `job` slot is the family's own completion verb, so the question uses
    // the same words the rest of the product uses for that work.
    required_slots: ['job', 'plant_name', 'container_label', 'closed_on'],
    measurement_slots: {},
    headline: 'Did you {job}?',
    card_body:
      'The {plant_name} in the {container_label}, by {closed_on}. I cannot write it down until you tell me.',
    instructions: [
      'The window for this one closed on {closed_on} and nothing was said either way, so the record has a gap in it.',
      'Either answer settles it. If it was done, tell me which day and it goes in the diary on that day.',
      'If it was not, say so and I will stop asking about it rather than guessing.',
      'Everything after it depends on the answer: when the {plant_name} is next due, and what I write down about this week.',
    ].join('\n'),
    // No diary pair, and it is the only template in the catalogue without one.
    // See `TaskTemplate.diary_headline`: answering a question is not something
    // that happened in the garden. The entry this settles is the missed job's
    // own, filed on the day the gardener names.
    success_criterion:
      'The job it asks about leaves your list either way, and the diary shows it on the day you said rather than on the day you answered.',
    model_writable_slots: [],
    safety_critical: false,
    fallback_clauses: {},
  },
  // The six that ask what a plant looks like, last in the catalogue because
  // they were the last to be written. See `stageObservationTemplate`.
  ...STAGE_OBSERVATIONS.map(stageObservationTemplate),
  // The three that ask whether a crop is finished. See `FINISHED_BODIES`.
  ...Object.keys(FINISHED_BODIES).map(finishedTemplate),
];

/**
 * The written instruction for each relief action a crop record may name.
 *
 * These are the sentences that stop a heat interrupt being bad news and nothing
 * else. They sit in the catalogue rather than in the generator because they are
 * gardener-facing prose, and this file is the one the folk-measure gate and the
 * hardcoded-unit gate both run over.
 *
 * Each one is written from the sources behind the crop records that use it.
 * Penn State Extension is where the shade cloth must not touch the leaves and
 * where wet ground stays cooler than dry ground come from, and the University
 * of Minnesota is where heat stress and water stress arrive together. Nothing
 * here states a dimension, because no consulted source publishes one for a
 * home garden and a shade density invented here would be exactly the synthesised
 * number the record schema exists to refuse.
 */
const HEAT_RELIEF_STEPS: Readonly<Record<HeatRelief, string>> = {
  shade:
    'Put shade over the bed through the afternoon. Netting on a frame is enough, as long as it stands clear of the leaves rather than resting on them.',
  water_timing:
    'Water early in the morning, before the heat arrives. Ground that is already wet stays cooler than dry ground, and a plant short of water goes over far faster in a hot spell.',
  harvest_early:
    'Take what is ready now rather than leaving it out through the run. What you pick today is worth eating and what you leave may not be.',
};

/**
 * The order the steps are written in, which is the order they are done in.
 *
 * Written here rather than read off the enumeration, because `heat_relief` is
 * declared unordered and a catalogue that says its order carries no meaning
 * must not have meaning read into it. Shade first because it is the only one
 * that changes the temperature, then the watering, then the harvest, which is
 * the order a gardener would walk out and do them in.
 */
const HEAT_RELIEF_ORDER: readonly HeatRelief[] = ['shade', 'water_timing', 'harvest_early'];

/**
 * The relief steps for one crop, as the lines the task's instructions carry.
 *
 * Written in the fixed order above rather than the record's order, so two crops
 * that name the same actions read the same way round however the YAML happens
 * to list them.
 *
 * @param relief - The actions the crop record names.
 * @returns One line per action, in the order they are done.
 */
export function heatReliefSteps(relief: readonly HeatRelief[]): string {
  return HEAT_RELIEF_ORDER.filter((action) => relief.includes(action))
    .map((action) => HEAT_RELIEF_STEPS[action])
    .join('\n');
}

/** The template that states what heat does to a crop, by what heat does to it. */
export const HEAT_TEMPLATE_BY_RESPONSE: Readonly<Record<HeatStressResponse, string>> = {
  bolt: 'heat.protect.bolt',
  flower_drop: 'heat.protect.flower_drop',
  poor_fruit_set: 'heat.protect.poor_fruit_set',
};

/**
 * The harvest template a crop's category earns, where the default does not fit.
 *
 * `harvest.pick` is written for something that ripens and is taken off the
 * plant, which is every edible in the set. A flowering annual has no such
 * thing: what the gardener takes is an open bloom, and taking it is what keeps
 * the plant flowering rather than the end of anything. A category absent from
 * this map keeps the default, so a category added to the enumeration falls back
 * to the template the set has always used rather than to nothing.
 */
export const HARVEST_TEMPLATE_BY_CATEGORY: Partial<Readonly<Record<CropCategory, string>>> = {
  flowering_annual: 'harvest.cut',
};

/** The harvest template for every category the map above does not name. */
export const DEFAULT_HARVEST_TEMPLATE = 'harvest.pick';

/** The catalogue as a lookup, which is how the validator and the writer reach it. */
export const TEMPLATES_BY_ID: ReadonlyMap<string, TaskTemplate> = new Map(
  TEMPLATES.map((template) => [template.id, template]),
);

/**
 * The kind of job a written task is, read back from the template that wrote it.
 *
 * A released task carries the template it was written from and not the family,
 * because the family is a fact about the template rather than about the task and
 * storing it twice is how the two come apart. Anything downstream that has to
 * switch on the kind of job reads it back through here, which is a lookup rather
 * than a second copy.
 *
 * @param templateId - The template the task was written from.
 * @returns The family that template belongs to.
 * @throws {Error} When the identifier names no template, which `synthesise`
 *   already refuses, so no released task can reach this.
 */
export function familyOf(templateId: string): TaskFamily {
  const template = TEMPLATES_BY_ID.get(templateId);
  if (template === undefined) {
    throw new Error(`Template ${templateId} is not in the catalogue.`);
  }
  return template.family;
}

/**
 * The piece of work a written task is, read back from the template that wrote it.
 *
 * The one definition of "these two are the same job", read from both ends exactly
 * as `familyOf` beside it is. `isTheSameJob` in `subject.ts` composes it with the
 * subject grain, so the validator and the weather supersession pair a card with
 * its replacement by one rule; the app's `jobKey` builds on it, so a job re-issued
 * tomorrow morning under a second template is still the job the gardener is
 * holding.
 *
 * A lookup rather than a second copy on the task, for the reason `familyOf` is
 * one: the group is a fact about the template rather than about the task, and
 * storing it twice is how the two come apart. It also means no migration and no
 * column: every released task already carries the template it was written from.
 *
 * @param templateId - The template the task was written from.
 * @returns The piece of work that template belongs to.
 * @throws {Error} When the identifier names no template, which `synthesise`
 *   already refuses, so no released task can reach this.
 */
export function workGroupOf(templateId: string): WorkGroup {
  const template = TEMPLATES_BY_ID.get(templateId);
  if (template === undefined) {
    throw new Error(`Template ${templateId} is not in the catalogue.`);
  }
  return template.work_group;
}

/**
 * The technique a written task offers behind its disclosure, or null where the
 * job has none.
 *
 * Read back off the catalogue rather than stored with the task, for the reason
 * `TaskTemplate.technique` gives: it carries no slot, so it is the same
 * explanation of the same named action for every task the template ever writes,
 * and a copy of it on each one would be a second place for it to drift.
 *
 * @param templateId - The template the task was written from.
 * @returns The technique, or null where the job has no named action behind it.
 * @throws {Error} When the identifier names no template, which `synthesise`
 *   already refuses, so no released task can reach this.
 */
export function techniqueFor(templateId: string): TaskTechnique | null {
  const template = TEMPLATES_BY_ID.get(templateId);
  if (template === undefined) {
    throw new Error(`Template ${templateId} is not in the catalogue.`);
  }
  return template.technique ?? null;
}

/** A template's diary pair, or null where the job files no entry. */
export interface DiaryPair {
  readonly headline: string;
  readonly note: string;
}

/**
 * The two lines a template files into the diary, or null where it files none.
 *
 * One reader for both fields, so nothing downstream can consult one and forget
 * the other. A template carrying exactly one of them is a template somebody was
 * halfway through editing, and it stops the build here rather than producing an
 * entry with no line at the top of it or no sentence under it.
 *
 * @param template - The template.
 * @returns The pair, or null where the job files nothing.
 * @throws {Error} When the template carries one line of the pair and not the other.
 */
export function diaryPairOf(template: TaskTemplate): DiaryPair | null {
  const { diary_headline: headline, diary_note: note } = template;
  if (headline === undefined && note === undefined) return null;
  if (headline === undefined || note === undefined) {
    throw new Error(`Template ${template.id} carries one diary line and not the other.`);
  }
  return { headline, note };
}
