# 0057 — The counter counts screens and the picture waits for the last one

This amends `decisions/0018` and `decisions/0029`, and changes the garden preview of the setup
frame.

## The counter counts screens

The frame says "N of M", with one equal segment per screen. A screen is one draw of the flow, so
"1 of 7" no longer holds across three place screens. The segments up to and including the
screen the gardener is on are filled.

`stepProgress` in `apps/app/src/garden/flow.ts` reads the same table `nextAfter` walks. The
catalogue and the type-your-town screen are reached sideways, so they draw no screen of their
own and hold the count where the screen they hang off left it.

M follows the answers. Choosing a greenhouse adds its three questions, and choosing indoors
drops the goal. The route screen counts as drawn on a first garden before any plant is picked,
so picking the first plant does not move M.

The phase names are gone from the frame. `decisions/0018` put the name of the phase over the
bar; with a segment per screen, the title of the screen says where the gardener is.

## Back is an arrow in the frame

The back arrow sits at the left of the counter, on every step that has a way back. The foot holds
only the button that moves on. The foot's Back button stays on the screens that draw their own
foot: adding a plant, and changing the city.

## The note is gone

`decisions/0029` put "This one stays as you set it." above the buttons. It was shown on the
place and space questions, and the place can be changed later in You. The band, the note and the
list of routes that carried it are removed. A step's foot holds only its buttons.

## The picture waits for the last step

Every step shows the one-line strip: the plant icons and the garden so far, on one line. The full
garden picture is drawn only on the last step. Before, it was drawn on every step that did not
list something.

A space with no plant in it is not drawn, and does not count in the strip. Before the first
plant is picked the strip said "1 planter".

## What this rules out

There is no per-phase width. A phase that is long no longer shows as a wide segment. Every screen
costs the same on the bar.
