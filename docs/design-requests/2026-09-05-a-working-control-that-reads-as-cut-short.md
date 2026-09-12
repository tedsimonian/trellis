# A working control that reads as cut short

**A record of what was asked on 5 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 5 September 2026, out of the captain's playtest of the same day.
It records a departure from three published cards so that the departure is on the record rather than silent.
It is not an argument for reversing it: the captain's instruction overrules the cards and the app follows the captain.

## What the captain read

"When we see the loading indicator on the CTA buttons it truncates the text.
This shouldn't be happening as the text is very short.
So instead have the loading indicator more to the right and let it fit the full text.
You should only be truncating if the text is very long."

## What was really happening

Nothing was truncated, and nothing ever had been.

`apps/app/src/ui/working-label-fits.test.ts` measures every working label it can answer for against the narrowest control it can be drawn in, at the 360dp floor, in the pinned face, which is ten of the eleven this product draws; the Google control is the eleventh, and it is held by its own box in `ui/google-button.test.tsx` against Google's published specification.
The longest of those ten is `Taking it out...` at 105.08dp against the 224dp its control leaves it, and `Signing you out` is 102.21dp against the same.
So the widest working label that file measures spends under half the room it is given.
No control carries `numberOfLines`, and `ChoiceRow`, which is the one place a control is drawn at half a column's width, has no working state at all.

What the captain read as truncation is the arrangement itself.
The label and the three pips were drawn as one line and centred together with a 4dp gap between the last word and the first pip.
Nine of the eleven working labels this product draws already end in three dots, which are six of its eight distinct strings, and `Signing you out` and `Signing you in` are the two that do not.
So `Planting it...` followed by three more dots is a sentence that appears to have been shortened twice.
The captain's reading is a fair reading of that drawing, and the drawing is what moved.

## What the cards draw

`screens-sign-in.html` draws it in markup, on the working Google control:

    <span style="display:inline-flex;gap:4px;align-items:center">Signing you in<span …opacity:.9"></span><span …opacity:.55"></span><span …opacity:.25"></span></span>

So the pips sit inside the label's own inline box, four after the last word, and the whole group is centred as one.
`component-controls.html` states the same arrangement for the primary and the choice, and `component-sign-out.html` for the outlined control, which is where the app took it from.
`ds-shared.css` records the pips' own figures beside the day's progress pips, at 6px in `currentColor`, and notes that the two components share the name `.pips` and are different things.

## What the app draws now

The three pips are a mark of the control's own, placed at the trailing end of the room the label has, and the label keeps the whole of that room.

`WORKING_MARK` in `apps/app/src/ui/controls.tsx` is the placement and `apps/app/src/ui/working-mark.ts` holds the figures.
Nothing about the pips themselves moved: the same three sizes, the same gap, the same three opacities, still static, still in the label's own ink.

The mark is placed rather than laid out beside the words, and that is the one part of the card this change keeps rather than departs from.
`screens-sign-in.html` states the rule in its own words, that "the mark stays where it was, so nothing on the control moves sideways at the moment it is being watched".
A flex sibling takes its width out of the label's, so the label would step sideways at the moment the gardener pressed.
Placed at the trailing inset, the label stands exactly where it stood at rest.

The inset is the control's own horizontal padding, so the mark lines up with the far end of the room the label has rather than with the glass.
Google's control passes Google's own inset instead of a token, because every figure on that control is Google's.
A marked choice that keeps its glyph already carries a tick at the far end, so the mark stands in front of it: the inset, the tick and the gap between them.
Nothing in the product draws a choice that is marked and mid-act at once, so that figure is derived rather than left to collide the day one is.

## What the app did not change

It did not add `numberOfLines` to any control.
Nothing truncates today, and adding it would introduce truncation where the app currently wraps, which is the opposite of what was asked for.

It did not change a single working label.
The captain asked for the indicator to move, not for the verbs to say less, and the three dots at the end of nine of the eleven are the product's own voice rather than an artefact.

It did not make the control a spinner, and it did not grey it out.
Both are refused by name on the controls card and by `AGENTS.md`, and neither was in question.

## What the system needs to settle

**Where the pips stand on a working control.**
The three cards draw them after the last word and the app now draws them at the control's trailing edge, and only one of those can be the published arrangement.
If the cards are to keep the pips beside the label, this is the item to say so on, and the app will need the captain's answer as well, since the move is theirs.
If the trailing mark is the answer, the cards need the inset: what it is on each of the three controls, and what it is on a choice that already carries a tick at that end, none of which they draw today.

**Whether the pips are punctuation or a mark.**
The old arrangement made them the last three characters of the label, which is what made an ellipsis read as one; the new one makes them a mark the control carries, in the way a chevron or a tick is.
That is a change of what the component is, not only of where it is, and the wording on all three cards is written for the first reading.

**Where a working label runs out of room.**
The app measures every label it writes and every one fits with room to spare, and what is not measured is a phone whose text scale is turned well up: the label grows with the setting and the mark does not, so past roughly twice the base size a long label would reach the mark.
The old arrangement wrapped instead, and pushed the pips down with the words.
No label in the product is near that today, and the cards state no behaviour for it either way.
