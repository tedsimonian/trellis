# 0053 — A windowsill is offered herbs that may struggle

Amends `decisions/0041`. Picked on the product audit, gap 14.

0041 judged light indoors by the grow light alone. A gardener with a window and no grow light was
refused every plant and saw an empty list, though that is the most common indoor gardener.

## What changes

When the shortlist would be empty because every crop needs a grow light, it offers the herbs
instead: basil, cilantro, dill and parsley. Each is marked "May struggle" with the line "Needs a
grow light. A window alone may not give it enough light." The screen says so in one short note.

Only herbs are offered. They are the plants the sources name as growing on a bright windowsill.
Lettuce and the other leaf crops stay in the full plant list under "May struggle".

## What stays

- A grow light still meets every crop, and the list is as before.
- The judgement in `indoorLightMet` is unchanged.
- A crop marked `'no'` indoors is still refused.
