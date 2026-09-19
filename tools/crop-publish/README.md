# @trellis/crop-publish

Copies the curated crop records in `data/crops/` into the crop tables of the hosted Supabase
project. The files stay the source of truth and the database holds a checked copy.
`tools/dev-garden/src/cli.ts` reads `resolvePublishTarget` from here, so both write to that project.

## What it does

`pnpm crops:publish` lints every record, renders every piece of its prose in every unit setting,
plans one action per crop, writes the crops that need it, then reads the database back and plans
again from what it found. One record fills seven tables. `pnpm crops:rebuild` goes the other way:
it reads what is stored and asks whether it still fits.

| Table                     | What goes in it                                                     |
| ------------------------- | ------------------------------------------------------------------- |
| `crops`                   | One row, and the whole record in `document`                         |
| `crop_stages`             | The stage spine, numbered from one along the record's own order     |
| `crop_greenhouse_targets` | One row per curated greenhouse target                               |
| `crop_problems`           | The curated pests, diseases and disorders                           |
| `crop_sources`            | Every citation, filed under the field group that made the claim     |
| `crop_conflicts`          | Every recorded disagreement between sources, and how it was settled |
| `crop_revisions`          | The document at its published version, keyed by crop and version    |

Four columns on `crops` are written null, because no curated field answers them. They are the ones
marked `NOT_CURATED` in `tools/crop-publish/src/rows.ts`. The whole record goes into `document`.

```
--expect-project-ref <ref>   refuse unless .env names that project
--dry-run                    print the plan, write nothing
```

Both commands take those two flags, they are the only ones, and there is no `--help`. The target
is `SUPABASE_PROJECT_REF`, `SUPABASE_URL` and `SUPABASE_SECRET_KEY`, read from `.env` at the
repository root and then from the environment, which wins.

## Contributing

`crop_revisions` is append-only in the database, so a revision row is inserted and never rewritten.
A new column on `crops` is filled in `rowsForCrop` in `tools/crop-publish/src/rows.ts`, and a
migration under `supabase/migrations/` has to add it first. `tools/crop-publish/src/plan.ts` decides
what is worth writing and `tools/crop-publish/src/apply.ts` writes it. Check a change with
`pnpm typecheck` and with `pnpm crops:publish --dry-run`, which reads the database and writes
nothing. It is not a `pnpm gate` step, because it needs a secret.

## Publishing a change to a record

1. Raise `version` in `data/crops/<slug>.yaml` in the same edit that changes the record. A record
   whose content moved while its version stayed is refused, because the revision already published
   is what a task or a diary entry points at.
2. Run `pnpm crops:validate`. The publish runs the same schema and the same linter and refuses the
   whole run before the first write, so a failure here costs nothing.
3. Run `pnpm crops:publish --expect-project-ref <ref> --dry-run` and read the plan. Every record
   gets one line: publish, republish, repair, already published, or REFUSED. One refusal stops the
   run before anything is written. Pass `--expect-project-ref` every time. Without it, nothing
   checks that `.env` names the project you meant.
4. Run the same command without `--dry-run`. It writes only the crops whose line said publish,
   republish or repair, so a second run over an unchanged catalogue writes nothing.
5. Read the tail of the output. It prints the row count of each table before and after, then the
   version it read back out of the database for every record. It reports success only when the plan
   derived from that read-back says every crop is unchanged.

A crop that is in the database and has no file in `data/crops/` is printed as a note and left alone,
because deleting it would take its revisions with it.

There is no transaction around the writes for one crop, so a run interrupted part way leaves that
crop half written. The next run finds a table holding a different number of rows than the record
has and plans the crop as `repair`.

## Rebuilding the stored records

A stored record is a copy, so a rule that tightens can leave one behind. Run this before the
tightening ships, not after. `decisions/0001-the-stored-crop-record-is-a-copy.md` says why.

1. Run `pnpm crops:rebuild --expect-project-ref <ref> --dry-run`. It reads every stored record,
   parses it through today's schema, renders its prose in every unit setting, and gives each crop
   one line: it fits, it will be rebuilt from its file, or it cannot be rebuilt. It reads the files
   first and refuses the whole run before it reaches the database when one of them fails the
   linter or the render, the way `crops:publish` does.
2. Read the lines that say `CANNOT REBUILD`. A stored record that no longer fits and whose file is
   gone from `data/crops/` is one, and so is one whose file sits at an older version than the
   database holds, because rebuilding from it would roll the catalogue back. The command names the
   crop and stops without writing, because deleting a crop somebody may still be growing is not a
   tool's decision. Restore the file, or settle the crop by hand.
3. Run the same command without `--dry-run`. It writes the crop row, the document and the child
   rows from the file, at the file's version. A file the curator has moved on is rebuilt at its
   own version, and every line names the movement it will make, as `version 3 -> 4`, so nothing
   is written that the dry run did not say. A version the database has not published yet gets a
   revision row of its own, and the row already published is left as it stands: it is the audit
   trail of what was published, and the database refuses to rewrite it.
