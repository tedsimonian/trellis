# 0048 — An answer is read once

`0045` had the phone read every answer the account holds each time the app came to the front. The
cost of that grows with every season a gardener keeps, and each answer carries its card.

## What was chosen

The phone keeps the latest `received_at` it has read, on the device. A read asks only for answers
received at or after that time, less ten minutes. A phone with no cursor, which is a new phone or
one just signed in, reads everything, and that read is the restore.

The cursor moves only after a read has been joined to the log, and never backwards. It is stored
on the device only once that log has been stored. Sign-out clears
it with the rest of the gardener's keys. A change to what the cursor holds needs a new
`ANSWER_READ_CURSOR_KEY` version; an unreadable cursor is read as none, which is a full read.

The read starts at the cursor rather than after it, because answers can share a `received_at`.
It starts before it, because Postgres stamps `received_at` when the transaction starts, so a row
can commit after a later one has been read. The overlap re-reads a few rows, and the log joins an
answer only once.

No index and no function change. A read filters on one gardener's rows, which is at most a few
thousand, and the primary key already finds them.

## What this rules out

Reading the account's answers whole after the first read. An answer that reaches the account more
than ten minutes after its `received_at` is not read until the next restore.
