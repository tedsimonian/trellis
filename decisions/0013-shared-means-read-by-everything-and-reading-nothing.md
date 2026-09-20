# 0013 — Shared means read by everything and reading nothing

`decisions/0012` left `account/` as the one shared directory that was not a leaf, and both remaining
two-way pairs were its. This closes that, and with it the question `decisions/0008` opened.

`account/` was never shared. It read four feature edges and two features read it back, which is a
feature's behaviour. The `SHARED` label was the only reason the both-ways rule did not report
`account` ↔ `you` and `account` ↔ `removal`. Neither pair had been judged and found acceptable;
neither had been looked at.

Both turned out to be one file each.

- **`account-writes.ts` moved to `backend/`.** It is a single-flight write coordinator — one write
  in the air at a time, the rest dropped — that takes the write as a callback and knows nothing
  about an account beyond three labels for the failure log. `you/use-reach.ts` and
  `you/use-time-investment.ts` read it, which was the whole of `you` → `account`.
- **The wait budget moved to `account/`.** `withinTheWaitBudget` bounds how long a sign-out may
  take. It sat in `removal/budget.ts` because deleting an account was its first caller, and it was
  the whole of `account` → `removal`. `EndSessionCall` went with it into `account/sign-out.ts`,
  beside the outcome it returns.

Two-way directory pairs are now zero, from twelve when `decisions/0010` counted them.

## One rule, not two

With `account/` out, `SHARED` and `LEAVES` held the same nine names. Keeping both would have been
one list written twice, so `LEAVES` is gone and the rule reads off `SHARED` directly: **a shared
directory reads no feature.** That is what shared means here — read by everything, reading nothing
back — and it is now the same sentence in the README, in the check and in this record.

## The both-ways rule covers every directory

It asked only about features, so a pair with a shared directory was invisible to it. `decisions/0010`
said so about `store/` in as many words. It now asks about every directory under `apps/app/src`,
which it can, because there are none left to report. Proved by making `ui/` and `layout/` import
each other: the old rule saw nothing and the new one fails.

## What is still outside every rule

`screens/` and the three files at the `src/` root compose the directories. Nothing reads them back,
`decisions/0010` holds that rule, and the both-ways rule now covers `screens/`. It cannot cover the
root files: a crossing is between two directories and a root file is in none, so it never reaches
the pair rule. What holds them is the separate `intoShell` rule, that no directory imports a file at
the root. The remaining judgement the gate cannot make is which direction survives when two
directories do reach each other; the check names the pair and leaves that to a person.
