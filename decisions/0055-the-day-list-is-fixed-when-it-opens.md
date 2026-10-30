# 0055 — The day's list is fixed when it opens

Extends `decisions/0043`. Picked on the UX review, D-UX4.

Before, the list was drawn again after every answer. A Done row vanished and the next task in the
day's order took its place, so the list refilled while the gardener worked through it, and an empty
day read "Nothing to do today." the moment the last task was answered.

## What changes

- The day's list is chosen when the day opens, at most `DAY_MAX_CARDS` tasks, and kept on the phone
  for that day.
- An answered row stays in the list, with its answer.
- A weather task that arrives later in the day joins the list ahead of the open tasks.
- When the list is answered and more tasks are open today, a "More for today" button adds up to
  `DAY_MAX_CARDS` more. The list can grow past `DAY_MAX_CARDS` only by that button.
- When every row is Done, the day says so: "All 3 done."
- The day no longer counts tasks "saved for tomorrow", because that count was not tomorrow's.

## What this rules out

- Refilling the list when a task is answered.
- Hiding an answered row from today's list.
