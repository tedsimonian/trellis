# Design requests

**A design request is a dated record of what was asked on one day.
It is never a statement of how the app or the design system behaves now.**

The design system is the source of truth for anything a gardener sees, and this directory is where an extension or a departure from it is staged for hand-back.
Firstmate owns every write to the design project.

## Why the rule is worth a file of its own

A request is written in the present tense, because on the day it is written that tense is true.
Some of these bodies have been corrected since their own day and some have not, so a present-tense sentence here speaks for some past day and the page does not say which one.

On 12 September 2026 an automated fix read one of them as a claim about that morning, believed it, and wrote a wording the design system had already corrected back into `apps/app/src/day/card.ts`, on the branch whose whole purpose was to take that wording out.

The header block says so where the reader lands, and it starts on 12 September 2026: a request raised before that day carries one because it was added rather than because it was written with one.
It promises nothing about whether the body under it was edited after its own day, so read the file's git history where that matters.

## The header block

Every request in this directory opens with one, immediately under its title, in these four lines:

```
**A record of what was asked on 22 August 2026, and not a statement of how the product behaves now.**
Read it for what was asked rather than for what is true now, because it is a record rather than a description of where the product stands.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.
```

The date is the one in the filename, written the way this repository writes a date in prose.
`tools/design-sync/src/design-requests.test.ts` sweeps the directory and fails where a file is missing the block or carries a date its filename does not.
What is derived there is the list of files, read off the directory rather than written down, so the next request anybody adds is swept too.
The four lines themselves are kept twice, here and in `headerBlock` in that test, and only the test's copy is the one the sweep holds a request to, so changing the block means changing both and every request with them.

## The closing line

When an ask lands from here on, the file gets a closing line at the foot, under a rule, saying what was done, when, and where the answer lives now.

```
---

**Landed 16 August 2026.**
`scenario-plant-list.html` drew the refusal and settled the words, and `noSowingLeftLine` in `apps/app/src/onboarding/copy.ts` writes them.
```

Where only part of an ask landed, the line says which part and names what is still without an answer.
`2026-08-22-a-word-for-a-weather-job-past-its-window.md` is the worked example of a longer one: both of its asks landed, each beside the evidence it is read off, and the app work that file anticipated is recorded as not built.

**Where an answer has already landed, look for it at the ask it answers.**
That is a block above the items where it answers the whole request, a block beside or under the item where it answers one, or a closing line at the foot where it answers the request as a whole, so read the whole file before concluding nothing has landed.
Most of these are asks on the design project, so this repository not having been told is not the same as the ask being unanswered.
Part of that project is held here, though, and it is evidence: `tools/visual-harness/cards/` carries the cards the visual harness compares the app against, refreshed by `pnpm cards:pull`.
So read the card an ask names before leaving that ask open, because the answer may already be sitting in this repository; the rest of the design project is not here, and for an ask against one of those cards the absence still means only that we have not been told.
That is why a request is closed only on evidence and never on a guess.
A wrongly closed record is worse than an open one, because a reader stops looking.

## Adding one

Name the file `YYYY-MM-DD-what-it-is-about.md`, open it with the title and the header block, and write the ask in whatever shape it needs.
One sentence per line, as everywhere else in this repository's Markdown.

Do not restate this convention inside a request beyond the header block itself.
The header points here and here is where the rule is kept.
