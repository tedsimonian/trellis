import type { TimeUnit, WeeklyTimeBudget } from '@trellis/domain';

import { countWord, countWordCapitalised } from '../day/copy';
import type { WireReplanAdded } from '../generated/seeded-season';

import { SUN_BOUNDARY, type SunHoursAnswer } from './answers';
import type { CatalogueFilter } from './catalogue';
import type { CropStatus, GrowingCondition } from './conditions';

/**
 * Every sentence onboarding says, in one file.
 *
 * The same arrangement `day/copy.ts`, `garden/copy.ts`, `season/copy.ts`,
 * `sign-in/copy.ts` and `you/copy.ts` are in, and for the same reason:
 * `eslint.config.mjs` names each of them in the folk-measure and hardcoded-unit
 * gates, so prose the product speaks cannot be written anywhere the gates are
 * not watching.
 *
 * Every string here is the design system's own wording, taken from
 * `scenario-onboarding.html`, `scenario-four-questions.html`,
 * `scenario-plant-list.html` and `component-inputs.html` rather than written.
 * Where a card states a sentence for one answer and not for its neighbours, the
 * neighbour is marked as an extension to take back to the system rather than
 * quietly invented; there are three of those and each one says so.
 *
 * The sign-in screen's own words are not here. They are in `sign-in/copy.ts`,
 * because that screen ships already and this flow starts after it.
 */

/* ---------------------------------------------------------------------------
 * The frame every step is drawn in
 * ------------------------------------------------------------------------ */

/*
 * The back control's own name is not here. It is one control with one accessible
 * name, drawn by the task detail view as well as by this flow, so it stays where
 * it already was in `day/copy.ts` rather than being written twice under two
 * names that could drift apart.
 */

/**
 * How far along the flow is, in the progress bar's own words.
 *
 * The card is explicit about why the number is drawn at all: "the count is
 * shown, because a progress bar with no number is a promise nobody made".
 *
 * @param step - Which step the gardener is on, one to seven.
 * @param total - How many steps there are.
 * @returns The line beside the track.
 */
export function stepCount(step: number, total: number): string {
  return `${String(step)} of ${String(total)}`;
}

/* ---------------------------------------------------------------------------
 * Step 1: where do you live
 * ------------------------------------------------------------------------ */

export const WHERE_DO_YOU_LIVE = 'Where do you live?';

/** Why the product is asking, which is the trade the gardener is being offered. */
export const WHY_LOCATION =
  'Your location gives me your last frost date and what actually grows near you. That is the difference between advice and a guess.';

/** What it will not do with the answer, stated before the operating system asks. */
export const LOCATION_PROMISE =
  'I read it once, when you press the button. I never track where you go.';

export const USE_MY_LOCATION = 'Use my location';

/** The escape route, in the card's own words. */
export const TYPE_A_POSTCODE = 'Type a postcode instead';

/**
 * What the same control says while the fix and the derivation are running.
 *
 * The label is the state, which is the rule `QuietButton` and `DisclosureButton`
 * are both built on: a control whose words say what is happening needs no
 * spinner beside it, and the states card gives this product no spinner to reach
 * for.
 */
export const FINDING_YOU = 'Finding you...';

/* ---------------------------------------------------------------------------
 * The typed place, which is the other half of step 1
 * ------------------------------------------------------------------------ */

/**
 * The heading over the one text field in this flow.
 *
 * `component-inputs.html` allows exactly two free text fields in the whole
 * product and this is one of them: "the name of a city if location is entered
 * by hand".
 */
export const WHICH_TOWN = 'Which town are you in?';

/** What the field is for, under the heading. */
export const WHICH_TOWN_BODY =
  'A town or a postcode is enough. I only need it close enough to read your frost dates off.';

/** The field's own label, which does not float. A moving label is unreadable in glare. */
export const TOWN_FIELD_LABEL = 'Town or postcode';

/** The control that runs the search. */
export const FIND_THIS_PLACE = 'Find this place';

/** The same control while the search is running. */
export const LOOKING = 'Looking...';

/**
 * What the screen says when the search matched nothing.
 *
 * It never blames the gardener and never uses the word error, which is the
 * states card's rule for the whole product: the agent is the one that knows
 * what it is doing.
 */
export const NO_SUCH_PLACE = 'I could not find that one. Try the nearest town instead.';

/**
 * What the screen says when the lookup could not be made at all.
 *
 * Separate from the sentence above because they are different facts and the
 * gardener can act on only one of them.
 */
export const COULD_NOT_LOOK = 'I could not reach the map. Try again when you have signal.';

/**
 * The heading over either of those two, on the ruled card that carries them.
 *
 * One heading for both because it names the act that did not happen and they
 * are two reasons for the same one. The sentence under it is whichever of the
 * two applies, so the card says what happened and what to do about it without
 * either half repeating the other.
 */
export const COULD_NOT_PLACE_YOU = 'I could not find where you are';

/**
 * What the end of a flow says when it did not happen.
 *
 * Two headings and one sentence, because the two flows end in two different
 * acts and both fail the same way: the climate archive or the forecast did not
 * answer. `component-states.html`'s ruled late card is the shape, so the heading
 * is the agent's own statement and the reason sits under it, and it is drawn
 * above the control that failed because that control is the retry it offers.
 *
 * Until 14 August 2026 neither was drawn anywhere. The flow set a failed phase,
 * no screen read it, and the gardener was left on a shortlist with a button that
 * had done nothing twice.
 */
export const COULD_NOT_PLANT_YOUR_GARDEN = 'I could not plant your garden';

/** The same, for the flow that adds one more space. */
export const COULD_NOT_ADD_THIS_SPACE = 'I could not add this space';

/**
 * The same again, for the flow that adds one plant to a space that exists.
 *
 * `scenario-add-planting.html` builds it out of the line above with the same
 * verb swap the control below takes, and the captain took it as written on
 * 17 August 2026: the agent's own *I*, no code on the surface, and none of the
 * three words `voice-rules.html` bans.
 */
export const COULD_NOT_PLANT_THAT = 'I could not plant that';

/** What sits under either heading, which is the same fact and the same remedy. */
export const COULD_NOT_FINISH = 'Nothing has been lost. Try again when you have signal.';

/* ---------------------------------------------------------------------------
 * The refusal, which is a route and never a dead end
 * ------------------------------------------------------------------------ */

/**
 * What the screen says once the operating system's own dialog has been refused.
 *
 * The card's table says the postcode route "gives the same zone and the same
 * frost dates. Nothing downstream knows which was used", so the refusal is
 * stated as a fact and the other route is offered in the same breath. There is
 * no second ask: a permission refused once is an answer.
 */
export const LOCATION_REFUSED =
  'No location, then. Tell me the town instead and you lose nothing: the frost dates come out the same either way.';

/** What the screen says when the fix itself failed rather than being refused. */
export const LOCATION_FAILED = 'I could not read your location just now. Tell me the town instead.';

/* ---------------------------------------------------------------------------
 * What a step says when it finds it has nothing to draw from
 * ------------------------------------------------------------------------ */

/**
 * The heading over a step that needs a place and has not got one.
 *
 * Two steps of this flow can only be drawn from the place: step 1c states what
 * was found, and the shortlist narrows against the season it opens. Both
 * used to answer an empty fragment, which is a blank stage under a working
 * progress bar and a working Next, and it is how a route nobody could reach
 * stayed invisible through nine slices. `component-states.html`'s ruled late
 * card is what a failure the app has to say is drawn in, and this is one: the
 * agent's own heading, the reason under it, and one action that helps.
 *
 * It never uses the word error and never blames the gardener, which is the same
 * rule the two step-one failures above are written to.
 */
export const NO_PLACE_HEADING = 'I do not know where you are yet';

/** What it says under that heading, which is the fact and nothing else. */
export const NO_PLACE_SENTENCE =
  'Your frost dates come from where you live, and I have not got a place to read them off. Tell me the town and nothing else changes.';

/** The one action under it, which opens the screen that takes a typed town. */
export const TELL_ME_THE_TOWN = 'Tell me the town';

/**
 * The heading over the shortlist when an answer behind it is missing.
 *
 * A different fact from the one above and it needs a different action, so it is
 * a different card: the place is there and one of the answers about the space
 * is not, and the way to give it is the way back rather than the town.
 */
export const NOT_ENOUGH_YET_HEADING = 'I cannot narrow this down yet';

/** What it says under that heading. */
export const NOT_ENOUGH_YET_SENTENCE =
  'I am missing something about the bed itself, so anything I offered would be a guess. Go back a step and I will ask again.';

/* ---------------------------------------------------------------------------
 * Step 1c: found you
 * ------------------------------------------------------------------------ */

/** The kicker over the place, which is the give-back's own heading. */
export const FOUND_YOU = 'Found you';

/**
 * The two frost dates, which are two of the three facts the give-back hands over.
 *
 * The card's third sentence, "That is a long season and an easy one to start
 * in", is deliberately not drawn. It is a judgement about a season's length and
 * no source in this repository sets the threshold that would make it true, so
 * writing it would be the product inventing the one kind of claim it forbids.
 * The sentence arrives when the system states the band it rests on. This is the
 * same omission, for the same reason, that `sign-in/copy.ts` records for the
 * returning gardener's second line.
 *
 * @param lastFrost - The median last spring frost, as a day and a month.
 * @param firstFrost - The median first autumn frost, in the same form.
 * @returns The sentence inside the zone card.
 */
export function frostDatesLine(lastFrost: string, firstFrost: string): string {
  return `Your last frost is ${lastFrost} and your first is ${firstFrost}.`;
}

/**
 * How long the season between them is.
 *
 * Stated as the number the climate cell carries rather than as a judgement
 * about it, which is what lets it stand beside the two dates without asserting
 * anything nobody measured. `growing_season_days` is derived from the same
 * temperature series the two dates are.
 *
 * @param days - `growing_season_days` from the cell.
 * @returns The second sentence inside the zone card.
 */
export function seasonLengthLine(days: number): string {
  return `That is ${String(days)} days of growing season.`;
}

/** The way out of the give-back, which is open for the whole life of the account. */
export const WRONG_CITY = 'Wrong city? You can change it any time.';

export const NEXT = 'Next';

/* ---------------------------------------------------------------------------
 * Step 2: where will you grow
 * ------------------------------------------------------------------------ */

/**
 * The five questions setting up asks are stated rather than asked.
 *
 * The captain's playtest of 5 September 2026: "it is way too many questions and
 * too many words and too much information in general. Keep it simple." A screen
 * whose answers are on it does not have to phrase itself as a question to be
 * one, and the shorter title is the whole of what the heading has to carry.
 * Every string below is the same answer named rather than asked for, and the
 * lines under them are gone except where the line changes the answer given.
 */
export const WHERE_IT_GROWS = 'Where it grows';

export const START_WITH_ONE = 'You can add more later. Start with one.';

export const OUTDOORS = 'Outdoors';
export const IN_A_GREENHOUSE = 'In a greenhouse';
export const INDOORS = 'Indoors';

/* ---------------------------------------------------------------------------
 * Step 3: the container, and the six-question table it is drawn from
 * ------------------------------------------------------------------------ */

/**
 * Which question a flow is on, out of the ones that flow asks.
 *
 * The count was the card's own contract: "Anything a fifth question would
 * gather is either computable, or belongs to a later step, or is not needed to
 * plan a first season." The captain has since overruled it twice, and both
 * answers turned on the same test the sentence itself sets: what is in the
 * container is neither computable nor deferrable, and how much sun the bed gets
 * was being computed by assuming it. `questions.ts` is the one place that knows
 * how many questions a space carries.
 *
 * **Setting up draws no counter at all** since the playtest of 5 September 2026,
 * so the one caller left in the app is `screens/add-container-screen.tsx`, which
 * counts to `CONTAINERS_ASK`.
 *
 * @param question - Which question the flow is on, counting from one.
 * @param total - How many that flow asks, which is `CONTAINERS_ASK` on the one
 *   surface that still asks for a counter.
 * @returns The counter over the question.
 */
export function questionCount(question: number, total: number): string {
  return `${String(question)} of ${String(total)}`;
}

/**
 * What the plants will be growing in.
 *
 * `_TITLE` because `CONTAINERS` in this file is already the plural noun a
 * sentence about a bed uses, and the two are not the same string.
 *
 * The line under it went with the playtest of 5 September 2026: "Pick the one
 * that fits best. You can add more later." instructed and reassured and changed
 * no answer, which is the test this flow's remaining lines are kept by.
 */
export const CONTAINERS_TITLE = 'Containers';

export const HOW_MANY = 'How many';

/*
 * How many is answered by the counting panel and no longer by a list.
 *
 * `COUNT_LABEL` held the card's own four answers, "One, two, three, four or
 * more", and it is gone with the list. The top answer was open and was stored
 * as the four it opened at, so a gardener with seven pots described four and a
 * garden could be capped by the shape of a question rather than by a plan. The
 * captain settled it on 25 August 2026: nothing a gardener builds is capped by a
 * drawing.
 *
 * The panel is the design system's own and states what it is for: "A stepper,
 * not a number pad ... the product's answer to every count a gardener owns."
 * `component-inputs.html` draws it; `ui/count-answer.tsx` is where this question
 * meets it. The four-answer list is an open correction on
 * `scenario-four-questions.html`; see the design request of 25 August 2026.
 */

/**
 * The three size questions, and the two of them this file does not write.
 *
 * `Length` and `Width` are `garden/copy.ts`'s. The Garden tab draws a settings
 * row headed by each of those words and a reopen row is the question itself
 * rather than a second copy of it, so the word has one home and both surfaces
 * read it from there. That home is the Garden tab's, because it already holds
 * the other eleven row labels a bed and a container carry, and it is where
 * somebody who knows nothing about how this repository grew would look for
 * `Length` first.
 *
 * `Soil depth` is written here, because the row that reopens it is headed
 * `Depth`: those two surfaces really do say different words, so neither is a
 * copy of the other.
 */
export const SOIL_DEPTH = 'Soil depth';

/**
 * What each of the six questions is about, which
 * `scenario-four-questions.html` draws as a kicker over every screen:
 * "1 of 6 · what and how many".
 *
 * Question one takes two screens and question two takes up to three, and a
 * counter over them holds still across all of them, so the screens inside a
 * question do not count themselves. No screen of setting up draws one now, and
 * the flow that adds a container is the one surface in the app that does.
 *
 * It is read by the question's own ordinal rather than by where the question
 * falls in the list, because a branch asks some of these and not all of them: a
 * place under cover is never asked what is above it, and the five it is asked
 * are still these words in this order.
 */
export const QUESTION_LABEL = [
  'what and how many',
  'how big',
  'how much sun',
  'what is beside it',
  'what is above it',
  'what is in it',
] as const;

/**
 * Question six, which is what is in the container before anything is sown.
 *
 * The captain settled it on 24 August 2026, and it supersedes the four-question
 * contract `scenario-four-questions.html` used to state.
 * `containers.already_filled` is what the answer writes, and `fillVolume` in the
 * engine reads it, so a bed that says it is ready gets no filling job and a bed
 * that says it is not gets one before anything is sown.
 *
 * It is asked last, after the questions about the light, which is where both
 * `scenario-four-questions.html` and `garden-containers.html` put it: the first
 * numbers its own panels with this one at the end, and the second draws it as
 * the last of the three questions adding a container asks. Its ordinal moved
 * from five to six on 25 August 2026, when the sun question took its place among
 * the light questions; what it is last of is what has not changed. The number a
 * gardener reads is a rank among the questions really being asked rather than
 * this ordinal, so a place under cover, which is never asked what is above it,
 * reads this one as five of five.
 */
export const IS_THERE_SOIL_IN_IT_ALREADY = 'Is there soil in it already?';

/** The line under it, which says what answering either way costs. */
export const IF_IT_NEEDS_FILLING =
  'If it needs filling I will put that on your list before anything is sown.';

/** The two answers, in the card's order. */
export const ALREADY_FILLED_LABEL = {
  yes: 'Yes, it is ready to plant',
  no: 'No, I need to fill it',
} as const;

/**
 * The second half of question six, which is whether anything is in it already.
 *
 * `garden-containers.html` draws the question as two screens and this is the
 * one that was never built. The title is the card's own words; everything under
 * it here is **an extension to the design system, marked as one**, because the
 * card states what saying yes does and publishes no line, no answers and no
 * heading for the list behind it. See
 * `docs/design-requests/2026-08-29-what-is-already-growing-in-it.md`.
 *
 * It carries the same ordinal as the question before it, so the kicker holds
 * still across the two exactly as it does across the two screens of question one
 * and the three of question two, and the count a gardener was promised does not
 * move.
 */
export const IS_ANYTHING_GROWING_IN_IT = 'Is anything growing in it?';

/**
 * The line under it, which says what answering either way costs.
 *
 * An extension, written in the shape `IF_IT_NEEDS_FILLING` takes on the screen
 * before it: the agent says what it will do with the answer. The voice rules
 * give "I" to what the agent decided, and what this promises is the whole point
 * of the question, which is that a plant already in the ground is planned for
 * rather than sown again.
 */
export const IF_SOMETHING_IS_GROWING =
  'If something is, tell me what and I will plan around it rather than asking you to sow it.';

/** The two answers, in the shape the question before it draws its own. */
export const ALREADY_GROWING_LABEL = {
  yes: 'Yes, something is in it',
  no: 'No, it is empty',
} as const;

/**
 * The heading over the list behind that answer.
 *
 * An extension, in the shape `EVERY_PLANT_THERE_IS` takes over the catalogue it
 * is a second drawing of. It states what the gardener is doing rather than what
 * the product found, because on this list the product found nothing: the
 * gardener is naming what they can see.
 */
export const WHAT_IS_GROWING_IN_IT = 'What is growing in it';

/**
 * The line under that heading.
 *
 * An extension. It says both halves of what the list is for, which are that
 * every crop the catalogue holds is on it and that naming one is a statement
 * rather than a choice to grow something.
 */
export const NAME_WHAT_IS_ALREADY_THERE =
  'Name each one that is already there. I will plan for them as they stand.';

/**
 * The control on every row of that list.
 *
 * An extension, and one word rather than the two the catalogue draws. The
 * catalogue separates `Grow it` from `Grow it anyway` because a struggling row
 * has something to overrule and a fitting row has not; here neither group has
 * anything to overrule, because the plant is in the ground whatever the product
 * thinks of the bed. So the word is the same on both and it states the fact the
 * gardener is giving.
 */
export const IT_IS_GROWING_HERE = 'It is growing here';

/**
 * The heading over what the gardener has named on that list.
 *
 * An extension, and deliberately not `ALREADY_ADDED`, which the catalogue draws
 * on a card whose crop the gardener has taken. Adding is a choice to grow
 * something and this is a report about a bed, so the two words are the two acts
 * said in the two voices the screens are already written in.
 */
export const ALREADY_NAMED = 'Already named';

/**
 * The control on a row the gardener has already named.
 *
 * An extension. It is the way back off a mis-press, and it exists because there
 * is no screen behind this one: a crop ticked on the catalogue can be unticked
 * on the shortlist that follows it, and a crop named here would otherwise be a
 * planting nobody could reach until the whole garden had been written.
 *
 * It says what pressing it does rather than repeating the word that made the
 * mark, which is the rule `component-controls.html` keeps for every control in
 * this product.
 */
export const IT_IS_NOT_IN_HERE = 'It is not in here';

/**
 * What the size questions say under their heading.
 *
 * The card's own line, and the reason the answers are bands: "Near enough is
 * fine. Compare it to something you already know the size of."
 */
export const NEAR_ENOUGH_IS_FINE =
  'Near enough is fine. Compare it to something you already know the size of.';

export const ANYTHING_TALL_BESIDE_IT = 'Is anything tall right next to it?';
export const ANYTHING_TALL_BODY =
  'A fence, a wall or a hedge on the sunny side takes hours off the day.';

export const ANYTHING_OVER_THE_TOP = 'Is anything over the top of it?';
export const ANYTHING_OVER_BODY = 'Look straight up from where the plants will be.';

/**
 * The way back off a screen that could not narrow anything.
 *
 * It was the second answer on the read-back that closed step 3 until
 * 5 September 2026, beside *That is right*. The read-back went with the cut and
 * this word did not, because `NothingToNarrow` says it too and means the same
 * thing by it: go back and change one of the answers behind this screen.
 */
export const CHANGE_SOMETHING = 'Change something';

/**
 * What the space is, in a phrase: how many of them and what they are.
 *
 * The card draws it as the heading of the read-back, "Two raised beds", and the
 * space takes the same phrase as its name, because the gardener has just
 * confirmed those words and a space called anything else would be a second name
 * for one thing.
 *
 * @param count - How many containers of this kind there are.
 * @param kind - What one of them is called, plural where the count is not one.
 * @returns The phrase.
 */
export function containerPhrase(count: number, kind: string): string {
  return `${countWordCapitalised(count)} ${kind}`;
}

/* ---------------------------------------------------------------------------
 * What a bed is for, which setting up no longer asks
 * ------------------------------------------------------------------------ */

/**
 * The question, and the four answers to it.
 *
 * It was step 5 of setting up until the captain's playtest of 5 September 2026,
 * and nothing asks it on the way to a garden any more: the column is left where
 * it is and a bed carries null until the gardener says otherwise. What still
 * asks it is the bed's own settings, which is where the answer was always
 * changed from, so the words live on here rather than moving: they are still the
 * onboarding question's, and `screens/space-purpose-screen.tsx` still draws it
 * as the step it was. `docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md`
 * stages the drop.
 */
export const WHAT_IS_THIS_BED_FOR = 'What is this bed for?';

export const SOMETHING_TO_EAT = 'Something to eat';
export const FLOWERS_TO_LOOK_AT = 'Flowers to look at';
export const BOTH = 'Both';
export const JUST_WANT_TO_TRY_IT = 'I just want to try it';

/**
 * A count of hours with the noun that agrees with it.
 *
 * Hours are not a unit setting, because the word is the same in both systems, so
 * nothing here goes through `formatMeasurement`. The sun row on a bed's own
 * settings reads the same figure through this, so no two surfaces in this app
 * come to count hours two different ways.
 *
 * `TIME_BUDGET_ANSWER` composes it too, for the same reason rather than for a
 * shared subject: the sun bands count the hours a bed gets and the time bands
 * count the hours a gardener has, and neither may be the second place in this
 * app where a figure and its noun are joined by hand.
 *
 * @param hours - The figure.
 * @returns The phrase, such as "5 hours".
 */
export function hoursPhrase(hours: number): string {
  return timePhrase(hours, 'hour');
}

/**
 * The noun a count of time meets, one entry per unit.
 *
 * A table rather than a condition at each call site, because `TimeUnit` is a
 * closed vocabulary and a `Record` over it fails to compile the day the
 * catalogue declares a third unit, rather than falling through to whichever arm
 * somebody wrote last.
 *
 * Neither noun goes through `formatMeasurement`, because neither is a unit
 * setting: an hour is an hour and a minute is a minute in both systems, which is
 * why `hours` is deliberately absent from `unit-tokens.json`.
 *
 * **It stands above the bands rather than beside the sun ones it reads like**,
 * because `TIME_BUDGET_VALUE` below composes `hoursPhrase` while its own table
 * is being built. A function declaration is hoisted and a `const` is not, so a
 * table declared after that call is still in its own dead zone when the module
 * is evaluated, and every surface reading this file throws on the import.
 */
const TIME_NOUN: Readonly<Record<TimeUnit, { readonly one: string; readonly many: string }>> = {
  minute: { one: 'minute', many: 'minutes' },
  hour: { one: 'hour', many: 'hours' },
};

/**
 * The noun on its own, agreeing with the figure that stands in front of it.
 *
 * The bare noun rather than the whole phrase, because the counting panel draws
 * the figure itself and states the noun beside it; a phrase there would draw the
 * number twice.
 *
 * @param amount - The figure the noun agrees with.
 * @param unit - Which of the two nouns it takes.
 * @returns The noun alone, such as "minutes".
 */
export function timeNoun(amount: number, unit: TimeUnit): string {
  const noun = TIME_NOUN[unit];
  return amount === 1 ? noun.one : noun.many;
}

/**
 * A count of time with the noun that agrees with it.
 *
 * This is the one place in the app a count of time meets its noun, which is what
 * `hoursPhrase` above already said about hours; it is the same rule said about
 * the unit the gardener chose rather than about the one unit the bands could
 * state. So the Time investment view, the sun bands and the weekly bands all
 * count through one function and no two of them can come to word a count of
 * minutes or of hours differently.
 *
 * @param amount - The figure.
 * @param unit - Which of the two nouns it takes.
 * @returns The phrase, such as "30 minutes".
 */
export function timePhrase(amount: number, unit: TimeUnit): string {
  return `${String(amount)} ${timeNoun(amount, unit)}`;
}

/* ---------------------------------------------------------------------------
 * Step 4: how much time
 * ------------------------------------------------------------------------ */

export const TIME_A_WEEK = 'Time a week';

/**
 * What it changes, and just as importantly what it does not.
 *
 * The folk-measure gate is suppressed for this one line, and only this one. The
 * vocabulary matches `hands?` because a hand span is not the same size in two
 * countries; here "hand" is the verb, in the design system's own sentence, and
 * the sentence states no dimension at all. Rewording the card to satisfy a
 * regular expression would be the gate deciding the product's voice.
 */
export const TIME_BODY =
  // eslint-disable-next-line no-restricted-syntax
  'This sets how many jobs I hand you in a week. It does not decide what you can grow.';

/**
 * Every band in the fewest words that still say what it counts.
 *
 * **The four bounded answers below are what this is built for**, so there is one
 * figure per band and the two forms of it cannot drift: each is this phrase
 * inside the question's own frame. `a week` is what that frame carries rather
 * than the figure, because a figure that says nothing about what it counts is
 * worse than no figure.
 *
 * The hour bands compose `hoursPhrase` for the reason the long ones do, which is
 * that it is the one place in this app a count of hours meets its noun.
 *
 * **It was exported for the You tab's own row until 11 September 2026.** That
 * row stated a band's short form beside the name `Weekly time`, so it needed an
 * answer shorter than the question's own sentence: `About 30 minutes a week` is
 * 187.46dp against a 196.00dp track with nothing beside it. That row is
 * `Time investment` now and states a figure of its own through
 * `investmentPhrase`, so it reads no band at all and this table has no reader
 * outside this file.
 *
 * `hour_plus` is what that pair leaves behind: `Over 2 hours` is the short form
 * the row stated and nothing composes it, and it stays because the record is
 * total over the vocabulary, so a sixth band cannot reach the list below with no
 * words for it.
 */
const TIME_BUDGET_VALUE: Readonly<Record<WeeklyTimeBudget, string>> = {
  ten_minutes: '10 minutes',
  thirty_minutes: '30 minutes',
  one_hour: hoursPhrase(1),
  two_hours: hoursPhrase(2),
  hour_plus: `Over ${hoursPhrase(2)}`,
};

/**
 * The bands, folded into the table below rather than exported one by one.
 *
 * They were three exports until 22 August 2026, when the settings screen behind
 * the You tab's weekly-time-budget row was built and both surfaces moved onto
 * the table. Nothing reads a band by name any more: whatever offers them maps
 * the vocabulary and reads its words out, so a band arrives in one place.
 *
 * **Every one of the five is the same sentence with one figure moved**, which is
 * what the captain asked for on 5 September 2026: five bands the gardener can
 * tell apart at a glance, in a list they read down rather than a row of controls
 * they read across. It was three until that day and only two of the three were
 * parallel, because the top one said "An hour a week or more" where its
 * neighbours said "About 30 minutes a week", so the one band whose words were
 * shaped differently was the one a gardener had to stop and read.
 *
 * The three hour bands compose `hoursPhrase`, which is the one place in this
 * app a count of hours meets the noun that agrees with it. That is where the
 * digits come from rather than from a taste for them: it writes "1 hour" and
 * "2 hours", which is also the form the two minute bands above already take.
 *
 * *More than* is what the top band opens on and not "or more", because it is
 * open at the top of a list of five now rather than the third of three, and a
 * band that opens with the same two words as the one under it is one the eye
 * has to finish reading before it can tell them apart.
 *
 * It is the one of the five written out rather than composed from
 * `TIME_BUDGET_VALUE` above, because it is the one whose two forms differ:
 * the sentence in this list is what onboarding step 4 asks the question with
 * and the row states a shorter answer, for a reason that file measures. Both
 * compose `hoursPhrase`, so the figure and its noun still arrive from one
 * place.
 */
const TEN_MINUTES = `About ${TIME_BUDGET_VALUE.ten_minutes} a week`;
const THIRTY_MINUTES = `About ${TIME_BUDGET_VALUE.thirty_minutes} a week`;
const ONE_HOUR = `About ${TIME_BUDGET_VALUE.one_hour} a week`;
const TWO_HOURS = `About ${TIME_BUDGET_VALUE.two_hours} a week`;
const MORE_THAN_TWO_HOURS = `More than ${hoursPhrase(2)} a week`;

/**
 * The bands as one table, in the order the vocabulary declares them.
 *
 * A `Record` over the enumeration, so a sixth band fails to compile until it has
 * been given words. The order is `WEEKLY_TIME_BUDGET_VALUES`, which the
 * catalogue states is low to high, and that is the order the list is drawn in.
 *
 * `hour_plus` reads "More than 2 hours a week" and keeps the value name it
 * shipped with, which is the one place in this table those two disagree. It was
 * the hour-and-upward band until 5 September 2026 and it is the band above two
 * hours now; a Postgres enum label is its own sort order, so no additive
 * statement can rename one, and every profile row already carrying it means the
 * top band under either wording. `data/enums/weekly_time_budget.yaml` says the
 * same thing where a curator will read it. Renaming it is a type rebuilt and
 * every dependent column rewritten, for a word nobody outside this repository
 * ever sees.
 *
 * One list is built from it and nobody writes a second, which since
 * 5 September 2026 is `ui/time-budget-picker.tsx`: both surfaces that ask the
 * question moved off a row of choice controls that day, so each states a single
 * band's words on its own row and the sheet behind that row is what offers them
 * all. **That sheet has one reader from 11 September 2026**, which is setting
 * up's own step in `screens/onboarding/plan.tsx`: the You tab asks for a figure
 * rather than a band now, so nothing on that tab reads this table either.
 * `component-surfaces.html` says the settings screen is step 6
 * "with the step counter taken off and the answer that stands today marked...
 * Nothing is written twice, and there is no second wording to keep in step."
 */
export const TIME_BUDGET_ANSWER: Readonly<Record<WeeklyTimeBudget, string>> = {
  ten_minutes: TEN_MINUTES,
  thirty_minutes: THIRTY_MINUTES,
  one_hour: ONE_HOUR,
  two_hours: TWO_HOURS,
  hour_plus: MORE_THAN_TWO_HOURS,
};

/** The line that keeps the smallest band from reading as the poor one. */
export const TIME_NOTE = 'Ten minutes a week still grows radishes. It grows fewer of them.';

/**
 * What pressing the scrim over the list of bands does.
 *
 * **An extension to the design system, marked as one.** The system states the
 * scrim and states that a sheet carries no close control, and it publishes no
 * name for the scrim, so a screen reader would announce the only way off the
 * sheet as an unnamed button. It is the hour sheet's own sentence said about a
 * week, and it says keep rather than discard for the same reason: the sheet has
 * no confirm, because pressing a band is already the change. See
 * `docs/design-requests/2026-08-22-naming-the-scrim.md`.
 */
export const CLOSE_AND_KEEP_THE_TIME = 'Close and keep the time you have';

/* ---------------------------------------------------------------------------
 * Step 6: the shortlist
 * ------------------------------------------------------------------------ */

/**
 * The heading over the shortlist, which names how many are on it.
 *
 * `scenario-onboarding.html` draws it at four, "Four that suit this bed", and
 * the same card puts the count as low as one. The verb agrees with the count,
 * because a list of one headed "One that suit this bed" is the agent writing
 * badly, and a shortlist narrowed to what can still be sown today reaches one
 * late in the year.
 *
 * @param count - How many crops the shortlist holds.
 * @returns The heading.
 */
export function shortlistTitle(count: number): string {
  return `${countWordCapitalised(count)} that ${count === 1 ? 'suits' : 'suit'} this bed`;
}

/**
 * What the gardener is being asked to do, and the place the list was cut for.
 *
 * It named the bearing and what the bed was for as well, and closed on the
 * clause "and every bar fits inside your season". All three went on
 * 5 September 2026: the first two with the questions that asked them, and the
 * third because the bars are drawn directly under this line, so a sentence
 * saying what they show is the product reading its own screen out.
 *
 * **A list with no month says the zone and stops.** The month is the earliest
 * of the offered crops' own openings, so there is none where nothing is offered
 * or where no record dates what is, and the clause then wrote "starting in ."
 * over an empty shortlist. Stating the month it does not have is the one thing
 * the sentence must not do, which is the rule `offeredNothingBecause` keeps one
 * line further down the screen.
 *
 * @param zone - The hardiness zone.
 * @param month - The month the list opens in, or null where it has none.
 * @returns The line under the heading.
 */
export function shortlistBody(zone: string, month: string | null): string {
  const picked = `Picked for zone ${zone}`;
  return `Add the ones you want. ${month === null ? picked : `${picked}, starting in ${month}`}.`;
}

/**
 * The two ends of the legend under a row's season bar.
 *
 * Extensions, and the answer to the captain's playtest of 11 September 2026:
 * "we don't know at a glance what the progress bar is for, make that more clear
 * and easy to understand for absolute beginners." The leading end names the
 * filled part and the trailing end names the track it sits in, which is the one
 * sentence the bar was always making and never said.
 *
 * Two labels rather than one, because the bar states two things at once: how
 * long the crop takes, and that the time it takes fits inside the gardener's own
 * season. A single label over the fill would leave the track unexplained, which
 * is the half a beginner has no way to guess.
 */
export const SPAN_FILL_LEGEND = 'Time to grow';
export const SPAN_TRACK_LEGEND = 'Your season';

/**
 * What the one control on a row the gardener has not taken does.
 *
 * An extension. It names the crop rather than saying `Add`, because a list of
 * rows carrying the same two-letter label reads aloud as the same control over
 * and over and a gardener hearing it cannot tell which row they are on.
 *
 * @param name - The crop, in the words a gardener uses.
 * @returns The control's accessible name.
 */
export function addPlantLabel(name: string): string {
  return `Add ${name}`;
}

/**
 * What that control does on a row the gardener has taken.
 *
 * An extension, and the pair of the one above for the same reason. The word is
 * the captain's own: "instead on the list item, show a remove icon".
 *
 * @param name - The crop, in the words a gardener uses.
 * @returns The control's accessible name.
 */
export function removePlantLabel(name: string): string {
  return `Remove ${name}`;
}

/**
 * What the primary says once something is on the list.
 *
 * The captain's own instruction of 11 September 2026: "The 'plant the one i
 * ticked' button should be renamed to 'Add plants' or 'Add plant' based on how
 * many are selected." So the noun agrees with the count and the count itself is
 * not written out: what the press will really plant is the list above the
 * control, which the gardener is looking at, and a figure here was a second
 * statement of something already on the screen.
 *
 * @param count - How many crops the list holds.
 * @returns The control's label.
 */
export function plantLabel(count: number): string {
  return count === 1 ? 'Add plant' : 'Add plants';
}

/** What it says with nothing on the list, when it is disabled. */
export const PLANT_NOTHING_YET = 'Add at least one to carry on';

/**
 * The same control where everything ticked is something this bed cannot hold.
 *
 * A second label rather than the one above, because the one above is untrue
 * here: the gardener has ticked, and what is wrong is the bed rather than the
 * list. The card over it names the crops and says what would change it; this
 * says the one thing the control itself can say, which is what a press would
 * have to be given to do something.
 *
 * Reachable from the flow that adds a plant to a bed that already exists, and
 * from nothing else: setting up plants into the container it is describing, so a
 * tick there always has somewhere to go.
 */
export const PLANT_NONE_OF_THESE = 'Add one this bed can hold';

/**
 * The same control while the garden is being planted.
 *
 * Pressing it derives the gardener's climate cell, reads a forecast and replays
 * the whole first season on the device, which took eight seconds on a browser
 * over a fast connection. Until 14 August 2026 it said nothing at all for the
 * whole of that, which is what the captain reported as a button that does
 * nothing. The label is the state, which is the rule every other working control
 * in this flow is built on: `FINDING_YOU`, `LOOKING` and `ADDING_THIS_SPACE` are
 * the same shape, and the states card gives this product no spinner to reach
 * for.
 *
 * It names the garden rather than the crops because the count is on the resting
 * label and a working label that changed with it would be two facts moving at
 * once.
 */
export const PLANTING_YOUR_GARDEN = 'Planting it...';

/**
 * The escape route, and the second line that is the whole argument for it.
 *
 * The captain playtested the add-plant view on 11 September 2026 and asked for
 * both of these to be simpler and more concise. So the control names the act
 * rather than describing the list behind it, and the line under it says the one
 * thing that control does not: the list holds the crops this screen left off.
 * The clause *and why* went with the words the playtest cut, because the reason
 * is written on every row of the list the control opens and a promise of it here
 * is the screen reading its own next screen out.
 *
 * **An extension to the design system, marked as one.**
 * `scenario-onboarding.html` and `scenario-plant-list.html` both publish the
 * longer pair; see `docs/design-requests/2026-09-11-an-add-plant-view-that-reads.md`.
 */
export const SEE_EVERYTHING_ELSE = 'See every crop';
export const INCLUDING_THE_ONES_I_LEFT_OFF = 'Including the ones I left off.';

/**
 * What the shortlist says when the curated set has nothing for this bed.
 *
 * Six crops are curated today and none of them is a flower, so a gardener who
 * says the bed is for flowers reaches this. The plant-list card states the rule
 * it follows: "A crop with no record does not appear, which is the honest
 * failure." Padding the list with something that does not suit would be the
 * failure the whole product is built to avoid.
 *
 * **The title says the state and the line under it says nothing twice**, which
 * is the captain's playtest of 11 September 2026: the heading was a sentence
 * about curation and the line under it was a second one, so the screen explained
 * itself where it only had to say what it had. The curation rule is still the
 * reason and it is still true; it is not what a gardener with an empty list
 * needs to read. The escape route under both is where they go next, and it now
 * says so in three words of its own.
 *
 * **An extension, marked as one**, for the reason the pair above is: the card
 * publishes the longer wording.
 */
export const NOTHING_SUITS_YET = 'Nothing to suggest yet';

/** What it offers instead, which is the same fact said once. */
export const NOTHING_SUITS_BODY = 'Based on this garden, I have nothing to recommend yet.';

/**
 * What the shortlist says when the year has run out rather than the catalogue.
 *
 * An extension to the system rather than a card it draws, and
 * `docs/design-requests/2026-08-13-a-first-season-out-of-season.md` is the
 * request it is staged in. It is built out of vocabulary the system publishes:
 * voice rule 1, the action first and the reason behind it; voice rule 4, which
 * is why the frost date is named rather than the season being called over; and
 * voice rule 5, which is why it points at the full list rather than stopping.
 *
 * The shortlist offers only what can still be sown, so in late autumn it offers
 * nothing. That is the state the captain accepted knowingly on 13 August 2026.
 */
export const NOTHING_LEFT_TO_SOW = 'Nothing left to sow this year.';

/**
 * The line under it, which names the frost that closed the year.
 *
 * @param frost - The first autumn frost for this place, already written as a date.
 * @returns The line.
 */
export function nothingLeftToSowBody(frost: string): string {
  return `Sown today, nothing that suits this bed would be ready before your first frost around ${frost}. Every plant is still open to you.`;
}

/* ---------------------------------------------------------------------------
 * The group headings the plant list drew, and where each is drawn now
 * ------------------------------------------------------------------- */

/*
 * The heading and the line that stood over the escape route are gone, on the
 * captain's playtest of 11 September 2026: "The 'Everything that grows here' and
 * the description underneath need to be revised to be simpler, concise. The
 * description can removed". `EVERY_PLANT_THERE_IS` is the heading that replaced
 * it and the catalogue carries no line at all.
 *
 * Two of the three group names below stayed, and the list of what is already
 * growing in a container draws both of them over its own groups; see
 * `GrowingBody` in `screens/onboarding/crops.tsx`. The catalogue groups by its
 * filter row instead, and each of those carries its own word.
 *
 * `Already ticked` is the third and it is gone, on the captain's playtest of
 * 11 September 2026: "Remove the 'Already ticked', instead on the list item,
 * show a remove icon, we will assume anything on that list is what they want to
 * plant." The shortlist drew it as a heading over the crops it carried in, and
 * every row of that list now says for itself what the heading said in words, by
 * carrying the control that takes it off.
 */

/** The two groups the list of what is already growing draws. */
export const FITS_YOUR_SEASON = 'Fits your season';
export const WILL_STRUGGLE_HERE = 'Will struggle here';

/**
 * What a catalogue card says in place of its control once the crop is taken.
 *
 * The second half of the same playtest: "if we go to add more plants, the plants
 * we already added should be disabled or highlighted in some way to show we
 * already added it. Or we can just grey it out and show a watermark saying
 * already added." So the card is greyed out and says this where its control
 * stood, and it keeps its place in the list rather than being filtered out of
 * it.
 *
 * `Added` rather than `Ticked`, because nothing in this step is ticked any more:
 * the shortlist adds and removes, and one word for the act across both screens
 * is what stops the catalogue reporting a different act from the one the
 * gardener made.
 */
export const ALREADY_ADDED = 'Already added';

/**
 * A group heading with its count, which is how the card draws every one of them.
 *
 * @param label - The group's name.
 * @param count - How many rows are in it.
 * @returns The heading.
 */
export function groupHeading(label: string, count: number): string {
  return `${label} · ${String(count)}`;
}

/** The control on a crop that does not fit, which never asks whether you are sure. */
export const GROW_IT_ANYWAY = 'Grow it anyway';

/**
 * The control on a crop that fits, which says the same thing without the excuse.
 *
 * The word the struggling control carries is the word this one must not: there
 * is nothing here to overrule. The app has already said the crop suits the
 * place, so all that is left is the gardener saying they want it, and "anyway"
 * would put an argument in front of a press that has none.
 *
 * The captain settled the control itself on 21 August 2026; `PlantCard` in
 * `screens/onboarding/crops.tsx` records what was decided and why, and
 * `CataloguePress` beside it is what draws the pair now.
 */
export const GROW_IT = 'Grow it';

/**
 * The heading over a press of that control the app cannot honour.
 *
 * Most of the struggles are the app's opinion about a garden it has never seen,
 * and the gardener may overrule every one of them. Two are not: one is the app
 * saying it has no curated route from a tray into the ground, and the other is
 * the app saying the crop's own sowing figures are curated low confidence.
 * There is nothing in either for a gardener to disagree with; `CAN_BE_OVERRULED`
 * in `onboarding/conditions.ts` is the rule and `onboarding/grow-anyway.ts` is
 * its one reader.
 *
 * The sentence under it is the row's own reason, taken from the card rather than
 * written again here. A second sentence saying the same thing is a second
 * sentence to keep true, and this one is already right and already in the
 * gardener's own words.
 *
 * It says what the app cannot do and never says the gardener chose wrongly,
 * which is the rule the two step-one failures and both missing-answer cards
 * above are written to.
 */
export const CANNOT_PLAN_THIS_ONE = 'I cannot plan this one';

/* ---------------------------------------------------------------------------
 * The catalogue of every plant there is
 * ------------------------------------------------------------------------ */

/*
 * Every string in this section is an extension to the design system, which
 * draws no catalogue at all: `scenario-plant-list.html` states the shortlist and
 * the three groups under it, and the captain's playtest of 11 September 2026
 * asked for a searchable, filterable list of every plant there is instead. They
 * are staged in `docs/design-requests/2026-09-11-a-catalogue-of-every-plant.md`
 * for hand-back.
 */

/**
 * The heading over the catalogue.
 *
 * It replaces "Everything that grows here", which the captain met and asked to
 * have made simpler, and it says something the old one did not: the list really
 * is every plant the catalogue holds rather than the ones this garden suits.
 * That heading was the narrower claim of the two and the screen under it was
 * already the wider list.
 */
export const EVERY_PLANT_THERE_IS = 'Every plant';

/** What the field over the catalogue is for, which is its accessible name too. */
export const SEARCH_PLANTS = 'Search plants';

/** What the two arrangement controls are called. */
export const SHOW_AS_GRID = 'Grid';
export const SHOW_AS_LIST = 'List';

/**
 * What each filter is called on its own control.
 *
 * A total `Record`, so a fourth status cannot reach the catalogue without
 * somebody having given it a word. `everything` opens the row because that is
 * where the view opens, and its own label says what it does rather than naming
 * the catalogue again.
 */
export const FILTER_LABEL: Readonly<Record<CatalogueFilter, string>> = {
  everything: 'All',
  fits_here: 'Fits here',
  will_struggle: 'Will struggle',
  cannot_grow_here: 'Cannot grow here',
};

/**
 * What each status is called where a card says its own.
 *
 * The same three words the filters carry, because a gardener who filtered to
 * `Will struggle` and reads `Will struggle` on every card is reading one
 * vocabulary rather than two. `cannot_grow_here` says what the product can do
 * rather than what the garden is, which is the rule every refusal in this flow
 * is written to: the crop is still plantable and the card still carries the
 * control that plants it.
 */
export const STATUS_LABEL: Readonly<Record<CropStatus, string>> = {
  fits_here: 'Fits here',
  will_struggle: 'Will struggle',
  cannot_grow_here: 'Cannot grow here',
};

/**
 * What each growing condition is called on the row it is ticked or crossed on.
 *
 * One or two words each, because they stand in a column beside a mark on a card
 * that has to fit two or three across a wide screen, and because the captain's
 * own comparison was a pricing table: the rows are the same on every card, so
 * the gardener learns them once and reads them at a glance afterwards.
 *
 * A total `Record` over the closed set, so a condition added to
 * `GROWING_CONDITIONS` fails to compile until it has a name a gardener can read.
 */
export const CONDITION_LABEL: Readonly<Record<GrowingCondition, string>> = {
  season_length: 'Season',
  space_type: 'This space',
  starting_route: 'Starting',
  container_kind: 'Container',
  rooting_depth: 'Depth',
  growing_medium: 'Fill',
  sunlight: 'Sun',
  sowing_window: 'Sowing time',
};

/**
 * What a mark on a condition row means, for a gardener who cannot see it.
 *
 * A tick and a cross are two shapes and the third is a dashed box, which says
 * nobody has answered; see `condition-appearance.ts`. Read aloud, a row has to
 * carry that answer in words, because a screen reader announces the row's name
 * and would otherwise announce eight identical rows.
 *
 * @param condition - Which row.
 * @param met - What this garden answered.
 * @returns The row's accessible name.
 */
export function conditionRowLabel(
  condition: GrowingCondition,
  met: 'met' | 'unmet' | 'not_said',
): string {
  const name = CONDITION_LABEL[condition];
  if (met === 'met') return `${name}: yes`;
  if (met === 'unmet') return `${name}: no`;
  return `${name}: not said`;
}

/**
 * What the catalogue says when the search matched nothing.
 *
 * It names what was typed, because a gardener who mistyped a plant reads their
 * own spelling back and sees the mistake, and it says the way out rather than
 * leaving an empty screen. Nothing here says the plant does not exist, because
 * what is really true is that this catalogue does not hold it.
 *
 * @param search - Whatever is in the field.
 * @returns The line.
 */
export function nothingMatchedLine(search: string): string {
  return `No plant here is called ${search.trim()}. Clear the search to see them all again.`;
}

/* ---------------------------------------------------------------------------
 * The reason on a row, which is what makes a shortlist a shortlist
 * ------------------------------------------------------------------------ */

/** Days in a week, for the one crop whose maturity the system states in weeks. */
const DAYS_IN_A_WEEK = 7;

/**
 * How long this crop takes, counted from whatever its record counts from.
 *
 * `days_to_maturity_basis` is why this is two sentences rather than one. A
 * figure counted from sowing and a figure counted from planting out are not the
 * same number, and the design system writes them differently: "Ready in 25 to
 * 45 days" for the radish, "55 to 70 days after it goes out" for the cherry
 * tomato. Reusing one form for the other would overstate a transplanted crop by
 * the weeks it spent on a windowsill.
 *
 * A crop whose record gives one figure rather than a range and whose figure
 * falls on a whole number of weeks is stated in weeks, which is how both
 * `scenario-onboarding.html` and `component-inputs.html` write the basil: "Six
 * weeks from planting out to the first picking". The conversion is exact, so
 * nothing is rounded into it.
 *
 * @param low - `days_to_maturity.min` from the record.
 * @param high - `days_to_maturity.max` from the record.
 * @param fromTransplant - True where the record counts from planting out.
 * @returns The first clause of the row's reason.
 */
export function maturityClause(low: number, high: number, fromTransplant: boolean): string {
  if (low === high && low % DAYS_IN_A_WEEK === 0) {
    // Capitalised, because this clause opens the row's sentence. The design
    // system writes it that way for basil: "Six weeks from planting out to the
    // first picking, and it wants the sunniest corner you have."
    const weeks = countWordCapitalised(low / DAYS_IN_A_WEEK);
    return fromTransplant
      ? `${weeks} weeks from planting out to the first picking`
      : `${weeks} weeks from sowing to the first picking`;
  }
  const figure = low === high ? String(low) : `${String(low)} to ${String(high)}`;
  return fromTransplant ? `${figure} days after it goes out` : `Ready in ${figure} days`;
}

/**
 * The one other thing worth saying about this crop, on this list.
 *
 * Four clauses, each of them the design system's own words for the crop it
 * wrote them about, and each keyed on the curated field that made it true. A
 * crop that matches none of the four carries its maturity clause alone, which
 * is still a reason and still curated; the alternative would be writing a
 * fifth sentence the system has not.
 *
 * `hardy` is the radish's line from `scenario-onboarding.html`. `longest` is
 * the tomato's from the same card. `sunniest` is the basil's, and `succession`
 * is the lettuce's, both from the shortlist panel of that card.
 */
export const DISTINGUISHING_CLAUSE = {
  /** `frost_tolerance: hardy`. */
  hardy: 'it will take a cold night without minding',
  /** The longest crop on this list, by days to maturity. */
  longest: 'it is the only one that needs the whole summer',
  /** Full sun, and the most sun-hungry crop on this list. */
  sunniest: 'it wants the sunniest corner you have',
  /** `succession_habit: interval`, so one sowing is not the end of it. */
  succession: 'a second sowing still has time',
} as const;

/**
 * When the product will first sow a crop it is offering today.
 *
 * **An extension to the design system, marked as one.** The shortlist card
 * writes one caption per row and it is the reason the crop is on the list;
 * nothing on either card says when the work on that row starts, because the
 * cards were drawn against a garden set up in spring where every offered crop
 * could go in that week. Finding 5 of the fifth walkthrough measured what that
 * silence costs: Seville on 1 March offers basil first, its next sowing is on
 * 14 August, and a hundred and ten days later it had never once been offered.
 * The captain settled the shape on 20 August 2026, which is to say the date and
 * leave the crop where it is. The wording is the app's, and this note is it.
 *
 * **The voice picks the pronoun.** `voice-rules.html` gives "I" to what the
 * agent decided and "you" to what the gardener must do, and this is the first
 * kind: the crop can be ticked today and the product is the one holding the
 * seed back. Saying "you can sow it from" would read as an instruction for a
 * day four months off.
 *
 * **It named the near end alone until 21 August 2026, on a premise two crops
 * break.** The reasoning was that a window is a fortnight or more wide, so its
 * far end describes a season rather than a fact a gardener could act on.
 * Cantaloupe and watermelon in Minneapolis have three days: the safety anchor
 * holds the opening to the ninth-in-ten frost on 3 May and the curated band
 * closes on 5 May, and neither record states a late sowing to follow it.
 * Finding 3 of MVP walkthrough 8 measured a whole season of that silence, and on
 * a window that narrow the far end is the whole of what the gardener needed to
 * know. So both days are named wherever a day is named at all.
 *
 * **The second clause is about the year and not about the window the first names**,
 * which is what lets one sentence carry a crop with two ways of starting. Basil
 * in Minneapolis on 2 January opens under cover on 22 March and is still being
 * sown outdoors on 3 July; a sentence naming the tray's own far end would have
 * been true of a window and false about the crop.
 *
 * Neither date is a promise that a sowing will be offered: the soil gate can
 * hold one inside its own window, which is exactly what happened to those two.
 * Both are statements about when the product will take a sowing at all, and the
 * far end is the harder of the two, because after it there is nothing.
 *
 * **No row a crop is chosen from draws this sentence, and one surface states it
 * about a choice already made.** The shortlist drew it and the `Already ticked`
 * group beside it drew it word for word, and the captain's playtest of
 * 11 September 2026 took the written description off the row and put the
 * condition list in its place, so both went together. The catalogue in front of
 * them draws no sentence at all either, because a card there carries the
 * conditions themselves. What is left is the plant's own screen, from
 * 22 August 2026: a crop the gardener has already chosen reads `to plant` on its
 * own row, and this is what turns that promise into two dates.
 *
 * The fitting group carried it for one day in August and lost it again on the
 * argument that a row there could not be ticked; `plantListReason` holds the
 * whole of how that argument stopped being true and what the captain settled.
 *
 * That screen reads the engine's own held reason rather than working the window
 * out again, which is what kept the sentence identical to the shortlist's while
 * the shortlist still said it. See `held/spoken.ts`, which is where every held
 * sentence is written, and
 * `docs/design-requests/2026-09-12-a-shortlist-row-that-reads.md`, which records
 * what the row lost.
 *
 * @param opensOn - The day the sowing opens, already written as the day and month.
 * @param lastDay - The last day a sowing of it is taken this year, written the same way.
 * @returns The second sentence of the row's reason.
 */
export function notSownUntilLine(opensOn: string, lastDay: string): string {
  return `I will not sow it until ${opensOn}, and I will take no sowing after ${lastDay}.`;
}

/**
 * The whole reason on a shortlist row.
 *
 * Two sentences where the sowing is still ahead, which is the same shape the
 * plant-list card already draws on a row it has two things to say about:
 * "Ready in 60 to 80 days. Not on your shortlist only because radish already
 * covers the quick crop." The derived fact about the crop comes first and the
 * product's own judgement second.
 *
 * @param maturity - What `maturityClause` returned.
 * @param distinguishing - One of `DISTINGUISHING_CLAUSE`, or null.
 * @param sownWhen - What `notSownUntilLine` returned, or null where a sowing is open today.
 * @returns One sentence, or two where the sowing has not opened yet.
 */
export function shortlistReason(
  maturity: string,
  distinguishing: string | null,
  sownWhen: string | null,
): string {
  const reason = distinguishing === null ? `${maturity}.` : `${maturity}, and ${distinguishing}.`;
  return sownWhen === null ? reason : `${reason} ${sownWhen}`;
}

/**
 * Why a crop that suits this place is not on the shortlist.
 *
 * The card calls this "the sentence nobody writes and everybody needs", and it
 * is the harder of the two: on the shortlist the reason says why a crop is
 * there, here it says why it is not. Both come from the narrowing rule rather
 * than from a description of the plant.
 *
 * @param taken - The crop that took the place this one would have had.
 * @returns The row's reason.
 */
export function crowdedOutLine(taken: string): string {
  return `Not on your shortlist only because the ${taken} already covers this kind of crop.`;
}

/**
 * A left-off crop's own reason, which is the maturity clause and then the
 * left-off one.
 *
 * `scenario-plant-list.html` draws both halves in one row: "Ready in 60 to 80
 * days. Not on your shortlist only because radish already covers the quick
 * crop." The first half is the same clause the shortlist would have given the
 * crop, so a gardener reading it gets what the plant is before they get why it
 * is not on the short one.
 *
 * **And it says when the crop can be sown, which the captain settled on
 * 24 August 2026.** The sentence was first added here on 21 August against
 * finding 3 of MVP walkthrough 8, so that the row a gardener hunting for one
 * particular crop reads would carry the product's own judgement about the
 * calendar. Finding 2 of the ninth walkthrough took it back off the next day, on
 * the reading that this row was not a way to choose the crop: the fitting group
 * carried no tick, `PlantsBody` handed it no control at all, and cantaloupe and
 * watermelon, the two crops the date was added for, are on no shortlist in any
 * of the eight situations that walkthrough probed.
 *
 * The first half of that reading stopped being true later the same day, when the
 * captain gave the fitting group a control of its own, and every card of the
 * catalogue has carried one at every status since 11 September 2026; see
 * `CatalogueCard` in `screens/onboarding/crops.tsx`. Such a crop can be taken
 * now, so it is a crop a choice is made on, and a gardener choosing one is
 * entitled to the same two dates a gardener choosing off the shortlist gets.
 * Item 2 of `docs/design-requests/2026-08-21-a-fitting-crop-a-gardener-can-take.md`
 * is where the question was filed and where the answer is recorded.
 *
 * **A catalogue card carries no sentence at all**, since that same playtest, and
 * neither does the shortlist row this reason used to reach the gardener on:
 * `shortlistRows` in `chosen.ts` carries a crop the shortlist left off into the
 * one list, and every row of that list draws the condition marks rather than a
 * written reason. So nothing draws these words today, and
 * `docs/design-requests/2026-09-12-a-shortlist-row-that-reads.md` records the
 * loss.
 *
 * So the reason answers all three of the questions the gardener had about the
 * crop: it grows here, here is why it is not on the short list, and here is when
 * it would go in. The third is one sentence rather than a second wording of one,
 * because the shortlist's own row is built from the same `notSownUntilLine` off
 * the same `sowingOutlookFor` judgement.
 *
 * @param maturity - What `maturityClause` returned.
 * @param leftOff - Why the crop is not on the shortlist.
 * @param sownWhen - What `notSownUntilLine` returned, or null where a sowing is open today.
 * @returns The row's reason, in two sentences, or three where a sowing is still ahead.
 */
export function plantListReason(
  maturity: string,
  leftOff: string,
  sownWhen: string | null,
): string {
  const reason = `${maturity}. ${leftOff}`;
  return sownWhen === null ? reason : `${reason} ${sownWhen}`;
}

/** What each purpose says the bed is for, in the middle of a sentence. */
const BED_IS_FOR = { food: 'something to eat', flowers: 'flowers' } as const;

/**
 * Why a crop that grows here perfectly well is not on a list for this bed.
 *
 * **An extension to the design system, marked as one.** The plant-list card
 * writes two left-off reasons and this is not either of them, because the
 * curated set it was written against had nothing in it that a purpose would
 * exclude. A catalogue with flowers in it does, and telling a gardener who
 * asked for food that the marigold "came after" the radish would be a reason
 * that is not the reason. `both` and `trying_it` never reach this, because
 * neither excludes a category.
 *
 * @param purpose - What the gardener said the bed is for.
 * @returns The row's left-off clause.
 */
export function notWhatThisBedIsForLine(purpose: keyof typeof BED_IS_FOR): string {
  return `Left off because you said this bed is for ${BED_IS_FOR[purpose]}.`;
}

/**
 * The same sentence for a crop nothing crowded out, which simply ran off the end.
 *
 * @param size - How many rows the shortlist has at this time budget.
 * @returns The row's reason.
 */
export function shortlistFullLine(size: number): string {
  return `Left off because your week has room for ${countWord(size)}, and this one came after them.`;
}

/**
 * A crop that needs more warm days than the place gives it.
 *
 * Both numbers, which is what the plant-list card requires: "the constraint it
 * breaks, with both numbers, and the constraint drawn where it can be drawn".
 *
 * @param needs - `days_to_maturity.max` from the record.
 * @param has - `growing_season_days` from the climate cell.
 * @returns The row's reason.
 */
export function runsPastSeasonLine(needs: number, has: number): string {
  return `Runs past your season. It needs ${String(needs)} days of warmth and you have ${String(has)} before the first frost.`;
}

/**
 * A crop this place suits, whose year has run out.
 *
 * The same shape as the sentence above it and for the same reason: the
 * plant-list card requires "the constraint it breaks, with both numbers". The
 * two are different facts, though, and the difference is the whole of the
 * captain's decision of 13 August 2026. Running past the season is about the
 * place and reads the same in March. This is about today, and in March the same
 * crop is on the shortlist.
 *
 * @param needs - The crop's own span from sowing to picking, in days.
 * @param left - Days from today to the first frost this crop is planned against.
 * @returns The row's reason.
 */
export function tooLateThisYearLine(needs: number, left: number): string {
  return `Too late to start this year. It needs ${String(needs)} days from sowing and you have ${String(left)} before the first frost.`;
}

/**
 * A crop whose sowing window shut, and whose record gives it no later one.
 *
 * The third of the three, and the design system settled its words on 16 August
 * 2026. The two above are both about a crop the calendar could still take: one
 * says the place is too short for it and the other says the year has run down
 * past what it needs. This one is a fact about the record instead. The crop
 * would still ripen in the days that are left, and `sowing.late_sowing_habit`
 * says outright that no consulted source publishes a sowing this late for it,
 * so the product refuses one rather than dating it on arithmetic alone.
 *
 * Saying "Too late to start this year. It needs 110 days from sowing and you
 * have 129 before the first frost" there would read as a sum that does not add
 * up, because it does not: the season is long enough and the sowing is still
 * refused. So the sentence names the window instead, and says there is no second
 * sowing, which is the part a gardener would otherwise wait for.
 *
 * **The label is the card's, and "Too late to sow this year" is refused by
 * name.** `scenario-plant-list.html` states it as a rule: no two refusals may
 * open with the same words, and that label stood one row away from "Too late to
 * start this year" on a real list, differing by one verb in the middle. A
 * Minneapolis raised bed on 20 June 2027 draws cabbage, cantaloupe and
 * cauliflower next to each other, and start and sow are the same act to a
 * beginner, so the verb cannot carry the difference. "Past its sowing window"
 * names the thing that shut, and it is the only one of the three that speaks
 * about the crop rather than about the gardener's place or year. "No second
 * sowing" is the card's own phrase too, the negative of the lettuce row's "so a
 * second sowing still has time".
 *
 * @param shutDaysAgo - Days from the day the window closed to today.
 * @returns The row's reason.
 */
export function noSowingLeftLine(shutDaysAgo: number): string {
  return `Past its sowing window. It shut ${String(shutDaysAgo)} days ago and this crop has no second sowing.`;
}

/**
 * A crop that wants deeper soil than the space has.
 *
 * @param needs - `container_depth_min_cm`, already written in the gardener's units.
 * @param has - The container's own depth, in the same units.
 * @returns The row's reason.
 */
export function tooShallowForItLine(needs: string, has: string): string {
  return `Not deep enough. It wants ${needs} of soil and this one is ${has}.`;
}

/**
 * The same refusal where both figures are written the same way.
 *
 * A container depth is stated to the whole inch, because that is the precision a
 * source publishes one at and the precision a gardener has. So two depths that
 * really do differ can be written the same word, and the sentence above then
 * reads "it wants 12 in of soil and this one is 12 in", which argues with
 * itself. The gardener reads that as the product being broken rather than as a
 * fact about their bed, which is the one thing a refusal must never do.
 *
 * The requirement is stated once and the bed is described rather than measured
 * again. "Just short" is the whole of what is known and it is exactly true: the
 * two figures were written the same, so the shortfall is under one step of the
 * precision they were written at.
 *
 * @param needs - `container_depth_min_cm`, already written in the gardener's units.
 * @returns The row's reason.
 */
export function barelyTooShallowLine(needs: string): string {
  return `Not deep enough. It wants ${needs} of soil, and this one is just short of that.`;
}

/**
 * A crop that wants more sun than the space is reckoned to get.
 *
 * @param needs - `sun_hours_min` from the record.
 * @param has - The space's own estimate.
 * @returns The row's reason.
 */
export function notEnoughSunLine(needs: number, has: number): string {
  return `Not enough sun. It wants ${String(needs)} hours of sun a day and this one is reckoned at ${String(has)}.`;
}

/**
 * A crop that cannot be grown in the kind of container this space has.
 *
 * @param kind - What the container is called, in the gardener's words.
 * @returns The row's reason.
 */
export function wrongContainerLine(kind: string): string {
  return `Wrong container. It cannot be grown in ${kind}.`;
}

/**
 * A crop that cannot be grown in what the gardener said is in their containers.
 *
 * The seventh refusal about the place and the newest, and the design system's
 * cards are silent on it, so the wording is settled here and staged in
 * `docs/design-requests/2026-09-11-a-catalogue-of-every-plant.md`.
 *
 * **It is raised only where the gardener has answered**, so it is never the
 * product guessing at a bag of compost it has not been told about. Setting up
 * does not ask what is in the bed at all, so the row it speaks for is a
 * container answered from the Garden tab's own settings, which is the one place
 * `containers.growing_medium` is ever written.
 *
 * **It names what is in the container and not what the crop wants**, which is
 * where it parts from every calendar refusal beside it. The record's own
 * `medium.media` is an allow-list of several fills rather than one figure, so
 * "it wants X and you have Y" would have to pick one of them to name, and the
 * crop schema is explicit that the list is the answer: a crop grows in any of
 * them. What the gardener can act on is the container they already have.
 *
 * **It opens on words no other refusal opens on**, which is the plant-list
 * card's own rule. "Wrong container" is the nearest row and is a claim about
 * what the container is rather than about what is in it, and the two are two
 * questions the product has always kept apart.
 *
 * @param kind - What the containers are called, in the gardener's words.
 * @returns The row's reason.
 */
export function wrongFillLine(kind: string): string {
  return `Wrong fill. It does not grow in what you have said is in ${kind}.`;
}

/**
 * A crop that cannot be grown indoors, in a space that is indoors.
 *
 * @returns The row's reason.
 */
export function notIndoorsLine(): string {
  return 'It needs to be outside. Nothing indoors gives it the light it wants.';
}

/**
 * A crop whose record states no way of starting it that this space could take.
 *
 * The fifth refusal about the place, and the design system's cards are silent
 * on it, so the wording is settled here and named in the pull request that made
 * it. `data/enums/propagation_method.yaml` defines `direct_sow` as seed straight
 * into its final position, and `ruleSowDirect` refuses one where the space holds
 * no final position, so a record that states nothing else has no way onto a
 * windowsill.
 *
 * **A greenhouse stopped reaching this row on 20 August 2026**, when the
 * enumeration widened to say that a bed under glass is a final position too. A
 * dwelling is the only place left that reaches it, and the sentence stays true
 * of one: a windowsill is under cover. It waits on a crop rather than being
 * dead, because the fourteen records that state nothing but a direct sowing all
 * answer `indoor_viable: 'no'` and are refused one row earlier; the crop this
 * speaks for is the microgreen or the chive the enumeration reserves
 * `indoor_viable: 'yes'` for.
 *
 * **It opens on words no other refusal opens on**, which is the plant-list
 * card's own rule: no two refusals may open the same way, because a gardener
 * reads two of them a row apart. "It needs to be outside" is one row away and is
 * a different claim, about light rather than about how the seed goes in, so the
 * two sentences may not be merged either.
 *
 * @returns The row's reason.
 */
export function sownOutdoorsOnlyLine(): string {
  return 'Sown outdoors only. The seed goes straight into the ground where it grows, and this space is under cover.';
}

/**
 * A crop the product raises under cover and could never carry into the ground.
 *
 * The sixth refusal about the place, and like the fifth the design system's
 * cards are silent on it, so the wording is settled here and named in the pull
 * request that made it. Sowing under cover is a promise: the card says "These
 * go outside in about 9 weeks" and means it. Where a curated figure the move
 * itself rests on is marked low, the product cannot make that move, so it must
 * not make the promise either. Finding 3 of MVP walkthrough 7 is what the
 * silence cost: a sweet pepper sown on 1 March, five cards, and nothing at all
 * after 30 March.
 *
 * **It names no number, and that is the honest shape of it.** The three
 * calendar refusals state both figures because both are known. This one is the
 * product declining to guess, so there is no second figure to set beside a
 * first, and inventing one would be the fault the refusal exists to report.
 *
 * **It opens on words no other refusal opens on**, which is the plant-list
 * card's own rule. "Sown outdoors only" is the nearest row and is the opposite
 * claim, about a crop that has no tray rather than one that cannot leave it.
 *
 * @returns The row's reason.
 */
export function neverReachesTheGroundLine(): string {
  return 'No way to plant it out. It has to be started under cover and moved outside, and I have nothing I would stand behind on how to make that move.';
}

/**
 * A crop under cover was the only route to, on a day that route has shut.
 *
 * The calendar's third sentence and the one the space asks for. In a space that
 * is not outdoors, sowing under cover is the whole of what the product can
 * offer, so neither of the two sentences an outdoor bed uses is true here:
 * "no second sowing" is a claim about the record, which may well state a late
 * outdoor sowing this space could never take, and "too late to start this year"
 * counts a season down that was never the constraint.
 *
 * @param shutDaysAgo - How long ago the window under cover closed, in days.
 * @returns The row's reason.
 */
export function underCoverWindowShutLine(shutDaysAgo: number): string {
  return `Its window under cover has shut. That is the only way to start it here, and it closed ${String(shutDaysAgo)} days ago.`;
}

/**
 * A crop whose own sowing figures the product will not stand behind.
 *
 * The eighth refusal and the second of the two that are statements about the
 * product rather than about the garden, which is what it shares with
 * `neverReachesTheGroundLine` and nothing else here. A crop whose sowing fields
 * are curated low confidence has no window anybody could name and no sowing job
 * any rule could ever release, because a field marked low blocks every task
 * built from it.
 *
 * **It exists because the catalogue lists every plant there is.** Until the
 * catalogue was drawn, such a crop was dropped from every list the product
 * offered and nothing anywhere said why, which is the silence `speakableIn`
 * still keeps on the shortlist. A screen that promises every plant cannot keep
 * that silence, so the row carries a cross and this sentence.
 *
 * **It names no number for the reason the sixth refusal names none**, which is
 * that the product is declining to guess and a figure set beside that would be
 * the guess it is declining to make.
 *
 * **It opens on words no other refusal opens on.** The three calendar refusals
 * each open on a window that really shut, and this one opens on there being no
 * window to speak of.
 *
 * @returns The row's reason.
 */
export function noSowingToStandBehindLine(): string {
  return 'No sowing time I would stand behind. Nothing I have read about this one is firm enough to plan a sowing from.';
}

/* ---------------------------------------------------------------------------
 * What each container is called, in the two forms this flow needs
 * ------------------------------------------------------------------------ */

/**
 * The four choices question one offers, in the card's own words.
 *
 * `scenario-four-questions.html` draws exactly these four for an outdoor space:
 * "A bed in the ground", "A raised bed", "Pots or containers", "A grow bag".
 * They are the choice labels and nothing else reads them.
 */
export const CONTAINER_CHOICE_LABEL = {
  ground: 'A bed in the ground',
  raised_bed: 'A raised bed',
  pot: 'Pots or containers',
  grow_bag: 'A grow bag',
  windowsill_tray: 'A tray on the windowsill',
  plastic_container: 'A plastic container',
} as const;

/**
 * What several of them are called, which is what the read-back and the space's
 * own name are built from.
 *
 * `CONTAINER_KIND_NAMES` in `@trellis/domain` carries the singular with its
 * article, because a task sentence needs one. A heading counts them, so it
 * needs the plural without one, and the two forms cannot be derived from each
 * other: "open ground" has no article and "a windowsill tray" does.
 */
export const CONTAINER_PLURAL = {
  ground: 'beds in the ground',
  raised_bed: 'raised beds',
  pot: 'pots',
  grow_bag: 'grow bags',
  windowsill_tray: 'windowsill trays',
  plastic_container: 'plastic containers',
} as const;

/**
 * The category word, for a count asked before anybody has said what is being
 * counted.
 *
 * The same two words `containersNamed` in `@trellis/domain` writes for a space
 * whose containers are not all one kind, because it is the same absence: the
 * product knows how many there are and not what they are.
 *
 * The plural is `SOME_CONTAINERS` rather than `CONTAINERS`, because a bed's own
 * settings name a row `Containers` and one export name cannot be both: this one
 * is a noun inside a counted phrase and is lowercase for it, and that one is a
 * row's own name.
 */
export const A_CONTAINER = 'container';
export const SOME_CONTAINERS = 'containers';

/** The same, for the one case where there is only one of them. */
export const CONTAINER_SINGULAR = {
  ground: 'bed in the ground',
  raised_bed: 'raised bed',
  pot: 'pot',
  grow_bag: 'grow bag',
  windowsill_tray: 'windowsill tray',
  plastic_container: 'plastic container',
} as const;

/* ---------------------------------------------------------------------------
 * The words the banded answers are read in
 * ------------------------------------------------------------------------ */

/** What an open bottom end is called on a length or a depth band. */
export const UNDER = 'Under';

/** What an open top end is called on a length band. */
export const LONGER_THAN = 'Longer than';

/** What an open top end is called on a width band. */
export const WIDER_THAN = 'Wider than';

/** What an open top end is called on a depth band. */
export const DEEPER_THAN = 'Deeper than';

/** What sits between the two ends of a band. */
export const BAND_JOINER = 'to';

/* ---------------------------------------------------------------------------
 * The answers to question three, which is how much sun the bed gets
 * ------------------------------------------------------------------------ */

/**
 * The line under question three.
 *
 * **An extension to the design system, marked as one.** No card draws this
 * question at all: `scenario-onboarding.html` had the product assume the figure
 * and promise to correct it, and nothing ever did. The captain settled on 25
 * August 2026 that it is asked instead, so every word here is written locally
 * and staged in `docs/design-requests/2026-08-25-how-much-sun-does-it-get.md`.
 *
 * The question's own title is `garden/copy.ts`'s `SUN`, for the reason `Length`
 * and `Width` are that file's above: the bed's own settings carry a row headed
 * `Sun` that opens this very question, so the word has one home and this flow
 * reads it from there.
 *
 * The line itself is the same reassurance the two size questions carry, in the
 * same voice: a gardener cannot time the sun with a watch and is not being asked
 * to. It says outright that the last answer is a real one, because a vague band
 * offered without that reads as the answer for somebody who is giving up.
 */
export const NEAR_ENOUGH_ON_A_BRIGHT_DAY =
  'Near enough on a bright day. If you have not watched it, say so and I will plan for the middle.';

/**
 * The five answers, in the order they are offered.
 *
 * Each figure is `SUN_BOUNDARY`'s own rather than typed here, so the words a
 * gardener reads and the ranges the plan uses are one fact. The vague answer is
 * last, where every other vocabulary in this flow puts `not_sure`, and it says
 * what it will do rather than only what it does not know.
 */
export const SUN_HOURS_LABEL: Readonly<Record<SunHoursAnswer, string>> = {
  under_4h: `Less than ${String(SUN_BOUNDARY.few)} hours`,
  '4h_to_6h': `${String(SUN_BOUNDARY.few)} to ${String(SUN_BOUNDARY.most)} hours`,
  '6h_to_8h': `${String(SUN_BOUNDARY.most)} to ${String(SUN_BOUNDARY.all)} hours`,
  over_8h: `${String(SUN_BOUNDARY.all)} hours or more`,
  not_sure: 'I have not watched it',
};

/* ---------------------------------------------------------------------------
 * The answers to questions four and five
 * ------------------------------------------------------------------------ */

export const BESIDE_LABEL = {
  open: 'Nothing, it is open on all sides',
  one_side: 'Something on one side',
  two_or_more: 'Something on two or more sides',
  not_sure: 'I am not sure',
} as const;

export const ABOVE_LABEL = {
  open_sky: 'Open sky',
  tree: 'Under a tree',
  roof: 'Under a roof or balcony',
  one_end: 'Partly, at one end',
} as const;

/* ---------------------------------------------------------------------------
 * What a bearing is called, on the two surfaces that still say one
 * ------------------------------------------------------------------------ */

/**
 * A bearing in words.
 *
 * Nothing asks for one since the captain's playtest of 5 September 2026: the
 * compass was step 4 of setting up and `aspect_degrees` is optional, so a bed
 * described from now on carries none. What is left are the two surfaces that
 * read a bearing a garden already holds, which is the bed's own settings and
 * the line a space states about itself, and both of those are read-only. So the
 * words stay and the compass's own letters and its four judgement sentences go
 * with the screen that said them.
 *
 * **What that costs is named rather than worked around.** The aspect row on a
 * bed's settings is read-only by the captain's ruling of 24 August 2026, so a
 * bed described after this reads *Not sure which way* for good.
 * `docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md` stages it.
 */
export const BEARING_NAME = {
  north: 'North facing',
  east: 'East facing',
  south: 'South facing',
  west: 'West facing',
  not_sure: 'Not sure which way',
} as const;

/**
 * The same bearing as one bare word, which is how a space states its aspect.
 *
 * `garden-plot.html` draws the app bar's own meta line as `Outdoors · two raised
 * beds · south · 6 h sun`, so the aspect stands there as the word on its own
 * rather than as either of the two clauses below it. `not_sure` has no entry,
 * because a gardener who did not say which way their space faces has said
 * nothing for that line to carry.
 */
export const BEARING_WORD = {
  north: 'north',
  east: 'east',
  south: 'south',
  west: 'west',
} as const;

/* ---------------------------------------------------------------------------
 * The greenhouse, which is part of answering where rather than a fifth question
 * ------------------------------------------------------------------------ */

/**
 * The one thing a greenhouse is asked about, and the words the six kinds are
 * offered in.
 *
 * **An extension to the design system, marked as one.** No card draws this
 * screen, and the two cards that touch it pull in opposite directions.
 * `scenario-four-questions.html` is absolute that step 3 asks four questions
 * and never a fifth, and it puts the greenhouse branch inside those four:
 * questions one and two unchanged, question three becomes whether it is shaded
 * from outside, question four is not asked because a greenhouse is by
 * definition covered. `greenhouseProfileSchema` refuses to create a greenhouse
 * space without a profile, and `greenhouse_structure` is the one field of that
 * profile with no value meaning "nothing".
 *
 * So it is asked at step 2, where the gardener is already saying where they
 * will grow, and what kind of greenhouse it is is part of that answer. It is
 * still not one of step 3's own questions, whatever their count has since
 * become. The other four profile fields are not asked at all and take
 * the value that claims nothing: see `space.ts`, which says what each one is
 * and why claiming nothing is the safe direction.
 *
 * Every label is that value's own rationale in
 * `data/enums/greenhouse_structure.yaml`, said in the gardener's words rather
 * than the schema's, which is the same source `CONTAINER_KIND_NAMES` and
 * `GROWING_MEDIUM_NAMES` take their words from.
 */
export const GREENHOUSE_STRUCTURE_QUESTION = 'What kind of greenhouse is it?';
export const GREENHOUSE_STRUCTURE_BODY =
  'How it is built decides how fast it warms up and how much of that heat it keeps overnight.';

/** The six kinds, each said in the gardener's words rather than the schema's. */
export const GREENHOUSE_STRUCTURE_LABEL = {
  freestanding_glass: 'Glass, standing on its own',
  freestanding_polycarbonate: 'Plastic sheet, standing on its own',
  polytunnel: 'A polytunnel',
  lean_to: 'Built against a house wall',
  cold_frame: 'A cold frame with a lid',
  window_greenhouse: 'A small box on a window',
} as const;

export const SHADED_FROM_OUTSIDE = 'Is anything shading it from outside?';
export const SHADED_FROM_OUTSIDE_BODY =
  'A wall, a fence or a tree outside the glass takes hours off the day inside it.';

/* ---------------------------------------------------------------------------
 * The last step of adding a space: what to call it
 * ------------------------------------------------------------------------ */

/**
 * The word this question uses for a space, which is the space itself.
 *
 * A container's noun is its own kind, out of `@trellis/domain`. This is the one
 * of the two the enumeration has no word for, because a space is not a kind of
 * anything.
 */
export const SPACE_NOUN = 'space';

/**
 * What a screen asks when it wants a name for one thing.
 *
 * `component-inputs.html`'s own words, and it is the question behind both of the
 * two free text fields in the whole product: "the name of a garden space, and
 * the name of a city if location is entered by hand". `garden-plot.html` says
 * why it is a step in this flow: "with one space a name is a label; with two it
 * is how the gardener tells their spaces apart in the carousel and how tasks say
 * where to go".
 *
 * A builder rather than one constant, because the naming card asks the same
 * question about a container with the noun swapped, "so the two screens ask one
 * question in one voice". It is declared here, beside the flow that asks it
 * first, in the way the four purpose answers are; see `garden/purpose.ts`.
 *
 * @param noun - What the thing is: a space, or a container's own kind.
 * @returns The question.
 */
export function askWhatYouCall(noun: string): string {
  return `What do you call this ${noun}?`;
}

/** The one question the second flow asks that the first does not. */
export const WHAT_DO_YOU_CALL_THIS_SPACE = askWhatYouCall(SPACE_NOUN);

/**
 * The control that ends the flow.
 *
 * `garden-plot.html` owns this string, in its table of the three strings the
 * add-a-space flow needs that no card wrote. It was raised there on 13 August
 * 2026 and settled the same day. The card that opens the flow is
 * `Add a space`, and no card wrote the one that closes it, so the word is
 * built from the system's own vocabulary rather than written fresh: `this` is
 * the word that card keeps on every surface that speaks about one particular
 * space, which is why the purpose question is *What is this bed for?* and the
 * row above it is *This space*.
 */
export const ADD_THIS_SPACE = 'Add this space';

/**
 * The same control while the space is being written and the plan rebuilt.
 *
 * `garden-plot.html` owns this string too, settled beside `ADD_THIS_SPACE` on
 * 13 August 2026. The label is the state, which is the rule every other working
 * control in this flow is built on: `FINDING_YOU` and `LOOKING` are the same
 * shape, `component-states.html` gives this product no spinner to reach for,
 * and `component-controls.html` has a control mid-act draw its working state
 * rather than grey out.
 */
export const ADDING_THIS_SPACE = 'Adding it...';

/**
 * The same control while the planting is written and the plan rebuilt.
 *
 * `ADDING_THIS_SPACE`'s own turn applied to this flow's verb, settled in the
 * same breath. The label is the state, and the control never becomes a spinner.
 */
export const PLANTING_IT = 'Planting it...';

/**
 * What the day says on the morning a new space rebuilt the plan.
 *
 * `garden-plot.html` owns this wording. It exists because of the decision of
 * 12 August 2026, that adding a space re-plans from today across every space
 * under the one shared weekly budget, and that the gardener has to be told
 * their plan moved rather than have it quietly rewritten. No card had written
 * that sentence, because no card had that decision in front of it, so the card
 * raised it as a proposal on 13 August 2026 and the captain took it as written
 * on 14 August 2026. It is the system's wording now rather than a local
 * extension, and the app draws this sentence and no other.
 *
 * It is built to the rules the system already states. `voice-rules.html` gives
 * the agent *I* for what it decided, puts the action first and the reason
 * behind it, and requires a number rather than an adjective;
 * `voice-confirmation.html` calls a
 * visible consequence "the only reason anybody answers the second question".
 * The second sentence is the reason, and it is the budget rule in the
 * gardener's own terms rather than a restatement of the first.
 *
 * The noun is a counted slot as of 17 August 2026, settled by the captain on
 * `scenario-add-planting.html`. Adding a plant rebuilds the plan for exactly the
 * reason adding a space does, so it is the same event and the same sentence:
 * "One word moves. Same hue, same mark, same absence of an action, same once and
 * then never." Three answers were weighed and this is the one taken, over saying
 * nothing for a plant, which the decision of 12 August 2026 rules out, and over
 * a second sentence written for plants, which is two wordings of one settled
 * line. It counts the way the jobs do, so a gardener who ticked two crops in one
 * pass reads "your new plants".
 *
 * @param moved - How many jobs already promised changed day or window.
 * @param added - What the gardener had just added, and how many of them.
 * @returns The line on the quiet strip.
 */
export function planMovedLine(moved: number, added: WireReplanAdded): string {
  const jobs = moved === 1 ? 'one job' : `${countWord(moved)} jobs`;
  const thing = added.count === 1 ? ADDED_NOUN[added.noun] : `${ADDED_NOUN[added.noun]}s`;
  return `I have moved ${jobs} to fit your new ${thing} in. Your week is shared across the whole garden.`;
}

/** The one word the sentence moves, which is the thing the gardener added. */
const ADDED_NOUN: Readonly<Record<WireReplanAdded['noun'], string>> = {
  space: 'space',
  plant: 'plant',
};

/* ---------------------------------------------------------------------------
 * What stays as you set it
 * ------------------------------------------------------------------------ */

/**
 * The band on each screen that asks a fixed question.
 *
 * The whole of what setting up says about the three answers that cannot be
 * changed, since the captain's playtest of 5 September 2026 took the preface
 * screen that used to say the rest of it out. It is one line at the moment the
 * answer is given, which is where the telling does the most and costs the
 * least; `onboarding/what-is-fixed.ts` carries the reasoning and the design
 * request the dropped screen is staged in.
 */
export const THIS_ONE_STAYS = 'This one stays as you set it.';

/* ---------------------------------------------------------------------------
 * How a crop is started, which is asked once per crop that has a choice
 * ------------------------------------------------------------------------ */

/**
 * Every word the route question says.
 *
 * **An extension to the design system, marked as one.** No card draws this
 * question at all: `scenario-plant-list.html` ends at the tick and
 * `scenario-add-planting.html` says only the crop is asked, both of them written
 * when how a crop is started was worked out rather than asked. The captain
 * settled on 25 August 2026 that it is recommended and then answered, so the
 * screen exists and every string on it is written here and staged in
 * `docs/design-requests/2026-08-25-how-a-crop-is-started.md`.
 *
 * **The voice picks the pronoun**, exactly as `notSownUntilLine` does.
 * `voice-rules.html` gives "I" to what the agent decided, and the recommendation
 * is the agent's own judgement about this crop in this place on this day. What
 * follows it is the gardener's, so the controls are imperative.
 */

/**
 * The question itself, which names the crop it is about.
 *
 * A builder rather than a constant, in the shape `askWhatYouCall` already takes,
 * because the screen is drawn once per crop and the crop is the whole of what
 * distinguishes one of them from the next.
 *
 * @param crop - The crop's common name, as the catalogue writes it.
 * @returns The question.
 */
export function howShouldIStartIt(crop: string): string {
  return `How should I start the ${crop}?`;
}

/**
 * What each route is called on the control that takes it.
 *
 * The plainest true words for each, and deliberately not the enumeration's:
 * `sow_indoor_transplant` and `direct_sow` are what a curator writes, and a tray
 * and the bed itself are what a gardener sees. Where it will grow rather than
 * the bed, because the container may be a pot or a bag and the phrase has to be
 * true of all three.
 */
export const STARTING_ROUTE_LABEL = {
  under_cover: 'Start it in a tray',
  where_it_grows: 'Sow it where it will grow',
  bought_plants: 'Buy it as a young plant',
} as const;

/** The same three as a clause, so the recommendation can say what it would do. */
const STARTING_ROUTE_CLAUSE = {
  under_cover: 'start it in a tray',
  where_it_grows: 'sow it where it will grow',
  bought_plants: 'buy it as a young plant',
} as const;

/** What each route is, in one line, for a route the product could not plan. */
export const STARTING_ROUTE_MEANING = {
  under_cover:
    'Sown in a tray somewhere sheltered, hardened off over a fortnight, then planted out.',
  where_it_grows: 'Sown straight into the bed, pot or bag it will grow in.',
  bought_plants: 'A young plant somebody else raised, brought home and planted out.',
} as const;

/**
 * The first sentence of the recommendation, which says what the product would do.
 *
 * @param clause - The route's own clause, out of the table above.
 * @returns The sentence.
 */
function iWould(clause: string): string {
  return `I would ${clause}.`;
}

/**
 * What the product would do about this crop.
 *
 * @param route - The route it recommends.
 * @returns The sentence.
 */
export function iWouldStartIt(route: keyof typeof STARTING_ROUTE_CLAUSE): string {
  return iWould(STARTING_ROUTE_CLAUSE[route]);
}

/**
 * Why the recommended route starts the crop sooner than the other sowing.
 *
 * Both days rather than one, for the reason `notSownUntilLine` names both ends
 * of a window: the gap is the whole of the argument, and a gardener told only
 * the near day cannot see how big it is.
 *
 * @param on - The day the recommended route starts, written as the day and month.
 * @param instead - The day the other one would, written the same way.
 * @returns The sentence.
 */
export function thatStartsItSooner(on: string, instead: string): string {
  return `That gets it going on ${on} rather than ${instead}.`;
}

/** Why the shorter road wins where the calendar says nothing. */
export const BOTH_START_ON_THE_SAME_DAY =
  'Both start on the same day, and this way is one job rather than three.';

/** Why there is a recommendation at all where one sowing can be planned. */
export const THE_ONLY_SOWING_IT_TAKES = 'It is the only sowing this crop takes here.';

/**
 * Why plants are the way in, where the last sowing of the year has a date on it.
 *
 * @param on - The day the last sowing closed, written as the day and month.
 * @returns The sentence.
 */
export function noSowingLeftAfter(on: string): string {
  return `There is no sowing of it left here this year; the last one closed on ${on}.`;
}

/** The same, where every sowing was out of reach for a reason with no date on it. */
export const NO_SOWING_LEFT_AT_ALL = 'There is no sowing of it left here this year.';

/**
 * The one thing today's forecast says about starting a crop.
 *
 * Drawn wherever the crop could be sown where it will grow and the ground is not
 * warm enough for it today, whichever route the product recommends, because it
 * is a fact about that route rather than about the recommendation.
 * `sowDirectHold` is what really holds the seed and this is what it would say,
 * so a gardener choosing that route is told before they choose rather than
 * finding a card that never arrives.
 */
export const THE_GROUND_IS_NOT_WARM_ENOUGH_YET =
  'The ground is not warm enough for it today, so I would hold the seed until it is.';

/** Why each route the product could not plan is not on offer. */
export const STARTING_ROUTE_REFUSED = {
  not_a_way_this_crop_starts: 'This is not how this crop is grown.',
  figures_are_missing: 'I do not know enough about this crop to plan it that way.',
  window_has_shut: 'The last day for it here this year has gone.',
  no_final_position_here: 'Nothing here is somewhere it could grow to full size.',
  never_reaches_the_ground: 'I have no way to get it from a tray into the ground here.',
  no_plants_to_buy: 'I cannot work out when the plants would need to be home.',
} as const;

/**
 * The line under the answers.
 *
 * The captain's section 8 said in the gardener's own words: the product suggests
 * and never gates, so a route the gardener takes against the recommendation is
 * planned the whole way through rather than tolerated.
 */
export const WHICHEVER_YOU_PICK =
  'This is my suggestion. Whichever you pick, I will plan the whole way through it.';

/**
 * What the route question says when it has no crop to ask about.
 *
 * Reachable only through a garden carrying a slug no curated record answers to,
 * which nothing a gardener can do produces: the ticks come off the catalogue.
 * It is written all the same, because the rule setting up already keeps is that
 * a screen with nothing to draw states the absence rather than rendering
 * nothing under a working progress bar and a working way forward.
 *
 * The way out is a step back to the shortlist, where the crop can be unticked,
 * so the control is `CHANGE_SOMETHING` rather than a fourth verb.
 */
export const NO_RECORD_FOR_THAT_CROP_HEADING = 'I have lost track of that crop';
export const NO_RECORD_FOR_THAT_CROP_SENTENCE =
  'I do not have a record for one of the crops on your list, so I cannot say how to start it.';
