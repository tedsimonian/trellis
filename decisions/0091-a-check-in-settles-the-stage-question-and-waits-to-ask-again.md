# 0091 — A check-in settles the stage question and waits to ask again

This amends `decisions/0047` and `decisions/0087`. A check-in that set a plant's stage left the
plant's open stage question on the list, so the gardener was asked what they had just answered. A
check-in left for later came back every day the app opened.

## What was chosen

A stage set that is not a move back withdraws the plant's unanswered, still-open stage question,
today's included. It withdraws no other card. Going back still withdraws the plant's other open
work as `0047` says.

A check-in shown and left for later is shown again only once three days have passed since it was
last shown. The phone records the day it was shown with the owed check-in. A new absence clears that
day, so the check-in it owes is shown at once.

## What this rules out

Asking the stage of a plant the gardener has just staged. Showing an unfinished check-in on every
opening.
