# 0082 — Applied migrations are history to the checks

This changes `decisions/0009`. It read the source paths in a migration's comments. It reads none in an
applied one.

## What was chosen

`pointers:check` skips source paths in `supabase/migrations/`, as it already does in `decisions/`. A
migration's `decisions/NNNN` and `.md` pointers are still checked. A migration numbered above
`NEWEST_APPLIED_MIGRATION` (`packages/config/src/migration-history.ts`) may name no source path at all,
and the check fails one that does.

`generate:check` holds the header rule in `packages/db/README.md` for the same migrations: one comment
line, an optional `-- decisions/NNNN`, and no other comment block over three lines. The generated
`_enum_catchup.sql` files are exempt, since the generator writes their comments.

`NEWEST_APPLIED_MIGRATION` moves up when a migration reaches the hosted project. It is `92` today.

## Why

A file move kept forcing edits to applied migrations, including text a database had already run. The
header rule from the pull request that wrote it was broken by the next two migrations, because review
was the only thing holding it.

## What it rules out

- **Editing an applied migration for any reason.** Not its SQL, and not a comment naming a moved file.
- **A source path in a new migration.** Name the decision record, and put the file in the record.
- **A long reason in a new migration header.** It goes in a decision record.
