# 0108 — A planter is asked whether it has soil

This changes `decisions/0036`, which asked whether a container has soil in it of a bed and not of a
planter, and read a planter nobody answered as empty.

Picked on audit item W4. A planter added to a space showed "Soil in it already: Not set", because
nothing asked it.

## What was chosen

- Adding a container asks whether it has soil in it of a planter too, with the same words and
  choices as a bed.
- The answer is stored for a planter only when the planter is added after setup, where it is
  asked. Setup does not ask a planter, so setup still stores no soil answer for one.
- It can still be skipped. A skipped answer stores nothing.

## What it rules out

- Reading a planter added after setup as empty because nobody asked it.
