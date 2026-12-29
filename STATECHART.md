# Statechart

How a gardener moves through the Trellis journal, and how a task on today's page moves. Each chart comes from a TLA+ model. TLC, a model checker, walks every state the model can reach and checks each rule in every one of them. A rule is a promise the journal makes to a gardener. Sign-in is the cover, in flight.

The models are in `tools/statechart/models`. `pnpm statechart` writes this file again. `pnpm statechart:check` fails when this file is out of date. It also fails when a rule breaks that `tools/statechart/src/models.ts` does not list as broken, or when a listed rule starts to hold.

## How a gardener moves through the journal

Where a gardener lands, from the moment they open the journal until they reach today, the diary, a past page, or Settings. FEATURE-MAP.md shows every journal route. Sign-in is the cover, in flight.

```mermaid
---
title: "How a gardener moves through the journal"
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
  s1: Cover, sign in
  s2: Answering the setup questions
  s3: Today, on the journal page
  s4: Loading, while the first jobs are prepared
  s5: Diary, every past day
  s6: Settings
  s7: A past journal page
  [*] --> s0
  s0 --> s1: you open the app [signed out]
  s0 --> s2: you open the app [signed in, no saved garden]
  s0 --> s3: you open the app [signed in, the phone holds your garden]
  s1 --> s2: you sign in on the cover [no saved garden]
  s2 --> s4: you answer every setup question and tap Yes
  s3 --> s1: you sign out
  s3 --> s5: you open the diary
  s3 --> s6: you open Settings from today
  s4 --> s3: the garden is saved
  s1 --> s3: you sign in on the cover [your garden is on the phone or the account]
  s5 --> s3: you go back to today
  s5 --> s1: you sign out
  s5 --> s7: you tap a past day
  s6 --> s1: you delete the account or you sign out
  s6 --> s2: you delete the garden
  s6 --> s3: you go back to today
  s7 --> s3: you go back to today
  s7 --> s1: you sign out
  s7 --> s5: you go back to the diary
  class s1 blue
  class s2 yellow
  class s3 teal
  class s4 yellow
  class s5 teal
  class s6 teal
  class s7 teal
```

TLC reached 11 states and 20 steps. The chart draws 8 states and 19 arrows.

### Rules

- ✓ `OnlyTheCoverWhenSignedOut` holds. A signed-out gardener sees the cover, and no journal page behind it.
- ✓ `ASavedGardenOpensToday` holds. Today, the diary, a past page, and Settings open only when the phone holds a saved garden.
- ✓ `NoGardenStaysInSetup` holds. Setup and loading run only while the phone holds no saved garden.
- ✓ `NoDeadlock` holds. A gardener is never stuck: every screen has a way on.

### What the model leaves out

- Every setup step, and every Settings page. FEATURE-MAP.md has them.
- Cover sign-in, which is in flight while Clerk is replaced.
- A garden coming back on a new phone, which waits on a session the product API will accept.
- The crash screen, and the blank moment while the phone reads what it stored.

## How a task on today's page moves

The account writes each day's page, and the phone shows one task from it at a time. After a task is answered, the next waiting task replaces it. With no signal, the tasks already on the phone can still be answered, and the answers are sent when the signal returns.

```mermaid
---
title: "How a task on today's page moves"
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
    lg2: over
    lg3: empty
  }
  class lg0 blue
  class lg1 teal
  class lg2 tan
  class lg3 yellow
  s0: Asking the account for today, with nothing written on the page
  s1: Today's tasks could not be loaded
  s2: Nothing is written for today yet
  s3: One pending task on today's page
  s4: Did it
  s5: Not done
  s6: The written tasks for today are done
  [*] --> s0
  s0 --> s1: no signal, or no answer
  s0 --> s2: the account has no page for today yet
  s0 --> s3: today's page arrives
  s1 --> s0: a new day comes or the signal returns, or the phone asks again
  s2 --> s0: a new day comes
  s2 --> s1: the signal goes
  s2 --> s3: today's page arrives
  s3 --> s0: a new day comes
  s3 --> s4: you mark Did it
  s3 --> s5: you mark Not done
  s4 --> s6: no task remains
  s5 --> s6: no task remains
  s4 --> s3: the next task replaces it
  s5 --> s3: the next task replaces it
  s6 --> s0: a new day comes
  class s0 yellow
  class s1 yellow
  class s2 yellow
  class s3 blue
  class s4 teal
  class s5 teal
  class s6 tan
```

TLC reached 16 states and 43 steps. The chart draws 7 states and 15 arrows.

### Rules

- ✓ `AnAnsweredTaskLeavesThePage` holds. A task you have answered leaves today. The page does not keep showing it.
- ✓ `OneTaskAtATime` holds. Today's page shows one pending task, or none.
- ✓ `ATaskShowsOnlyOnItsOwnDay` holds. A task shows only on the day it was written for, so an old frost task is never shown as tonight's.
- ✓ `DoneMeansAWrittenPage` holds. Today's written tasks are called done only when a page was written for today and every task on it was answered.
- ✓ `NoDeadlock` holds. A task is never stuck: until the day ends, something can always happen next.

### What the model leaves out

- See more, How to, footnotes, and a photo taped to the task. FEATURE-MAP.md has them.
- The reason dialog after Not done, and a note or a photo with that answer.
- Changing a past page, and the warning that later tasks may be redone.
- The account rewriting later tasks after an answer.
- Two accounts on one phone. Each keeps its own page and its own unsent answers.

## Journal routes

These ids come from `native/shared/src/commonMain/kotlin/app/trellis/Route.kt`. FEATURE-MAP.md shows how a gardener reaches each one. `pnpm statechart:check` fails when a route here is missing from this file.

- `cover`
- `setup.location`
- `setup.location.typed`
- `setup.start`
- `setup.describe`
- `setup.space`
- `setup.space.outdoors`
- `setup.space.greenhouse`
- `setup.plants`
- `setup.plants.add`
- `setup.plants.catalogue`
- `setup.plants.start`
- `setup.container`
- `setup.spaces`
- `setup.time`
- `setup.review`
- `setup.loading`
- `today`
- `past`
- `diary`
- `settings`
- `settings.themes`
- `settings.units`
- `settings.notifications`
- `garden`
- `garden.add.plant`
- `garden.add.container`
- `garden.more.containers`
