# 0002 — A card that cannot be drawn says so

## The question

The phone never reads a stored crop record. It renders the generated catalogue
that ships inside the app, and writes each card's sentences at the moment the
day is assembled. If a piece of prose in that catalogue cannot be rendered,
`synthesise` throws, and the only thing that catches it is the top-level error
boundary. One bad card takes the whole app screen.

`decisions/0001-the-stored-crop-record-is-a-copy.md` settles the same question
for the engine: a bad record costs that record and nothing more. The engine can
skip a crop. The phone cannot, because the phone has to draw something, and a
gardener is looking at it. So: what does a card that cannot be drawn look like?

## What we found

**A per-card error boundary would not have helped.** The throw does not happen
while a card renders. It happens while the day is assembled, inside `useDay`,
before any card component exists. A boundary wrapped around each card would
never see it. The blast radius has to be cut where the sentences are written,
not where they are drawn.

**The same call happens in six places.** The day, the season sheet, the diary,
the confirmation subject, the refused-job notice and the season replay all turn
a candidate into a task through the same function. A guard at any one of them
leaves the rest able to take the screen down, and the replay is the worst of
them: it runs on a stored season at launch, so the crash comes back every time.

**`synthesise` throws two ways, and both have to be contained.** The first is a
piece of prose that cannot be rendered. There the candidate still carries its
ids, its window, its urgency, its weather flag and its slot values, so status,
ordering, the window bar and the confirmation buttons all still work on a card
whose sentences did not come out.

The second is a template id that is not in the catalogue, which a stored season
can hand back after an id is renamed or removed. Catching that one is not
enough on its own: the card that comes out of the catch still carries the
unknown id, and the app then reads it again in a dozen places - the day's job
key, the window bar's name, the weather tag, the confirmation question, the
detail figures, the frost figures. Each of those lookups threw, so the app would
crash a moment later than before rather than not at all. The app therefore reads
a template id without throwing: an unknown template has no family, no technique,
and is its own work group.

## The decision

**A card that cannot be drawn is drawn, and says so.** It keeps its place in the
day, its order, its window and its tap target. Its sentences are replaced by one
honest line: the words for this job are wrong, the garden is not, nothing has
been lost, an update will bring the job back.

**The guard sits where the sentences are written, once.** Every place in the app
that turns a candidate into a task goes through it, so no caller has to remember.
The same holds for reading a template id: the app reads it through its own
tolerant lookups rather than the catalogue's throwing ones.

**The replay is told how to draw, it does not decide.** `replaySeason` writes
cards too, for its ledger of open tasks and for each day it plans, and the phone
reaches it on every forecast refresh. It takes a drawing function and defaults
to the throwing one. The phone passes its own; `tools/season-seed` passes
nothing. The two callers want opposite things and should: the phone has a
gardener waiting and must draw something, while seeding is a gate that has to
fail loudly, so `generate:check` still refuses prose that cannot be rendered
before it ever ships.

**It stays answerable.** The gardener can still settle it and clear it off the
day, rather than being stuck with a card that cannot be got rid of.

**Silence is not acceptable, here either.** The swallowed error is logged with
the template that failed, so the failure is findable from a device log rather
than only from a gardener's account of a strange card. Once per candidate: the
day is re-drawn on every render, and a line repeated a thousand times hides the
one that matters.

## What we refused

**Leaving the card out of the day.** It is tidier and it is a lie. This app's
whole contract with a gardener is that what is on the screen is the day: they
act on absence as much as on presence. A card that quietly vanishes does not
look like a fault, it looks like there is nothing to do, and the cost lands on
the plant. An ugly card costs a moment of ugliness and the gardener can go and
look at the bed themselves. It would also be a regression in honesty dressed as
a fix: today the app at least says something is wrong.

**A boundary around each card.** It is the obvious React answer and it catches
nothing here, because the throw is in assembly, not in render.

**Leaving the whole-app boundary as the only answer.** The gate refuses this
input now, so the case is meant to be unreachable. Unreachable is a claim about
today's gate, and the punishment for being wrong about it is the whole screen.

**Falling back to the previous version of the card's words.** Refused for the
same reason 0001 refused it for the engine: it plans a gardener against copy
nobody can see.
