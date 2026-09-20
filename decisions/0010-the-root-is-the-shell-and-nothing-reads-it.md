# 0010 — The root is the shell, and nothing reads it

`decisions/0008` gave `apps/app/src` a shape and left the root out of it: `screens/` and the
files at the root compose everything, and nothing was said about what may read them back. Twelve
directory pairs imported each other both ways, and eight of the twelve were with the root.

The root was not the cause. Nine files sat there, and three of them — `app.tsx` (32 imports out),
`navigation.tsx` (73) and `boot.ts` (3) — were read by nothing at all. The shell was already
one-way. The other six were shared modules parked at the root because no directory claimed them,
and every one of the eight pairs came from those six.

## The rule

**No directory under `apps/app/src` imports a file at that root.** `tools/cycles` asks it of the
graph it already walks, so there is no new gate step and no second pass. A file at the root
composes the directories and is read by none of them, which is what makes the root the shell
rather than a directory nobody named. A file more than one directory reads belongs in a shared
directory instead.

The rule went in green: the six files moved first, in `decisions/0008`'s own spirit, because a
gate step that has to be skipped on its first run is the failure `decisions/0004` refused.

## Where the six went

`ambient-scheme.ts` and `use-theme-cross-fade.ts` into `ui/`, `read-build-identity.ts` into
`device/`, `use-unit-preferences.ts` into `account/`. Two needed more than a move.

`notice.ts` held the union of every notice the app shows, and its members carried three types
owned by features — `Away` from `day/`, `RestOffer` and `ComingBack` from `garden/`. `ui/` reads
the union, and `ui/` may not import a feature, so the union could not go into a feature and could
not stay. The three payload types moved into `model/`, which is where this repository already
says a type more than one feature reads belongs, and the union followed them. The logic each type
belongs to stayed in its feature; only the shapes moved.

`use-season.tsx` is 791 lines of the app's season store, read by six features and composing five.
Into `season/` it would have made `season` import `record/provider` and `removal/gone` while both
read it back — two new pairs, worse than the one it fixed. It went into `store/` instead, a
shared directory of its own, for the same reason `backend/` holds the Supabase client: a thing
every feature reads and that reads several back is not a feature, whatever directory it sits in.

## What this leaves

Twelve pairs became five. Two are between features and stand as they are: `account` ↔ `you`
(3 + 2, a context aggregating three `you/` hooks while two of them write back through
`account/account-writes`) and `account` ↔ `removal` (1 + 4). Both are mutual by nature rather than
by placement, and breaking them would mean inventing a directory to hold the seam.

Three are with `store/`, which is shared and therefore outside the both-ways rule: `season` (11 +
10), `record` (1 + 1) and `removal` (1 + 1). This is the honest cost of the move. The store is
built from `season/`'s transforms while `season/`'s twelve hooks read the store, and that is a
real two-way dependency the rule does not see. It was a two-way dependency before, as
`(root)` ↔ `season`, and naming the directory changed nothing about it except that it can now be
pointed at.

`record/provider.tsx` is the same shape as the season store — a provider nine directories read,
sitting in a feature. Moving it next to the season store was measured and made the count worse,
because it reads `record/answers` and would have carried that edge with it. It is left where it
is, named here rather than fixed.

## What the split of `account/` bought

`account/supabase.ts` was infrastructure wearing a feature's directory: nine feature files read
it, and it read only `device/env` and `session/store`. It became `backend/`. `way-out.tsx`
composed four features and was read by four screens; it became `screens/way-out.tsx`. Together
those two moves took `account` ↔ `you` from 4 + 4 and `account` ↔ `removal` from 2 + 5.

`ambient-scheme.ts` had to be split rather than moved: whole into `ui/` it gave
`device/ambient-light` → `ui/ambient-scheme` against `ui/use-theme` → `device/ambient-light`, and
whole into `device/` it gave `device/ambient-scheme` → `ui/theme-choice` against `ui/use-theme` →
`device/ambient-scheme`. Either placement makes the pair. The sensor reading went to
`device/ambient-reading.ts` and the theme decision stayed in `ui/`, which leaves one direction.

## What was refused

- **A rule over the shared directories.** `layout/`, `device/`, `backend/`, `store/`, `account/`,
  `crash/`, `session/` and `generated/` are shared without being leaves, and nothing here
  constrains them. Naming a rule already broken is what this record set out not to do.
- **Asserting a README's prose from the gate.** The shared list lived in three places and was
  edited twice in one change. One copy was deleted rather than checked: `tools/cycles/README.md`
  now points at `apps/app/README.md` instead of repeating it.
