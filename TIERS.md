<!-- GENERATED FILE. DO NOT EDIT. -->
<!-- Source of truth: the @trellis/* dependencies of every apps/* and packages/* package.json. -->
<!-- Regenerate with: pnpm generate -->

# Package tiers

Every package sits one tier above the highest tier it depends on, so a package can only
depend on a tier below its own. The tier is counted from the dependencies, never typed in
here, and `pnpm generate:check` fails when this file and the dependencies disagree. A
package that moves tier shows up as a diff in this file, which is where that move is
accepted or rejected.

Nothing may depend on an app, so the two apps are the top of the graph and cannot see each
other.

## L0

- `@trellis/config` (packages/config)
- `@trellis/design-tokens` (packages/design-tokens)
- `@trellis/domain` (packages/domain)
- `@trellis/open-meteo` (packages/open-meteo)

## L1

- `@trellis/app-mark` (packages/app-mark) → `@trellis/design-tokens`
- `@trellis/climate` (packages/climate) → `@trellis/config`, `@trellis/domain`, `@trellis/open-meteo`
- `@trellis/crop-schema` (packages/crop-schema) → `@trellis/config`, `@trellis/domain`

## L2

- `@trellis/agent` (packages/agent) → `@trellis/config`, `@trellis/crop-schema`, `@trellis/domain`
- `@trellis/db` (packages/db) → `@trellis/crop-schema`, `@trellis/domain`
- `@trellis/task-engine` (packages/task-engine) → `@trellis/crop-schema`, `@trellis/domain`
- `@trellis/weather` (packages/weather) → `@trellis/climate`, `@trellis/config`, `@trellis/domain`, `@trellis/open-meteo`

## L3

- `@trellis/app` (apps/app) → `@trellis/app-mark`, `@trellis/climate`, `@trellis/config`, `@trellis/crop-schema`, `@trellis/db`, `@trellis/design-tokens`, `@trellis/domain`, `@trellis/task-engine`, `@trellis/weather`
- `@trellis/engine` (apps/engine) → `@trellis/agent`, `@trellis/climate`, `@trellis/config`, `@trellis/crop-schema`, `@trellis/db`, `@trellis/domain`, `@trellis/task-engine`, `@trellis/weather`
