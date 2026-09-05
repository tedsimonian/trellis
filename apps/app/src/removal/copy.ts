import type { RemovalKind } from './ask';

/**
 * Every word the screen that stands before something goes says.
 *
 * All nine strings are `component-confirm-destructive.html`'s own, approved by
 * the captain on 24 August 2026, and they are transcribed here rather than
 * reworded. Two of them carry the reasoning that is easiest to undo by
 * accident, so it is written beside them.
 *
 * The file is in the gardener-prose gate in `eslint.config.mjs` beside the other
 * copy modules, because everything in it is read by somebody standing in a
 * garden.
 */

/** What the account is called in the two sentences that have to name it. */
export const ACCOUNT_NAME = 'Your account';

/** The heading on the ruled block. */
export const BLOCK_HEADING = 'What goes with it';

/**
 * The left column of the block, one name per row.
 *
 * Plain words for what is being counted, and the two plant rows are deliberately
 * not the same string: the account counts *Plants*, because the sentence is
 * about everything a gardener has, and a space and a container count *Plants
 * standing in them*, because what is being weighed is what is in that one place.
 */
export const ROW_NAME = {
  spaces: 'Garden spaces',
  plants: 'Plants',
  entries: 'Diary entries',
  containers: 'Containers',
  standing: 'Plants standing in them',
  jobs: 'Jobs still planned',
  sown: 'Sown',
} as const;

/**
 * The ask, at `actionTitle`.
 *
 * **Delete for a place, take out for a thing in it.** Two verbs and not one,
 * because a gardener uses two: a bed and an account are records and are deleted
 * from the app, and a plant and a pot are taken out, which is what happens in
 * the garden. Nobody deletes a radish.
 */
export const ASK_BY_KIND: Readonly<Record<RemovalKind, (name: string) => string>> = {
  account: () => 'Delete your account?',
  space: (name) => `Delete ${name}?`,
  container: (name) => `Take out ${name}?`,
  planting: (name) => `Take out the ${name}?`,
};

/**
 * The last line of the block on the three callers that keep something.
 *
 * **This is the one line here that must not be softened or dropped.** It is the
 * captain's storage decision of 24 August 2026 stated as a fact about the
 * gardener's own book: when a season ends the diary is kept and the plan days
 * are trimmed. It is true because nothing but the account is ever really
 * deleted, which is what `0037_before_something_is_gone.sql` is built around,
 * and it is what makes the rest of the screen survivable.
 */
export const PLACE_CLOSING = 'Your diary keeps everything that happened there.';

/** The same sentence where the caller is one plant rather than a place. */
export const PLANT_CLOSING = 'Your diary keeps everything that happened to it.';

/**
 * The last line on the account, which is the opposite of the other three.
 *
 * Everything goes, the diary with it. It says **no way to undo** and it says
 * **all of it**, which are the two things the captain asked for by name, and it
 * says them in the agent's own first person rather than as a warning notice.
 * *No way to undo* rather than *irreversible*, and *get any of it back* rather
 * than *cannot be restored*. It is 106 characters against
 * `renderRule.cardBodyMaxChars` at 140.
 */
export const ACCOUNT_CLOSING =
  'Every one of them, and the account itself. There is no way to undo this and no way for me to get any of it back.';

/**
 * The two controls, per caller.
 *
 * The act names what will happen rather than the screen, which is the rule for
 * every label in this product: *Confirm* and *Yes* are refused for the reason
 * *Save* is refused elsewhere, because neither says what it does. The way back
 * names what stays rather than what the screen was doing, so it reads as an
 * answer to the ask; *Cancel* is a word about a window and this system has none.
 *
 * The label becomes the state while the write is in the air, which is what
 * *Adding it...* and *Calling it that...* already do.
 */
export const WORDS_BY_KIND: Readonly<
  Record<RemovalKind, { readonly act: string; readonly working: string; readonly wayBack: string }>
> = {
  account: { act: 'Delete my account', working: 'Deleting it...', wayBack: 'Keep my account' },
  space: { act: 'Delete this space', working: 'Deleting it...', wayBack: 'Keep it' },
  // Them, because a container record stands for however many of that thing the
  // gardener described, and three grow bags are what one row names.
  container: { act: 'Take it out', working: 'Taking it out...', wayBack: 'Keep them' },
  planting: { act: 'Take it out', working: 'Taking it out...', wayBack: 'Keep it' },
};

/**
 * What the field above the act asks for, where a caller asks for a typed name.
 *
 * **The phrase is passed in rather than written here**, because it is the act
 * control's own label and the gardener is being asked to type the words on the
 * button under the field. Written twice, the two could come apart, and the field
 * would then ask for something no control on the screen names.
 *
 * It says why it is there as well as what to do, because a field that only said
 * what to type would read as an obstacle rather than as the second lock the
 * captain asked for on 3 September 2026: "This is to double make sure that
 * account isn't deleted by accident."
 *
 * **The phrase closes the sentence, and that is load bearing rather than a turn
 * of phrase.** The label is drawn as the instruction on one line and the phrase
 * on its own line under it, which is GitHub's own delete-repository shape and
 * what the captain asked for on 5 September 2026: ink alone separates the two
 * runs by 1.70:1 in the dark palette, so position carries the hierarchy that ink
 * cannot. A sentence that held the phrase in the middle would draw the words
 * after it on a third line, so the words before it end on the colon that points
 * at the line below. `removal/typed-label.ts` derives those lines and
 * `typed-label.test.ts` holds this sentence to closing on the phrase.
 *
 * A local extension. `component-confirm-destructive.html` says in as many words
 * that this screen has no typed name, so the field, its label and the shut act
 * control are all staged in
 * `docs/design-requests/2026-08-24-taking-something-out.md`.
 *
 * @param phrase - The words that have to be typed.
 * @returns The label.
 */
export function typeToBeSure(phrase: string): string {
  return `Type these words to be sure: ${phrase}`;
}

/**
 * The failure card's heading.
 *
 * `component-states.html`'s *I could not save that* in this screen's verb, and
 * one string for all four callers rather than one per verb, because that is what
 * the design system publishes.
 */
export const COULD_NOT = 'I could not delete that';

/**
 * The body under it: what I could not do, and that the thing is still there.
 *
 * **This is the one screen where a failure is good news**, and the sentence says
 * so by naming the thing and saying it is exactly as it was. No code reaches the
 * surface; the reason goes to the log.
 *
 * @param name - What the thing is called.
 * @returns The sentence.
 */
export function stillHereSentence(name: string): string {
  return `${name} is still here, exactly as it was. Try again when you have signal.`;
}

/**
 * What the sign-in screen says where the account went and the sign-in identity
 * did not.
 *
 * **It is said on the screen the gardener lands on, because by then this one has
 * gone.** The act finishes either way: the account no longer exists, so the
 * session is ended and this handset is let go of, and the confirmation screen is
 * replaced by the sign-in screen before anybody could read a word on it. That is
 * the hole `component-sign-out.html` names in a `rule no` and the same route
 * `performSignOut` already carries its own note along; see
 * `apps/app/src/sign-in/landing-note.ts`.
 *
 * **It offers no press, and that is the whole point of it.** It said *press
 * again to finish it* until 3 September 2026, and on every build made before
 * the engine address reached the build environments that press could not work:
 * the call answered without a request leaving the phone, so pressing again
 * answered the same way for as long as anybody was willing to press. The
 * captain met exactly that. What is left to say is a fact rather than an offer.
 *
 * **It must not read as reassurance.** The other failure on this screen is good
 * news and this one is not, so the sentence says what has gone first and what is
 * still here second.
 *
 * A local extension. The confirmation card publishes one failure and no landing
 * note at all, and the sign-in card draws its band on the returning variant
 * alone; all three are staged in
 * `docs/design-requests/2026-08-25-deleting-an-account-takes-the-sign-in-too.md`.
 */
export const SIGN_IN_STAYED =
  'Everything in your account has gone and none of it comes back. Your sign-in is still here, and I could not take it away.';

/**
 * The row on the account screen that opens this, and the line under it.
 *
 * A proposal to `component-sign-out.html`, which owns that screen and is open to
 * growing; the confirmation card draws it as a fragment rather than settling it.
 * The second line is what makes the row safe to sit in a list of settings: a
 * gardener reading the row alone would have to open it to learn what it costs.
 * The counts are deliberately not on it, because a row that counted would be a
 * row whose words changed every time a plant was sown.
 */
export const DELETE_ACCOUNT_ROW = {
  label: 'Delete my account',
  under: 'Everything goes, and none of it comes back',
} as const;

/** The same row at the foot of a space, under the heading its name already sits under. */
export const DELETE_SPACE_ROW = {
  label: 'Delete this space',
  under: 'The plants and the jobs go with it',
} as const;

/**
 * What the screen says where the season no longer holds the thing it was opened
 * about.
 *
 * A race rather than a fault: the confirmation is pushed over a tab that goes on
 * rebuilding its own garden behind it, and the same bed can be archived on
 * another handset while this screen is open. Saying so is the pushed-screen rule
 * `missing-answer.ts` already keeps, and the control sits inside the card for
 * the reason `GardenOutOfReachScreen` puts its own there: there is no bar over
 * this route and no other control on it.
 *
 * The hue is the rest one rather than the rust, on the reasoning
 * `timeline-task-detail.html` settled for the day moving on from a job: nothing
 * has failed here and nothing of the gardener's has been lost, the thing they
 * came to take out is simply already out.
 *
 * All three are local extensions marked as such and staged in
 * `docs/design-requests/2026-08-24-taking-something-out.md`; the confirmation
 * card publishes no words for this case.
 */
export const ALREADY_GONE = 'It has already gone';

/** The sentence under it. */
export const NOTHING_TO_TAKE_OUT =
  'I could not find it in your garden, so there is nothing here to take out.';

/** The one control on that card, which names the garden rather than the screen. */
export const BACK_TO_YOUR_GARDEN = 'Go back to your garden';

/**
 * The removing row on a gardener's only garden space.
 *
 * **The last space cannot be deleted on the device**, because a season names at
 * least one garden space and `spacesOf` in `day/season.ts` states that as a type
 * rather than as a check. The row keeps its place and says the reason and the
 * way out, which is the shape `garden-containers.html` publishes for the last
 * container in a bed: "a row that vanishes teaches nothing, and a gardener who
 * came looking for it needs to be told where to go."
 *
 * The way out is another space rather than the account, because it is the one
 * that costs the gardener nothing. A local extension, marked as such, and staged
 * in `docs/design-requests/2026-08-24-taking-something-out.md` along with the
 * question the captain may want to answer differently, which is whether deleting
 * a last space should instead land the gardener back at setting up.
 */
export const LAST_SPACE_ROW = {
  label: 'Delete this space',
  under: 'This is your only garden space. Add another and this one can go.',
} as const;

/**
 * What a screen reader says of the removing row on a space.
 *
 * The same shape `changeWhatYouCall` and `CHANGE_WHAT_THIS_BED_IS_FOR` have,
 * which is the verb and then what it acts on, and it names the asking because
 * that is what the press really does: `component-confirm-destructive.html` puts
 * a confirmation between this row and the act, so a hint promising the space was
 * gone would be the row lying about its own destination.
 */
export const ASK_BEFORE_THIS_SPACE_GOES = 'Asks first, then takes this space out';
