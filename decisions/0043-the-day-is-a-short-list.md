# 0043 — The day is a short list

The Tasks tab shows today's tasks as one list. The first open task is open: its card and its
answers sit in the list. Every other open task is a row with its deadline and its headline, and a
tap opens it in the same place. An answered task stays in the list as a quiet row with its answer.

This replaces "one thing at a time". Before, the day drew one card, and the only way past it was to
answer it. The README said Trellis asks for one thing at a time.

## Why

A gardener could not see the 3 or 4 tasks of a day together, so they could not pick which to do
first. The rest of the day hid behind "2 more after this", and the season hid behind a ring icon
with no word on it. Gardening apps show today as a short list, and a gardener expects that.

## What stays

- The day still holds a few tasks, never the season. `DAY_MAX_CARDS` in `apps/app/src/day/day.ts`
  is unchanged, and the order is the same: weather first, then late, then closing.
- Every answer is still given in place, with the same buttons as before.
- Only one task is open at a time, so the screen still has one set of answers on it.

## The season

- The control in the day's header reads "Season", with its icon. It is the only way in: the
  "Two more things before …" link under the day is gone.
- A season row opens a preview of its card inside the sheet. The preview has no answers. A task is
  answered on the day, not from the season.
- A month's count reads "5 tasks", so it is not read as a date.
- A job with more than one occurrence shows the date of the next one instead of "Ongoing".

## What this rules out

- Answering a task from the season sheet.
- Showing more of the season on the day than the day's own tasks.
- A task that is answered does not reopen from the list. Changing an answer is separate work.
