# 0100 — The setup strip scrolls at large text

This amends `decisions/0057` and `decisions/0072`, which pinned the one-line strip under the step
bar on every step from step 2.

At 200% text the pinned strip took about 225dp of a 640dp window.

## What changes

- At 130% text or more, or in a window under 700dp tall, the strip is the first child of the
  step's scroll view and scrolls away with the content.
- Otherwise the strip stays pinned under the step bar.
- The scroll edge sits under the step bar whenever the strip scrolls.

## What this rules out

- A pinned strip that takes a third of a short or enlarged screen.
