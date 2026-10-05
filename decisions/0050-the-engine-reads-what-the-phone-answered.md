# 0050 — The engine reads what the phone answered

`0045` sends every answer to the account under the phone's own card id, and nothing on the server
read it. So the engine withdrew or replaced a weather task the gardener had already answered, and
asked again on the next hot day of the same spell. It named the task in the daily message, asked
later whether it was done, and filed it as not done when its window closed. `0042` recorded the
gap. The captain chose to link phone answers to server tasks.

## How an answer finds its task

There is no table that maps one id to the other. The phone and the engine plan from the same
templates, so an answered card and a server task are the same job when:

- the card names the task's space, and the answer was given by the gardener who owns it;
- `isTheSameJob` holds for the card and the task: the same work group, and the same subject, so a
  frost card for one plant answers the frost task for its container but a card to pick the last
  fruit answers no task to cover it; and
- the card's window meets the task's window.

The card's id is not compared. It ends in the day the phone raised the card, which need not be the
day the engine raised the task. An answer whose card the phone no longer held reaches no task.

More than one card can answer a task. Each card's latest answer stands, as on the phone. Done,
declined and not yet settle a task. Not today keeps it out of that day only.

## What the engine does with a settled task

- It stays released until its window closes. The repeat check still sees it, so one spell asks
  once, as on the phone.
- It is never withdrawn or replaced, as an answered card is never on the phone.
- It raises no frost warning, and the daily message leaves it out. The message also leaves out a
  task answered not today on that day.
- When its window has closed, the sweep files it through `set_task_status`. Done is filed as
  completed, with the task's own diary lines. Declined and not yet are filed as expired with
  `user_declined`, and a diary line that says the gardener didn't do it. The actor is the engine,
  because a secret-key caller can claim no other.

A settled task is never filed as not done for want of an answer, and never asked about afterwards.

## Why it is filed when the window closes

Filed at once, a completed task would leave `released`, and every read that means open would have to
learn a second status. A Done can also still be changed the day it was given (`0049`), and a
completion is final. Kept released until the window closes, open stays one status, and the answer
that stands at the end is the one filed.

## What the migration gives

`supabase/migrations/0085_the_engine_reads_what_the_phone_answered.sql` lets the engine's role read
`answers`, and indexes the card's space and the end of its window. The engine reads the answers to
the spaces it is looking at whose card's window ends after the earliest of their tasks starts.

## What this rules out

- A table that maps phone card ids to task ids.
- Changing a filed task when a later answer arrives. A completion is final, and an expiry is
  final to the engine.

## What this leaves open

- The review step reads a settled task as released until its window closes.
