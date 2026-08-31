/**
 * Every key this app writes on the device, and whose fact each one holds.
 *
 * One place rather than six, because signing out has to clear the gardener's
 * own state and a list restated at the sign-out call site is a list that goes
 * stale the first time a store is added. A store takes its key from here, so a
 * sixth key is classified where it is declared and is cleared by construction.
 *
 * **The two owners are the whole rule.** A `gardener` key holds something one
 * person told the product, or something built from what they told it: their
 * season, their answers, what they own, what has been sent, and the copy of the
 * two unit settings the account holds. A `handset` key describes this phone
 * rather than the person holding it, so it survives a sign-out and is right for
 * whoever signs in next.
 *
 * **The signed-in Supabase session is not in this list.** Its key is named by
 * `supabase.auth` rather than by this app, and `supabase.auth.signOut()` is
 * what removes it; see `session/store.ts`. Nor are the visual harness's own
 * `trellis.harness.*` flags, which are written by a stand-in module under the
 * harness flag and never by the app on a phone.
 *
 * This module is pure and holds no storage of its own, so the sign-out rule and
 * every store can read it without dragging a device into a test.
 */

/**
 * Whose fact a stored value is.
 *
 * `gardener` is cleared on sign-out and `handset` is kept. There is no third
 * answer: a key that cannot be placed in one of the two is a key whose owner
 * has not been decided, which is the state this module exists to prevent.
 */
export type KeyOwner = 'gardener' | 'handset';

/** A key the app writes on the device, and whose fact it holds. */
export interface DeviceKey {
  /** The key itself. */
  readonly key: string;
  /** Whose fact the value behind it is. */
  readonly owner: KeyOwner;
}

/**
 * Where the gardener's season lives on the device.
 *
 * The version moved to two when the garden grew past one bed. A season written
 * by an earlier build names one `space` rather than a list of them, and records
 * neither the week the gardener said they have nor anything about a rebuild.
 * The list can be lifted; the week cannot, because the field did not exist when
 * the value was written, and it is the one answer a rebuild has to spend rather
 * than guess. So a version one season is not read at all and its gardener walks
 * setting up once more, which is the only place that answer has ever come from.
 *
 * That costs a development garden and nothing else: nothing has shipped, so no
 * gardener holds a version one season.
 */
export const SEASON_KEY = 'trellis.season.v2';

/**
 * Where the answer log is kept.
 *
 * A stored shape that changes gets a new version rather than a migration, in the
 * same way the unit settings do. Version 2 is the append-only log; version 1 was
 * a map of answers keyed by day, which could not say when the work happened and
 * so could not fill a diary.
 *
 * The decline joined version 2 rather than starting a version 3, because a new
 * member of the union is not a change to any shape already stored: every log
 * written before it still parses, and throwing one away would lose a season of
 * a gardener's own answers to add a kind of answer they had never given.
 */
export const ANSWER_LOG_KEY = 'trellis.answers.v2';

/**
 * Where the identity ledger is kept.
 *
 * What the database calls each space of this gardener's garden, each container
 * in it, and whose garden the copy on this handset is. The gardener's, because
 * it names their own rows and because the next person to sign in on this
 * handset owns none of them.
 *
 * The version moved to two when the ledger learned whose garden it names. A
 * shape that changes gets a new version rather than a migration: throwing this
 * away costs one read of the gardener's own spaces and nothing else, because
 * everything in it is a fact the database will state again. See
 * `garden/identities.ts`.
 */
export const GARDEN_IDENTITIES_KEY = 'trellis.garden-identities.v2';

/**
 * Where the outbox bookkeeping is kept.
 *
 * Its own key rather than a field on the log. Version 1, and a shape that
 * changes gets a version 2 rather than a migration: throwing this away costs one
 * round of repeated sends and nothing else.
 */
export const OUTBOX_KEY = 'trellis.outbox.v1';

/**
 * Where the climate cells this phone measured are kept.
 *
 * The gardener's, because a cell is measured for the place they named and is
 * carried so their own garden can reach their account later. Version 1, and a
 * shape that changes gets a version 2 rather than a migration: throwing this
 * away costs the catch-up write for a garden that has not reached the account
 * yet, which is a garden that is still whole on the phone. See
 * `garden/measured-cells.ts`.
 */
export const MEASURED_CELLS_KEY = 'trellis.measured-cells.v1';

/**
 * Where the city a new bed is planned against is kept.
 *
 * The gardener's, because it is the one place they said they garden in. Version
 * 1, and a shape that changes gets a version 2 rather than a migration: throwing
 * this away puts the city back to the one the garden itself is in, which is
 * where it stands before a gardener has ever changed it. See `you/city.ts`.
 *
 * **It is not on the account yet, and that is named rather than excused.** The
 * account has no column for it and no write path, so a city changed on one
 * handset is not read back on another and a reinstall reads the garden's own
 * place again. The bed already written keeps its own city either way, which is
 * the half of the captain's decision the account does hold.
 */
export const ACCOUNT_CITY_KEY = 'trellis.account-city.v1';

/**
 * Where the copy of the two unit settings is kept.
 *
 * A copy and not the answer. `profiles.length_unit_system` and
 * `profiles.temperature_unit` are where the choice lives, because the server
 * renders every notification from them; this is what the app draws with before
 * the account has answered, and it is what lets a phone with no signal still
 * write a number in the scale its owner reads.
 *
 * A stored shape that changes gets a new key rather than a migration, because
 * the value is a copy of something the account will state again.
 */
export const UNIT_PREFERENCES_KEY = 'trellis.unit-preferences.v1';

/**
 * Where a press the account has not heard yet is kept.
 *
 * The gardener's, and it is deliberately not the key above it. That one is a
 * copy of what the account holds, and this is an answer on its way there: a
 * gardener presses a unit row standing over a bed with no signal, and the press
 * has to be a fact on this phone until a bar of signal comes back. Holding it in
 * the copy instead would make the copy claim the account had taken something it
 * had never heard, which is the split brain the account settings exist to
 * remove.
 *
 * It is the same split `ANSWER_LOG_KEY` and `OUTBOX_KEY` keep one level up,
 * with the log's own half already covered by the row on the screen: what is
 * here is the transport bookkeeping, and it is emptied the moment the account
 * says it has the answer.
 *
 * Version 1, and a shape that changes gets a version 2 rather than a migration.
 * Throwing this away costs one press, which is exactly what the store lost
 * before this key existed.
 */
export const UNIT_PRESS_KEY = 'trellis.unit-press.v1';

/**
 * Where the record of the gardener's last visit is kept.
 *
 * The last day the app was opened, and the absence the day is speaking for. The
 * gardener's, because it is a fact about their own visits: the next person to
 * sign in on this handset has never been away from this garden, and counting
 * them as having been would be the product inventing an absence.
 *
 * Version 1, and a shape that changes gets a version 2 rather than a migration.
 * Throwing this away costs one sentence on one morning, which is a sentence
 * about a gap the record can no longer measure anyway.
 */
export const AWAY_KEY = 'trellis.away.v1';

/**
 * Where the chosen theme is kept.
 *
 * The same rule as the unit settings: a stored shape that changes gets a new key
 * rather than a migration, because the value is a preference a gardener can
 * restate in one tap.
 */
export const THEME_CHOICE_KEY = 'trellis.theme-choice.v1';

/**
 * Where the answer about being overruled by bright light is kept.
 *
 * Beside the theme and owned by the same side of the line, because it is an
 * answer about this phone's own behaviour rather than about the gardener: it
 * says whether the light falling on this handset may take the palette off the
 * setting above it. Version 1, and a shape that changes gets a new key rather
 * than a migration, for the reason the two beside it give.
 */
export const BRIGHT_LIGHT_KEY = 'trellis.bright-light.v1';

/**
 * Where the name this installation is measured under is kept.
 *
 * The handset's, and the two reasons are worth keeping apart.
 *
 * The first is what it is. It names an installation of this app rather than a
 * person: it is drawn from nothing the gardener told the product, it is not
 * derived from the account, and two gardeners who sign in on one handset one
 * after the other are measured under it as one installation, which is what the
 * word means and is less than a per-person name would say rather than more.
 *
 * The second is what has to stay true when an account goes. `purge_profile` is
 * the one act in this product that deletes anything, and what it deletes is a
 * gardener's whole account. The measurements this name sits on have to survive
 * that carrying nobody, so the name must not be reachable from anything the
 * deletion removes and must not be removed with it. A `gardener` key would fail
 * both halves: it is cleared by `forgetGardenerState`, so the next launch would
 * mint a second name and the record of one installation would read as two.
 *
 * Version 1, and a shape that changes gets a version 2 rather than a migration.
 * Throwing this away costs one installation being counted as two, which is the
 * cheapest thing on this list to lose.
 */
export const ANALYTICS_INSTALLATION_KEY = 'trellis.installation.v1';

/**
 * Every key, with its owner.
 *
 * The unit settings are the one classification worth stating outright: they read
 * as a phone setting and are not one. They are the gardener's, they live in two
 * `profiles` columns, and what is here is a copy of those. Clearing the copy on
 * sign out costs nothing, because the next sign in reads the choice back off the
 * account; before the account held it, signing out erased it.
 *
 * The theme is the other way round. Nothing in `profiles` records it, and the
 * palette is decided by measured illuminance rather than by taste, so the choice
 * is an override of this phone's own behaviour and belongs to the phone. The
 * bright-light answer is the same fact one step further out: it says whether
 * that measurement is allowed to decide anything on this handset at all.
 *
 * The installation's name is the handset's for a reason of its own, and it is
 * the one entry here where the classification is load bearing rather than tidy.
 * See its own note above.
 */
export const DEVICE_KEYS: readonly DeviceKey[] = [
  { key: SEASON_KEY, owner: 'gardener' },
  { key: ANSWER_LOG_KEY, owner: 'gardener' },
  { key: GARDEN_IDENTITIES_KEY, owner: 'gardener' },
  { key: OUTBOX_KEY, owner: 'gardener' },
  { key: MEASURED_CELLS_KEY, owner: 'gardener' },
  { key: ACCOUNT_CITY_KEY, owner: 'gardener' },
  { key: UNIT_PREFERENCES_KEY, owner: 'gardener' },
  { key: UNIT_PRESS_KEY, owner: 'gardener' },
  { key: AWAY_KEY, owner: 'gardener' },
  { key: THEME_CHOICE_KEY, owner: 'handset' },
  { key: BRIGHT_LIGHT_KEY, owner: 'handset' },
  { key: ANALYTICS_INSTALLATION_KEY, owner: 'handset' },
];

/** Everything one gardener told this phone, which a sign-out takes away. */
export const GARDENER_KEYS: readonly string[] = DEVICE_KEYS.filter(
  (entry) => entry.owner === 'gardener',
).map((entry) => entry.key);

/**
 * Removes one key from device storage.
 *
 * Narrowed to the one call rather than taking a store, so the rule below can be
 * driven in a test without a device behind it.
 */
export type EraseKeyCall = (key: string) => PromiseLike<unknown>;

/**
 * Clears everything the gardener told this phone.
 *
 * One removal per key rather than one call for all of them, because a store that
 * refuses one key must not be allowed to strand the rest: the residue is then
 * bounded to the key that refused instead of being the whole garden. A refusal
 * is swallowed for the same reason the other stores in this app swallow one,
 * which is that there is nothing for the gardener to press about it and, by the
 * time this runs, no screen of theirs left to say it on.
 *
 * In-memory state needs nothing here. Ending the session unmounts every provider
 * holding it, and the next sign-in mounts them again and reads the device.
 *
 * @param erase - How to remove one key.
 */
export async function forgetGardenerState(erase: EraseKeyCall): Promise<void> {
  await Promise.all(
    GARDENER_KEYS.map(async (key) => {
      try {
        await erase(key);
      } catch {
        // Storage refused this one key. Nothing else here depends on it, and
        // the keys beside it are still removed.
      }
    }),
  );
}
