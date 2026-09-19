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

**`synthesise` throws two ways, and they are two different failures.** The first
is a template whose prose cannot be rendered. The candidate is entirely valid -
real window, real family, real work group - and only its words are broken, so
status, ordering, the window bar and the confirmation buttons all still work.
That is a card, and it is what the rest of this record is about.

The second is a candidate naming a template this build does not ship. That is
not a card, it is a stale row: the season is cached in AsyncStorage unversioned
and reloaded by a later build, so an id that was renamed or removed comes back
from storage. The app knows nothing about such a row - no family, no work group,
no technique - so it cannot rank it, group it, colour it or ask about it, and
there is nothing honest it could say on a card. Chasing it downstream is endless,
because the id is read again in a dozen places, in the app and in the engine's
own replay ledger. It has one root and one boundary.

## The decision

**A card that cannot be drawn is drawn, and says so.** It keeps its place in the
day, its window and its tap target. Its sentences are replaced by one honest
line: the words for this job are wrong, the garden is not, nothing has been
lost, an update will bring the job back.

**It costs only itself.** That is the whole point, and the day holds four cards,
so keeping its place in the order would not have been free. Two qualifications
follow from it. It sorts after every card that could be written, so it can never
take a slot from work the gardener can act on; when the day is already full it is
held back like any other card that did not fit, and counted the same way. And the
day draws at most one of them - a broken template is usually broken for every
planting that draws it, and four copies of one sentence are noise, not honesty.
One says everything the gardener can act on.

That second one collapses the drawing, not the day. The rest stay in the stack
and are held back and counted like any other card that did not fit, so the line
that says how much is left still tells the truth. Nothing is dropped: a day that
ends saying "that is everything for today" while work is still due would be the
same silent vanishing this record refuses.

**The guard sits where the sentences are written, once.** Every place in the app
that turns a candidate into a task goes through it, so no caller has to remember.

**A stored candidate with no template is dropped as the season is loaded.** Not
drawn, not caught later: dropped at the one boundary every stale candidate comes
through. No candidate downstream carries a template id this build has no entry
for, so the catalogue's lookups stay strict and the engine's ledger stays sound,
and the next replan builds the day again from the catalogue this build does have.
The drop is not a view over the stored season. The filtered wire is the one the
app holds and the one every later edit is written from, so the first save after
a launch writes the dropped rows out of storage for good.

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

**The fallback never invents a diary entry that would not otherwise exist.** A
book entry is derived from the template's diary pair, and not every template
declares one - a stage observation and "is it finished" declare none, and settling
those writes nothing today. So the fallback carries diary lines only where the
template declares a pair, and null lines where it does not. Where it does, the
honest line stands: the gardener settled that job, they did the work, and a gap
in the book would hide it.

**Silence is not acceptable, here either.** The swallowed error is logged with
the template that failed, so the failure is findable from a device log rather
than only from a gardener's account of a strange card. Once per template: the
day is re-drawn on every render and the season sheet draws every candidate of
the season, and a line repeated a thousand times hides the one that matters.
Dropped stale candidates get one line as the season is read, saying how many
went and which templates they named. One removed family can leave hundreds of
rows across a season, and the fact worth reading is the template, not the row.

## What we refused

**Leaving the card out of the day.** For a card whose words are broken, it is
tidier and it is a lie. This app's whole contract with a gardener is that what
is on the screen is the day: they act on absence as much as on presence. A card
that quietly vanishes does not look like a fault, it looks like there is nothing
to do, and the cost lands on the plant. An ugly card costs a moment of ugliness
and the gardener can go and look at the bed themselves. It would also be a
regression in honesty dressed as a fix: today the app at least says something is
wrong.

**A boundary around each card.** It is the obvious React answer and it catches
nothing here, because the throw is in assembly, not in render.

**Leaving the whole-app boundary as the only answer.** The gate refuses this
input now, so the case is meant to be unreachable. Unreachable is a claim about
today's gate, and the punishment for being wrong about it is the whole screen.

**Falling back to the previous version of the card's words.** Refused for the
same reason 0001 refused it for the engine: it plans a gardener against copy
nobody can see.

**Reconciling the template ids held in `planting.jobs_done`.** A candidate is
not the only stored thing carrying a template id: settling a once-per-planting
job writes that job's id into `jobs_done`, and those rows keep the ids of the
build that wrote them. So if a template is renamed rather than removed, the
guard that says the job is already done no longer recognises it, and the
gardener is asked a second time for work they have already finished. That is a
cache-versioning question, not a blast-radius one, and it belongs to whoever
versions the stored season. It is also the direction we want to be wrong in:
before this, that same stored season took the whole screen down on every launch,
and being asked again is a smaller harm than losing the day - the gardener can
answer it.

**Keeping a dropped candidate against a build that might read it again.** The
season in AsyncStorage is a copy, exactly as 0001 says a stored crop record is a
copy. It is not the original of anything: the catalogue this build ships is, and
replan rebuilds the season from it. A row naming a template this build has no
entry for cannot be read by this build, and keeping it would be preserving it
against a future that almost certainly never comes - a rename does not bring the
old id back. So it is dropped, the season is rebuilt, and the drop is permanent.

What that costs is real and this record will not soften it: a diary entry for a
job the gardener actually completed under a removed template is gone for good,
and they see a gap in the book with no explanation. Keeping the row would not
close that gap. The entry's words were only ever derived from the template, so
once the template is gone no build can render it, and the fallback gives a row
like that null diary lines and no entry at all. What keeping it would do is
reopen the crash: a candidate naming a template this build has no entry for is
read further down by lookups that throw on it, including the ledger the replay
builds, which is the failure this whole record exists to remove.
