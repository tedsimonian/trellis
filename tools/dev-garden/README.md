# @trellis/dev-garden

Puts a garden fixture into a Supabase project, so there is a real garden to look at. It reads
the fixture off disk and writes the rows the phone app and the engine read back.

## What it does

`pnpm dev:garden` takes two flags, both required. There is no `--help`.

```
pnpm dev:garden --space fixtures/<file>.yaml --profile <the profile that will own it>
```

`--space` resolves under `data/`, so `fixtures/minneapolis-raised-bed.yaml` is
`data/fixtures/minneapolis-raised-bed.yaml`. `--profile` is the id of the profile row that will
own the garden. The project comes from `SUPABASE_PROJECT_REF`, `SUPABASE_URL` and
`SUPABASE_SECRET_KEY` in `.env` at the repository root, and one that no longer answers is refused
before any write.

| Table                 | What it gets                                              |
| --------------------- | --------------------------------------------------------- |
| `climate_cells`       | The cell for the space's location, upserted on `cell_key` |
| `locations`           | One row, carrying the profile id and the cell key         |
| `garden_spaces`       | One row, carrying the profile id and the location id      |
| `greenhouse_profiles` | One row, and only when the fixture declares a greenhouse  |
| `containers`          | One row per container the fixture declares                |
| `plantings`           | One row per planting, at the crop's published version     |

`crops` is read first and the run stops if the project has not published a crop the fixture
plants. `tools/dev-garden/src/index.ts` exports `createDevGardenClient` and `loadGarden`, which
hands back the new space id and the two counts.

## Contributing

The command is `tools/dev-garden/src/cli.ts` and every write is in
`tools/dev-garden/src/apply.ts`. A column shape belongs in `packages/db/src/garden-write.ts`, reading a
fixture off disk in `tools/garden-loader/src/load.ts`. The workspace has no tsconfig of its own:
the root program covers `tools/**/*.ts`, so `pnpm typecheck` and `pnpm lint` see it.

## Seeding a development garden

1. Copy `.env.example` to `.env` at the repository root and fill in `SUPABASE_PROJECT_REF`,
   `SUPABASE_URL` and `SUPABASE_SECRET_KEY`. The secret key begins `sb_secret_`; the publishable
   key is refused.
2. Apply `supabase/migrations` to that project with the Supabase CLI. `packages/db/README.md`
   carries the sequence, `supabase link` then `supabase db push`.
3. Publish the crop records with `pnpm crops:publish`. A garden that plants a crop the project has
   not published is refused, and the error names the crop.
4. Sign in once in the phone app, `pnpm app:start`, so the account has a row in `profiles`.
   `ensure_profile` writes it and takes the id from the signed-in user, so the profile id is the
   auth user id. That id is `--profile`.
5. Check `data/climate/` holds a cell for the fixture's location. Every fixture in `data/fixtures/`
   is at Flagstaff or Minneapolis and both cells are there. For a new location, derive one first:
   `pnpm climate:derive --latitude <lat> --longitude <lon> --timezone <zone> --today <YYYY-MM-DD>`
6. Run it, naming the fixture and the profile:
   `pnpm dev:garden --space fixtures/minneapolis-raised-bed.yaml --profile <id>`
   It prints the space name, the project reference, the new space id, and the container and
   planting counts.
