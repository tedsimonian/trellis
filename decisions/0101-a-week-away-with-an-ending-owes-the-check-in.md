# 0101 — A week away with an ending owes the check-in

This amends `decisions/0087`. A plant ended in an absence of seven to thirteen days kept its mark,
and the gardener had no way to say it was still growing.

## What was chosen

- An absence of seven days or more owes the check-in. `awayCheckIn` in `apps/app/src/day/away.ts`
  shows it after fourteen days or more, as before, and after seven to thirteen days only when a plant
  ended in the absence.
- Every ending counts, including one that awaits an answer. That is the plant the check-in lets the
  gardener mark Still growing.
- A short absence with no ending is cleared without a check-in, but only once the season has grown
  for today. Before that, an ending in the absence may not be written yet.

## What this rules out

- A Still growing control on the plant's own screen.
- Naming the endings on the return line with no way to answer them.
