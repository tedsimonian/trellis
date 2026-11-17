# Statechart

How a gardener moves through Trellis, and how a frost card moves through its life. Each chart comes from a TLA+ model. TLC, a model checker, walks every state the model can reach and checks each rule in every one of them. A rule is a promise the app makes to a gardener.

The models are in `tools/statechart/models`. `pnpm statechart` writes this file again. `pnpm statechart:check` fails when this file is out of date. It also fails when a rule breaks that `tools/statechart/src/models.ts` does not list as broken, or when a listed rule starts to hold.

## How a gardener moves through the app

Where a gardener lands, from the moment they open the app until they reach the four tabs. FEATURE-MAP.md shows every screen inside the tabs.

```mermaid
---
title: "How a gardener moves through the app"
---
stateDiagram-v2
  classDef bugPath stroke:#1680f3,stroke-width:2.5px
  classDef blue fill:#c3e0ff,color:#1c1c1c
  classDef orange fill:#f0d3bf,color:#1c1c1c
  classDef purple fill:#e3d5ff,color:#1c1c1c
  classDef yellow fill:#f0dcbf,color:#1c1c1c
  classDef teal fill:#bfe3df,color:#1c1c1c
  classDef tan fill:#e5d9ce,color:#1c1c1c
  classDef pink fill:#ffcbe6,color:#1c1c1c
  state "Legend" as legend {
    lg0: signed out
    lg1: signed in, no garden yet
    lg2: signed in with a garden
  }
  class lg0 blue
  class lg1 yellow
  class lg2 teal
  s0: Opening the app
  s1: Answering the setup questions
  s2: Reading your garden from your account
  s3: Welcome back, sign in
  s4: In the app, on the Tasks, Garden, Diary and You tabs
  s5: Save your garden
  s6: No garden on this account, set one up
  s7: Can't load your garden
  [*] --> s0
  s0 --> s1: you open the app [first time on this phone]
  s0 --> s2: you open the app [signed in, the phone holds no garden]
  s0 --> s3: you open the app [you signed out on this phone]
  s0 --> s4: you open the app [signed in, the phone holds your garden]
  s1 --> s5: you answer every question
  s1 --> s3: you tap Already have an account? Sign in
  s2 --> s6: your account has no garden
  s2 --> s7: the garden cannot be read
  s3 --> s2: you sign in with Google or Apple
  s3 --> s1: you tap Back or Start a new garden
  s2 --> s4: your garden comes back from your account
  s4 --> s1: you delete your account
  s4 --> s3: you sign out
  s4 --> s6: you remove your last space
  s5 --> s1: you tap Back
  s5 --> s2: you sign in with Google or Apple
  s6 --> s3: you tap Use another account
  s6 --> s4: you finish setting up
  s7 --> s2: you tap Try again
  s7 --> s3: you sign out
  class s1 blue
  class s2 yellow
  class s3 blue
  class s4 teal
  class s5 blue
  class s6 yellow
  class s7 yellow
```

TLC reached 46 states and 101 steps. The chart draws 8 states and 20 arrows.

### Rules

- ✓ `NeverAskedToSetUpAgain` holds. A gardener whose account already holds a garden is never asked to set one up again.
- ✓ `ASetUpIsNeverDroppedQuietly` holds. If you answer the setup questions and then sign in to an account that already has a garden, the app keeps that garden and tells you it set your new answers aside.
- ✓ `OnlyASignedInGardenerSeesAGarden` holds. Only a signed-in gardener reaches the tabs, and only with a garden on the phone.
- ✓ `NoDeadlock` holds. A gardener is never stuck: every screen has a way on.

### What the model leaves out

- Every screen inside the tabs. FEATURE-MAP.md has them.
- A sign-in that fails or that you cancel. You stay where you were.
- A sign-out or an account deletion that fails part way.
- The crash screen, and the blank moment while the phone reads what it stored.

## How a frost card moves through its life

One frost card for one plant, as the phone plans the season again each time a forecast comes in. The model runs four days, and the frost night is one of the first three. Only weather cards, like this one, can be swapped or taken off. Any other card is answered or missed.

```mermaid
---
title: "How a frost card moves through its life"
---
stateDiagram-v2
  classDef bugPath stroke:#1680f3,stroke-width:2.5px
  classDef blue fill:#c3e0ff,color:#1c1c1c
  classDef orange fill:#f0d3bf,color:#1c1c1c
  classDef purple fill:#e3d5ff,color:#1c1c1c
  classDef yellow fill:#f0dcbf,color:#1c1c1c
  classDef teal fill:#bfe3df,color:#1c1c1c
  classDef tan fill:#e5d9ce,color:#1c1c1c
  classDef pink fill:#ffcbe6,color:#1c1c1c
  state "Legend" as legend {
    lg0: waiting
    lg1: answered
    lg2: taken off
    lg3: over
    lg4: Breaks AnAnsweredCardStays or SilenceIsNotAThaw
    lg5: Breaks NeverTakenOffOnItsLastDay in some cases
    lg6: Path to the AnAnsweredCardStays or NeverTakenOffOnItsLastDay or SilenceIsNotAThaw bug
  }
  class lg0 blue
  class lg1 teal
  class lg2 orange
  class lg3 tan
  class lg4 breaks
  class lg5 mayBreak
  class lg6 bugPath
  s0: New on today's list
  s1: Taken off, the night will be clear
  s2: Done
  s3: Put off until tomorrow
  s4: Still on the list from an earlier day
  s5: Gone, though the forecast only went quiet
  s6: The night passed with no answer
  s7: Swapped for a card for the new frost night
  s8: Your answered card is gone
  [*] --> s0
  s0 --> s1: a new forecast says the night will be clear [unless it is the frost night and the card came on an earlier day]
  s0 --> s2: you tap Done
  s0 --> s3: you tap Not today
  s0 --> s5: a new forecast says nothing about the night
  s0 --> s6: the night passes
  s0 --> s7: a new forecast moves the frost to another night
  s0 --> s4: a new day comes
  s2 --> s8: a new forecast no longer says frost for that night [the card came today]
  s3 --> s1: a new forecast says the night will be clear [unless it is the frost night and the card came on an earlier day]
  s3 --> s5: a new forecast says nothing about the night
  s3 --> s6: the night passes
  s3 --> s7: a new forecast moves the frost to another night
  s4 --> s2: you tap Done
  s4 --> s3: you tap Not today
  s4 --> s6: the night passes
  s4 --> s7: a new forecast moves the frost to another night
  s3 --> s4: a new day comes
  s4 --> s1: a new forecast says the night will be clear [unless it is the frost night and the card came on an earlier day]
  classDef breaks fill:#ffecee,stroke:#e72e3b,stroke-width:2.5px,color:#cd2834
  classDef mayBreak fill:#fff3e6,stroke:#e8730c,stroke-width:2.5px,color:#b85a06
  class s0 blue
  class s0 bugPath
  class s1 orange
  class s1 mayBreak
  class s1 bugPath
  class s2 teal
  class s2 bugPath
  class s3 blue
  class s4 blue
  class s5 orange
  class s5 breaks
  class s5 bugPath
  class s6 tan
  class s7 orange
  class s8 orange
  class s8 breaks
  class s8 bugPath
```

TLC reached 125 states and 217 steps. The chart draws 9 states and 18 arrows.

### Rules

- ✗ `AnAnsweredCardStays` breaks. A card you have answered stays as you left it. It is never taken off or swapped for another. The shortest path:

  0. New on today's list
  1. you tap Done: Done
  2. a new forecast no longer says frost for that night [the card came today]: Your answered card is gone

  Why: Each new forecast makes the cards that came today again from scratch, and that step does not keep the ones you answered.

- ✗ `NeverTakenOffOnItsLastDay` breaks. A frost card is never taken off on its own last day, the day of the frost night. The shortest path:

  0. New on today's list
  1. a new forecast says the night will be clear [unless it is the frost night and the card came on an earlier day]: Taken off, the night will be clear

  Why: On this path the frost night is tonight and the card came today. Each new forecast makes the cards that came today again from scratch, and the guard for a card on its last day protects only cards from earlier days.

- ✗ `SilenceIsNotAThaw` breaks. A card leaves only when a forecast says the night will be clear or moves the frost to another night. A forecast that says nothing about the night is no reason to take it off. The shortest path:

  0. New on today's list
  1. a new forecast says nothing about the night: Gone, though the forecast only went quiet

  Why: Each new forecast makes the cards that came today again from scratch. When the forecast says nothing about the night, the card is not made again, and nothing takes it off on purpose. It is simply gone.

- ✓ `NoDeadlock` holds. A card is never stuck: until the season ends, something can always happen next.

### What the model leaves out

- Every card but the first. A forecast that moves the frost makes a new card for the new night, and the model does not follow it.
- Pick a day, and the check-ins after the night, such as Covered and Brought in.
- The seconds after you answer while you can still tap Undo. The phone does not count the answer until then, so a forecast in those seconds may treat the card as unanswered. Nobody has replayed this.
- A new card for another night that arrives already marked answered. `pnpm verify:frost-cards` checks for that.
- Cards the server makes. The model follows the phone, which plans the season again on its own.
