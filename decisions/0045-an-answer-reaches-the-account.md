# 0045 — An answer reaches the account

Every answer a gardener gave lived only in the phone's answer log. Signing out erased it, a
reinstall lost it, and a second phone never saw it. The diary is drawn from that log, so the diary
went with it, while the removal sheet promised that the diary keeps everything. The captain chose to
sync answers and the diary and to restore them on sign-in.

## What is stored

`answers`, one row per answer as the phone logged it: the card's id, the moment, the kind of answer,
its days, and the card it answered. `record_answer` writes one. It keys on the gardener, the card
and the moment, so a retried request lands on the same row and costs nothing. Nothing updates or
deletes a row; deleting the account is the only thing that removes one.

The card is stored because the diary is drawn from it. A restored phone plans from today, so the
cards behind today are not in its plan, and without the stored card a past "Done" has nothing to be
drawn from. The card is a candidate, never prose, and nothing on the server reads it.

## How a card is named

The phone names a card by its own space and planting ids. Before an answer is sent, those are
swapped for the account's ids from the phone's ledger, and swapped back when an answer is read. So
two phones name the same card the same way, and a restored phone, whose ids are the account's,
places a past entry in the right bed. A card's id opens with its space id and its planting id, and
neither a phone's id nor a database uuid holds a colon, which is what lets the swap read them.

An answer to a card whose space or planting is still in the garden waits until that space and that
planting have account ids, because sending it sooner would name the card in a way no other phone
can. A space or planting that has left the garden will never get one, so its answers go with the
phone's own id. A space or planting waits only while the catch-up can give it an account id, and
the catch-up and the phone read that from one decision. A space waits unless the catch-up files it
as alike: the phone holds another space it cannot be told from, or the account holds more than one
it answers to. A planting waits only while its bed is in the account, its container has an account
id, and the account holds no unclaimed planting in that container written before plantings carried
the phone's own id. The catch-up links a planting only by that id, never by crop or status, and
writes it once when the account holds nothing under it. Otherwise the answers go with the phone's
own id too. A phone that cannot read the account sends nothing until it can.

## When it moves

The phone sends every answer the account does not yet hold, and reads every answer the account holds
each time the app comes to the front. An answer read back joins the log if the phone did not have
it. A Done's card is kept beside the log, even when the phone's plan holds that card, because a
Done ends only what its card showed; the card of the task's newest Done wins. The read
waits while the catch-up can still give a space or planting an account id, by the same decision the
sending reads, and runs again once the catch-up settles; read sooner, a restored phone logs each
answer under the account's ids and then again under its own. The account
screen warns before sign-out while any answer is still only on the phone.

## What this rules out

Answering through `tasks` and `set_task_status`. Those rows are what the engine promoted, and the
phone's cards are not among them, so there is nothing there to move.

Changing or withdrawing an answer on the server. A later answer is a new row, as it is in the log.

A space or planting reference on a row. Removing a bed or a plant would either be refused or take
the diary with it.
