# @trellis/crop-schema

Holds the shape of a curated crop record, the bounds its numbers sit in and
the rules that hold the set together. The records are in `data/crops/`, one
YAML file to a crop. The phone app, the task engine and the publisher all read a
record through this package.

## What it does

`loadCropRecords()` reads every `*.yaml` in `data/crops/` and parses each one
against `cropRecordSchema`. It hands back the records it could read and a failure
for each file it could not, the file name being the identity a record's `slug`
must match. `lintCropSet()` returns one `LintIssue` for each thing that does not
hold across the set, carrying the rule, the crop, the field path and what is wrong.
`findProseThatWillNotRender()` renders every piece of a record's gardener-facing
prose in every unit setting and returns one failure per piece that throws, which
is how the publisher proves a record renders before it writes.

| Export   | What it carries                                                                                                                                     |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.`      | The schema, the bounds, the linter, and the loader that reads `data/crops/`                                                                         |
| `./pure` | The same without the loader, so Metro can bundle it into the phone app, and no file it reaches may import a Node builtin, which `pnpm lint` refuses |

`pnpm crops:validate` runs both over `data/crops/` and takes no arguments. It exits non-zero on a
parse failure or a raised issue, and it is a `pnpm gate` step.

## Contributing

To add a field, put it in `cropRecordSchema` in
`packages/crop-schema/src/schema.ts` and give it a bound in
`packages/crop-schema/src/bounds.ts` when it is a number, then pair the two in
a row of the field-bound tables in `packages/crop-schema/src/lint/bounds.ts`. The walk over a record's gardener-facing
prose and `findProseThatWillNotRender()` are in `packages/crop-schema/src/lint/prose.ts`. The check that every enum value is declared, used or
reserved is in `packages/crop-schema/src/lint/enum-coverage.ts`. The checks that compare one record with the rest of the set are in
`packages/crop-schema/src/lint/cross-set.ts`. To add a rule,
write a check in the file under `packages/crop-schema/src/lint/record-rules/` that fits it: `names-and-looks.ts`,
`stages.ts`, `sowing-and-routes.ts` or `growing-conditions.ts`. Then name it in
`RECORD_RULES` in `packages/crop-schema/src/lint.ts`; one that reads the whole set goes in `packages/crop-schema/src/lint/cross-set.ts` instead.
`packages/crop-schema/src/folk-measures.json` and
`packages/crop-schema/src/unit-tokens.json` are read by `eslint.config.mjs`
too, so a change to either moves the lint gate with it.

## Adding a crop record

1. Write `data/crops/<slug>.yaml`. The record's `slug` must equal the file name
   without `.yaml`, because the slug is the identity and the loader refuses a
   record where the two disagree.
2. Fill it against `cropRecordSchema` in `packages/crop-schema/src/schema.ts`.
   Every object in the record is strict, so a key the schema does not know is an
   error. Write `common_name` as a US gardener says it. Where another country
   calls the crop something else, put that name under `regional_names`, keyed by
   the country's two-letter code.
3. Cite each field group. `suitability`, `medium`, `sowing`, `water`, `harvest`,
   `training` and `heat` each need three independent references and at least one
   from tier 1. A `field_confidence` entry may narrow the group's confidence and
   never widen it.
4. Write the gardener-facing strings with no folk measure and no unit typed into
   them. Ripeness cues, problem symptoms and observation prompts all go through
   that gate. State a measurement as a placeholder carrying the source's own
   figure, such as `{{12.7 mm}}`.
5. If the record needs an enumeration value that `data/enums/` does not declare,
   add the value first. The procedure is in `tools/codegen/README.md`.
6. Run `pnpm crops:validate` and clear every issue. Parsing is only half of it:
   a record that parses can still break a consistency rule, and the report names
   the rule, the crop and the field.
