# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- **`CONTEXT.md`** at the repo root, which holds the glossary and the ubiquitous language.
- **`docs/adr/`**, for the architecture decisions that touch the area you are about to work in.

Trellis is a single-context repo.
The workspace splits into `packages/*`, `apps/*` and `tools/*`, but those are layers of one product domain, and the vocabulary of crops, climate, weather, windows and tasks crosses all of them.
One glossary at the root keeps that language consistent.

If any of these files do not exist, **proceed silently**.
Do not flag their absence, and do not suggest creating them upfront.
The `/domain-modeling` skill, reached via `/grill-with-docs` and `/improve-codebase-architecture`, creates them lazily when terms or decisions actually get resolved.

## File structure

```
/
├── CONTEXT.md
├── docs/adr/
│   ├── 0001-....md
│   └── 0002-....md
├── apps/
├── packages/
└── tools/
```

Should Trellis ever grow genuinely separate vocabularies per package, the multi-context layout is a root `CONTEXT-MAP.md` pointing at one `CONTEXT.md` per context, each with its own `docs/adr/` for context-scoped decisions.
Root `docs/adr/` then holds the system-wide decisions.
Treat the presence of `CONTEXT-MAP.md` as the signal that the repo has moved to that layout.

## Use the glossary's vocabulary

When your output names a domain concept, in an issue title, a refactor proposal, a hypothesis or a test name, use the term as defined in `CONTEXT.md`.
Do not drift to synonyms the glossary explicitly avoids.

If the concept you need is not in the glossary yet, that is a signal.
Either you are inventing language the project does not use, which is worth reconsidering, or there is a real gap to note for `/domain-modeling`.

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (event-sourced orders), but worth reopening because..._
