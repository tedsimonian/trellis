# 0061 — An autumn sowing needs a winter it survives, and a short window is not shown as dates

Picked on the scenario audit, gap G11. A zone 5a plant list offered sweet pea "September 2 to
September 23", and nasturtium and parsley showed "May 3 to May 3".

A crop record may state `sowing.autumn_sowing_overwinters_from_zone`, the coldest USDA zone where
its autumn sowing lives through winter. With `late_sowing_habit: overwinters_from_autumn_sowing`,
a place below that zone gets no autumn window. Sweet pea states 7, marked low: no consulted source
gives a zone, and 7 is the coldest zone in Georgia and South Carolina, whose publications list the
fall sowing. A record without the field keeps its autumn window everywhere.

## What changes

The plant list and the held-sowing line show "You can sow it from X to Y" only when the window is
at least 7 days long. A shorter one shows nothing on the plant list. A held sowing says when the
time to sow starts. A window that crosses a calendar year names the year on both dates.

## What stays

- Which windows count as passed or silenced is unchanged: low-confidence maturity figures already
  silence a window in the engine.
