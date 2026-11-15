# 0107 — Show all adds every waiting task

This amends `decisions/0064`, which had the button add up to `DAY_MAX_CARDS` more. The day header
counts every task in the day, so a button that added only some of them gave a second number that
did not match the first.

## What was chosen

- The day's list still opens with at most `DAY_MAX_CARDS` tasks.
- When that list is answered and more tasks are open today, the button reads "Show all 9" and one
  tap adds all 9.
- The header, the button and the foot read one count of the waiting tasks.

## What it rules out

- A button that has to be tapped again to reach the rest of the day.
- A header total that differs from what the button shows.
