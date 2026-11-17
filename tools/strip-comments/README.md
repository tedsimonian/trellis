# @trellis/strip-comments

Holds the lint rule that allows only a JSDoc block on a function or a tool directive, and the
command that deletes every comment that rule reports.

## What it does

`src/only-function-jsdoc.mjs` is `comments/only-function-jsdoc` in `eslint.config.mjs`. It has
no autofix, because a deleted comment can take a fact with it.

`pnpm comments:strip <path> [path ...]` runs that one rule over the paths through ESLint and
deletes exactly the comments it reports. A comment alone on its lines takes the lines with it,
and a JSX comment takes its empty braces. Each changed file is formatted with Prettier and then
parsed again: when its syntax differs from the original once comments are set aside, the file
is left as it was and named. Last, `eslint --prune-suppressions` drops what the deleted comments
held in `eslint-suppressions.json`. A second run finds nothing to delete.

## Contributing

Move a fact out of a comment before deleting it: into a name, a type, or the JSDoc of the
function that reads it. Then run the command on the files and read the diff.
