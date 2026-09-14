/**
 * What a gardener can do from a surface the app draws in place of the four
 * destinations, which is never nothing.
 *
 * **The rule is the captain's, stated on 13 September 2026 about one screen and
 * meant about all of them: always allow the gardener to do other actions.** A
 * screen that states a problem and offers nothing is not a screen this product
 * draws, whatever the problem is. He met the garden that could not be read on a
 * fresh build, and it was the second half of the sign-in defect of 1 September:
 * the read failed for a reason no press could clear, so the screen drew no
 * control at all, and the app had no tab bar and no bar over it either. There
 * was no way to sign in, no way to sign out, and nothing to press.
 *
 * **Three frames carry a gardener in this app, and two of them already
 * guaranteed a way off.** `TabShell` draws four destinations under every screen
 * it holds. `ui/pushed-screen.tsx` takes `onBack` as a required prop, so a screen
 * pushed over a tab cannot be written without the way back, which is why the
 * absences in `missing-answer.ts` and the ceiling in `screens/plan-held-screen.tsx`
 * are not dead ends however little else they draw. The third frame is `app.tsx`
 * itself, which draws a surface of its own whenever the four destinations are
 * not on the screen at all, and it guaranteed nothing.
 *
 * **So this is that third frame's own guarantee, in the shape
 * `missing-answer.ts` and `garden/read-failure.ts` already take**: the surfaces
 * are a closed union, the two that draw their own way on are named below, and
 * every other surface is what is left of it, so a fourth surface carries a way
 * out from the moment it is declared. `ui/way-out.tsx` is what draws the answer,
 * and the props of the frame there are derived from those two rather than
 * restated, so a surface whose answer is the floor cannot be drawn without the
 * call that ends the session.
 *
 * **Naming a surface in `SurfaceWithItsOwnWayOn` is a claim a test holds rather
 * than a way of writing nothing**, which is the one thing that keeps this from
 * being the defect it was written for:
 * `a-standing-surface-is-never-a-dead-end.test.tsx` draws every surface the
 * union declares and reads what a finger could reach on it.
 *
 * **What that sweep draws for `setting-up` is one route, the first question of
 * the flow, so the claim is held at the step the flow opens on and not along the
 * whole of it.** The rest of `DRAWN` in `screens/onboarding-screen.tsx` is
 * outside it, and `Grow`, `Greenhouse`, `Sun` and a `Question` answered by
 * choosing draw no foot at all and rely on the controls their own body draws.
 * Widening the sweep to every route would be a guarantee nobody has asked for,
 * so the claim is the narrower one: the flow draws a way on where a gardener
 * enters it.
 */

/**
 * Every surface the app draws in place of the four destinations.
 *
 * `app.tsx` is the one place that decides which of them is on the screen, and
 * `Root` and `Garden` there are the whole of that decision.
 *
 * **A blank canvas standing in that same place while a read answers is not one
 * of these.** `app.tsx` draws one in each of `Root`, over the stored session
 * read, `SignedIn`, while the handset is settled as this gardener's, and
 * `Garden`, over the season and the units. They are separate waits rather than
 * one with several call sites, and what bounds each of them is its own.
 *
 * **One more is drawn by a module of its own rather than by `app.tsx`**, which
 * is `BundledFontGate` in `bundled-fonts.tsx`, standing around `Root` while the
 * two faces are registered. Its own docblock is where that wait is argued: it
 * claims a frame or two rather than a wait, and a face that cannot be registered
 * is thrown on rather than waited on, with `CrashBoundary` outside the gate to
 * draw what was thrown. That is the gate's claim in the gate's own file rather
 * than anything this list has proved.
 *
 * **The `Root` canvas is not bounded at all.** `use-session.ts` runs
 * `void supabase.auth.getSession().then(...)` with no `.catch`, and nothing
 * under it catches either: `_useSession` in `@supabase/auth-js` is a `try` and a
 * `finally` with no `catch`, `__loadSession` awaits `getItemAsync` inside a
 * `try` with no `catch`, `session/store.ts` reads the keystore through a bare
 * `await SecureStore.getItemAsync`, and `session/chunked.ts` awaits that read
 * bare. So a keystore entry that will not decrypt leaves `state` at `loading`
 * for the life of the mount, and that canvas stands for ever with nothing on it.
 * This list does not close that, and this branch does not claim to.
 *
 * **The `SignedIn` canvas is bounded because the act behind it cannot reject.**
 * `settleHandset` in `garden/claim.ts` is three steps and every one of them
 * swallows: `readLedger` catches and answers `NO_LEDGER`, `write` beside it
 * catches, and `forgetGardenerState` in `device-keys.ts` catches per key.
 *
 * `Garden` draws its canvas over the database rather than over the device
 * alone: `useGardenRestore` answers `reading` across the whole of the first
 * round trip, so that canvas stands for as long as those reads take rather than
 * for a frame.
 *
 * **What leaves the `Garden` canvas off this list is that every read behind it
 * ends, and what it ends in carries a way off.** It has two gates, because
 * `app.tsx` draws it while the garden read is still answering or while
 * `units.ready` is false, and each of them ends for a reason of its own.
 *
 * The garden reads are sent, so a clock bounds them, but not all of them the
 * same clock. `gardenReadSteps` has five members and the four that ask the
 * database carry `AbortSignal.timeout(READ_TIMEOUT_MS)` in
 * `garden/read-garden.ts`, which is ten seconds each; the fifth is
 * `readForecast`, which takes no signal at all and is bounded instead by
 * `FORECAST_ATTEMPT_CEILING_MS` of five seconds over Open-Meteo's three attempts
 * with backoff. So the leg is the sum of those rather than one ceiling: the
 * spaces read, then the parallel trio `heldGardenFrom` waits on, then the sky,
 * which comes to about half a minute at worst. A reader who loosens the
 * forecast ceiling is loosening this argument, which is why it is named here
 * rather than left to the ten seconds that cover four reads of five.
 *
 * **That canvas stands only where nothing has ever answered.** A gardener who
 * presses the retry on the garden that could not be read keeps that surface,
 * with the control drawing its working state, rather than being handed back to
 * this canvas for the length of the read above; `garden/use-restore.ts` is where
 * that is held and `rereading` is the field. It was the other way until 13
 * September 2026, which made the floor this list guarantees disappear for half a
 * minute under the one control drawn beside it.
 *
 * The units read is local, so no clock bounds it and nothing needs to: it ends
 * because it answers a refusal instead of raising one, which is the rule
 * `askAccount` states in `use-unit-preferences.ts` and which the two device
 * reads beside it did not follow until 13 September 2026. A refused read left
 * the effect rejected, `units.ready` false for the life of the mount, and this
 * canvas standing for ever with nothing on it, which is the very screen this
 * list exists to make impossible. `use-unit-preferences.test.tsx` is what holds
 * it now.
 *
 * What either gate ends in is one of the surfaces below or the four
 * destinations, and every one of those carries a way off.
 *
 * A wait states no problem and offers no answer to press, so it is not the
 * class this list closes, and putting a control on one would be a new guarantee
 * rather than a sentence made accurate. That is said of the two canvases above
 * that end, and not of the `Root` one, which is not merely a wait.
 */
export type StandingSurface = 'signing-in' | 'setting-up' | 'garden-out-of-reach';

/**
 * The surfaces whose own controls are the way on, which are the two named here.
 *
 * `signing-in` draws the one control the sign-in screen draws and `setting-up`
 * draws the controls a step of setting up draws.
 *
 * `signing-in` has no session to end, so the floor cannot be drawn there at all
 * and the screen's own control is both the way on and the way in.
 *
 * `setting-up` is a flow a gardener walks out of the other end: every step draws
 * its own controls, and a step that finds it cannot ask what it was opened to
 * ask draws the ruled card `ui/onboarding.tsx` carries, which takes its action
 * as a required prop. Whether the flow should also carry the floor, so that
 * somebody who signed in as the wrong person can leave without finishing it, is
 * the design system's to settle and is asked in
 * `docs/design-requests/2026-09-13-a-failure-screen-is-never-a-dead-end.md`.
 *
 * Written out as the two exceptions rather than as an answer for all three, so a
 * fourth surface takes the floor from the moment it is declared and the rule is
 * the code rather than a sentence beside it.
 */
export type SurfaceWithItsOwnWayOn = 'signing-in' | 'setting-up';

/**
 * The surfaces whose way out is the floor, which is every one the two above do
 * not name.
 *
 * **The floor is signing out, and a surface may say something else only where it
 * really draws a way on of its own.** What makes it a floor is that the
 * control is always drawn and always pressable: `WayOut` draws it on every case,
 * a refusal is said in a card above it that the gardener can clear, and
 * `signOutWithinTheBudget` gives the control back where the call does not answer
 * inside the budget. Where the act lands it ends the session, `useSession`
 * answers null, and the sign-in screen stands where the surface was, which is
 * also the way back in for somebody who signed in as the wrong person.
 *
 * **The act itself does not always land.** The session call fails where the
 * phone cannot reach the auth host, which is the condition the `unreachable`
 * case of this screen is drawn for, and that case is one of the three that keep
 * the retry.
 *
 * `garden-out-of-reach` draws a statement and, on three of its four cases, one
 * control that asks again. On the fourth there is nothing to ask again, so the
 * floor is the whole of what it has; see `garden/read-failure.ts`.
 *
 * This is also what makes the frame in `ui/way-out.tsx` impossible to draw
 * without the call that ends the session: its props discriminate on this type,
 * so a surface that takes the floor stops compiling at every call site until the
 * call is handed over.
 */
export type SurfaceHeldByTheApp = Exclude<StandingSurface, SurfaceWithItsOwnWayOn>;
