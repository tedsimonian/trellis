# 0001 — The stored crop record is a copy, not an original

## The question

`crops.document` holds the whole crop record, and readers parse it back through
the same schema that validates the YAML on disk. So every tightening of that
schema is retroactive: it applies to records published under the old rules.

Tightening the prose schema in #446 would have refused pea, bush-bean and
sweetcorn documents already in the database. The rule was moved to
`crops:validate` instead, which reads the files and never touches a stored
document. That works for a rule about what a curator may write. It does not work
for a rule about the shape of a record, and those live in the schema by
definition.

So: when a stored document and the schema that reads it disagree, which one
gives way?

## What we found

**Nothing ever reads an old revision.** `crop_revisions` is written by the
publisher and read by nobody. The publisher reads its keys, never its documents,
only to notice a missing row. `plantings.crop_version`, `tasks.crop_version` and
`diary_entries.crop_version` are bare integers with no foreign key to it. The one
place a stored document becomes a `CropRecord` is `apps/engine/src/read/space.ts`,
keyed by slug, reading the current row.

The promise that correcting a record cannot change what a gardener was already
told is kept a different way. The finished card text is frozen into the `tasks`
and `diary_entries` rows. That is the stronger mechanism, because it records what
the gardener actually read rather than what the record said.

**One bad record costs every garden.** The engine's crop read is unfiltered: it
loads every crop row whatever the space grows, and parses them in one map. One
malformed document fails the read for every space. The per-space loop is
sequential with no guard, so the throw takes the rest of that hour's timezone
bucket with it.

**A record can break at two different moments.** It can fail to parse when read.
Or it can parse cleanly and throw later, when its prose is rendered into card
text. `{{5 kg}}` is the second kind: the hardcoded-unit check strips every
placeholder before it looks, so the token is never inspected.

## The decision

**The stored record is a copy.** If the rules change and a stored copy no longer
fits, it is rebuilt from the file. The reader stays strict. It is not made to
accept old shapes forever.

**A bad record costs that record and nothing more.** The engine skips it, at both
moments it can break, keeps every other crop, and carries on. It also loads only
the crops a garden grows.

**Silence is not acceptable.** The run finishes all its work, then fails at the
end of the handler, outside every step, naming the crop, the field, the error and
how many gardens were affected. Failing inside a step would re-run that space's
work and strand every space later in the loop. Failing at the end replays
finished steps from memo, so nothing repeats and nobody is stranded. The run
stays red until the file is fixed.

**Publishing proves the record renders.** Every piece of prose, in every unit
setting, before the write. `crops:validate` is the first line so a curator hears
it on their own machine; the publisher is the second, because publishing is the
last moment a bad record is cheap to reject.

**`crop_revisions` is kept as an audit trail and enforced as one.** Inserts
allowed, updates blocked, in the database. It claims to be append-only in a
comment while the publisher upserts with a key that bypasses everything; a
history that can be quietly rewritten is worse than none, because it invites
trust it has not earned.

**A command reads the stored records and rebuilds them.** It reports which ones
today's rules would refuse, and rebuilds them from the files. Run it before a
tightening ships, not after. If a stored record is broken and its file is gone,
it names it and stops: deleting a crop somebody may still be growing is not a
tool's decision.

## What we refused

**Making the reader permissive.** A strict authoring shape and a loose reading
shape is the usual answer, and it is the right one when old records must be read
exactly as written. Nothing here reads them, so it would be machinery paid for
forever to serve a case that does not exist.

**Keeping the reconstruction promise.** The schema comment says a revision can be
reconstructed exactly. Nothing reconstructs anything, and the frozen card text
already covers what that promise was for. Describing the table as load bearing
for reads is what made this problem look unsolvable.

**Falling back to the previous revision when the current one is bad.** It sounds
kind. It plans a gardener against copy nobody can see.

**Failing the whole run on one bad record.** It punishes every gardener for one
record. It is also what happens today.
