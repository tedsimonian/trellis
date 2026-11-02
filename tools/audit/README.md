# @trellis/audit

Runs `fallow audit` over the change on the current branch and fails only on findings that
change introduces.

## What it does

`pnpm audit:check` finds the merge base with `origin/main`, builds a rename-detected diff of
the working tree against it, untracked files included, and hands that diff to `fallow audit`.
`--base <commit>` replaces the merge base. `FALLOW_AUDIT_BIN` replaces the `fallow` command.
`decisions/0007` says why it feeds fallow a diff rather than calling it straight.
`decisions/0004` says what the audit holds and what it does not.

## Contributing

Fallow itself is configured in `.fallowrc.json`. This workspace only builds the diff and runs
the command.
