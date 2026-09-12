# A pick made behind the escape route: where it goes when the gardener comes back

**A record of what was asked on 14 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 14 August 2026, fixing a defect the captain hit on a real phone: "Adding plants is not straight forward when you are late in the season, if you select one from a list, it does not show up, it just shows plant the ticked."

## What happened

The gardener set a garden up in mid-August.
Every crop in the catalogue had run out of year, so the shortlist at step 7 offered nothing and drew the empty state the previous request already covers.
They took the escape route to the full list, pressed "Grow it anyway" on a crop, and the app closed the list and put them back on step 7.

Step 7 drew what it had been given to draw, which was the shortlist.
The shortlist was still empty, so the screen looked exactly as it had before the pick.
The only visible consequence of the choice was the count on the button changing from "Plant the three I ticked" to "Plant the four I ticked".

That is a screen that takes an answer and shows nothing back.

## 1. The plant list's carry-forward rule is written in one direction only

`scenario-plant-list.html` states the rule for the journey out.
The shortlist is carried into the plant list's own first group "so the gardener never loses what they already ticked", drawn under `ALREADY TICKED · n`.

It writes nothing for the journey back.
A crop chosen with "Grow it anyway" is the gardener's own choice, made against the product's advice, and the screen that counts those choices on its own button is the one screen that cannot show them.

The app extends the rule symmetrically and marks the extension where it is made, in `apps/app/src/screens/onboarding/crops.tsx`.
A crop the gardener ticked that the shortlist did not offer is drawn on step 7, under the plant list's own `ALREADY TICKED · n` heading, above whatever the shortlist did offer.

Nothing new is drawn and nothing new is written.
The rows are the shortlist's own pick control, the heading is the plant list's own group heading, and both are vocabulary the system already publishes.
The rows are controls rather than statements, so unticking works there, which is the point of putting them on the screen at all.

**What the system needs to settle:** whether that is the right group heading for a crop the product advised against, or whether the system wants a second heading naming the choice rather than the state.
The app chose the existing one because inventing a heading is the failure the design system exists to prevent, and because the fact it states is true: the crop is already ticked.

## 2. A struggle reason and its constraint were being written twice

The same screen drew a caption under each crop the place cannot grow.
Three of the six reasons already opened with their own constraint, and the app prefixed a separate label in front of all six, so a gardener late in the season read:

> Too late this year. Too late to start this year. It needs 70 days and your first frost is around 14 October.

`scenario-plant-list.html` draws one caption under the crop name and no separate label beside it.
So the label is gone and the three sentences that did not open with their constraint now do, which puts all six in one shape:

| Constraint      | The sentence the app writes                                                                |
| --------------- | ------------------------------------------------------------------------------------------ |
| Out of year     | `Too late to start this year. It needs 70 days and your first frost is around 14 October.` |
| Not deep enough | `Not deep enough. It wants 12 in of soil and this one is 6 in.`                            |
| Not enough sun  | `Not enough sun. It wants 6 hours of sun a day and this one is reckoned at 3.`             |
| Wrong container | `Wrong container. It cannot be grown in a window box.`                                     |

**What the system needs to settle:** nothing here is new vocabulary, but the caption is the product speaking about a crop it is declining to recommend, and the system has never drawn that sentence at more than one crop at a time.
A screen with six of them in a column is a shape the card does not show.

## 3. The button at the end of the flow says nothing for the eight seconds it runs

Not this screen's own defect, but found from it and fixed with it.
It is written up where it is made, in `apps/app/src/onboarding/ending.ts`, and it needed no extension: the design system had already written both halves.
A control mid-act draws its working state and is never greyed out, and a failure the app has to say is the ruled card above the control that failed.

The system does not draw either of them on an onboarding foot, so this is a note rather than a request: the two components were reused as published.
