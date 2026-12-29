# Feature map

Every feature a gardener can use in Trellis, how they get to it, and what proves it works. Start at "You open Trellis" and follow the arrows. An arrow's words are what the gardener taps or what happens.

Each box ends with its proof:

- ✓ names one proof per line: a test file, a check you run with `pnpm`, or a step in a verification skill under `.claude/skills`, written skill › feature › step.
- ✗ unproven means nothing checks it yet. That is a gap, not a promise. These boxes have a dashed orange border.

`pnpm feature-map:check` fails when a screen or a navigation route in `apps/app` is missing from this map, or when a proof it names does not exist. A box whose id is a route, such as `GardenStack_Plant`, stands for that route. A `click` line names the screen file behind a box.

The rebuild keeps each account's plants, garden spaces, credits, and any other offering limit in `rebuild.add_ons`. A signed-up account starts on the free tier: one garden space and up to 10 plants. Friends and family, a Trellis role stored on the person, hold unlimited garden spaces and plants. An admin can raise a free account's limits from the admin dashboard with no payment and no plan upgrade. An upgrade keeps the higher of the new plan and the limit the account already holds.

The native journal opens on today's page after setup. That page shows one pending task, the garden's local day, and the weather only when a reading is present. Sample frost and watering lines are not today's coaching. An unfamiliar word uses a dotted underline and opens a note. Not done opens a sticky-note dialog. A swipe or a button can mark Did it or Not done. The how-to link and copy come from the task. Photos are taped to that task. Settings opens from today's page. Changing a past page warns that later tasks may be redone, then rewrites the diary line.

```mermaid
flowchart LR
  classDef unproven fill:#fff3e6,stroke:#e8730c,stroke-dasharray:4 3,color:#1c1c1c
  open([You open Trellis])

  journal_today["Today's journal page: one pending task, the garden day, weather only when known<br/>✓ JournalTaskTest.kt<br/>✓ TodayPlanTest.kt<br/>✓ JournalPageTest.kt<br/>✓ GardenDayTest.kt"]
  journal_note["An unfamiliar word: dotted underline opens a note<br/>✓ JournalPageTest.kt"]
  journal_not_done["Not done: a sticky-note dialog asks why<br/>✗ unproven"]:::unproven
  journal_settings["Settings from today's page<br/>✗ unproven"]:::unproven
  journal_past["A past page: Change warns that later tasks may be redone<br/>✗ unproven"]:::unproven

  subgraph start [Getting started]
    setup_place["Where is your garden?<br/>✓ verify-trellis › first-setup › Place<br/>✓ verify-trellis › first-setup › Choose the place<br/>✓ derive.test.ts<br/>✓ frost-date-guard.test.ts<br/>✓ southern-season.test.ts"]
    setup_space["What kind of space<br/>✓ verify-trellis › first-setup › Space"]
    setup_sun["How much sun it gets<br/>✓ verify-trellis › first-setup › Sun<br/>✓ light.test.ts"]
    setup_plants["Choose plants<br/>✓ verify-trellis › first-setup › Plants<br/>✓ shortlist.test.ts<br/>✓ cant-plan-yet.test.ts"]
    setup_start["Seeds or young plants<br/>✓ verify-trellis › first-setup › Start method<br/>✓ starting-route.test.ts"]
    setup_planters["Planters and their size<br/>✓ verify-trellis › first-setup › Planters<br/>✓ containers/planter-size.test.ts"]
    setup_time["Your time each week<br/>✓ verify-trellis › first-setup › Time"]
    setup_save["Save your garden<br/>✓ verify-trellis › first-setup › Save prompt<br/>✓ verify-trellis › first-setup › Back out<br/>✓ publish-garden.test.ts<br/>✓ built-space.test.ts"]
    sign_in["Welcome back: email and password on the journal cover. Sign-in stores a Supabase session. With no signal you stay signed in, and only a refusal from Supabase signs you out.<br/>✓ SessionTest.kt<br/>✓ AuthSessionTest.kt"]
    google_sign_in["Sign in with Google on the journal cover. Sign-in stores a Supabase session.<br/>✗ unproven"]:::unproven
    garden_token["Phone garden reads still need a rebuild snapshot parser. Sign-in stores a Supabase session and asks GET /garden with that token. A signed-in phone may also talk to Supabase with the same session.<br/>✓ SessionTest.kt<br/>✓ LiveServicesTest.kt"]
    out_of_reach["Can't load your garden: Try again<br/>✗ unproven"]:::unproven
    account_setup["No garden on this account: set one up<br/>✗ unproven"]:::unproven
    restore["Your garden comes back on a new phone<br/>✗ unproven"]:::unproven
    kept_note["Your account already had a garden: a note says your new answers were set aside<br/>✗ unproven"]:::unproven
    native_setup_start["Native journal: is this garden already growing?<br/>✓ SetupDraftTest.kt<br/>✓ RouteTest.kt"]
    native_setup_describe["Native journal: describe a garden already underway, by text or speech<br/>✗ unproven"]:::unproven
    native_setup_seeds["Native journal: seeds or young plants<br/>✓ SetupDraftTest.kt"]
    native_setup_time["Native journal: time stays unanswered until chosen<br/>✓ SetupDraftTest.kt<br/>✓ SetupTruthTests.swift"]
    native_setup_place["Native journal: a place must match a real lookup hit<br/>✓ SetupDraftTest.kt<br/>✓ SetupTruthTests.swift"]
    native_setup_save["Native journal: today opens only after the local garden is saved<br/>✓ SetupDraftTest.kt"]
    native_mint["Native journal: unanswered mint facts stay null<br/>✓ SetupDraftTest.kt<br/>✓ SetupTruthTests.swift"]
    native_garden_book["Native journal: this garden lists spaces, containers, and plants, and can add them under the free limits<br/>✗ unproven"]:::unproven
  end

  open -->|setup finished| journal_today
  journal_today -->|tap an underlined word| journal_note
  journal_today -->|Not done| journal_not_done
  journal_today -->|Settings| journal_settings
  journal_today -->|tap the date, then a past day| journal_past
  open -->|first time on this phone| setup_place
  open -->|you signed out on this phone| sign_in
  open -->|you signed out on this phone| google_sign_in
  open -->|signed in with a garden| RootStack_Tabs
  setup_place -->|choose the place| setup_space
  setup_space -->|Next| setup_sun
  setup_sun -->|Next| setup_plants
  setup_plants -->|Next| setup_start
  setup_start -->|Next| setup_planters
  setup_planters -->|Next| setup_time
  setup_time -->|Next| setup_save
  setup_place -->|Already have an account? Sign in| sign_in
  setup_place -->|Already have an account? Sign in| google_sign_in
  sign_in -->|Start a new garden| setup_place
  google_sign_in -->|Start a new garden| setup_place
  setup_save -->|sign in| RootStack_Tabs
  setup_save -->|sign in to an account with a garden| kept_note
  kept_note --> RootStack_Tabs
  sign_in -->|sign in with email and password| garden_token
  google_sign_in -->|sign in with Google| garden_token
  garden_token --> RootStack_Tabs
  sign_in -->|the account has no garden| account_setup
  google_sign_in -->|the account has no garden| account_setup
  sign_in -->|the garden cannot be read| out_of_reach
  google_sign_in -->|the garden cannot be read| out_of_reach
  out_of_reach -->|Try again| RootStack_Tabs
  account_setup -->|answer the setup questions| RootStack_Tabs
  sign_in -->|sign in on a new phone| restore
  google_sign_in -->|sign in on a new phone| restore
  restore --> RootStack_Tabs
  sign_in -->|signed in with no saved garden| native_setup_start
  native_setup_start -->|already growing| native_setup_describe
  native_setup_start -->|a new garden| setup_space
  native_setup_describe -->|Next| setup_space
  setup_plants -->|Next| native_setup_seeds
  native_setup_seeds -->|Next| setup_planters
  setup_time -->|Next, after a chosen time| native_setup_time
  native_setup_time -->|Yes| native_setup_save
  native_setup_save -->|local garden saved| RootStack_Tabs
  native_setup_place -->|matched place| native_setup_start
  native_mint --> native_setup_save
  RootStack_Tabs -->|This garden| native_garden_book

  RootStack_Tabs["The four tabs<br/>✗ unproven"]:::unproven
  RootStack_Tabs -->|Tasks| Tab_Tasks
  RootStack_Tabs -->|Garden| Tab_Garden
  RootStack_Tabs -->|Diary| Tab_Diary
  RootStack_Tabs -->|You| Tab_You

  subgraph tasks [Tasks]
    Tab_Tasks["Tasks tab<br/>✗ unproven"]:::unproven
    TasksStack_Tasks["Today's tasks, a few at a time, against your time<br/>✓ listing.test.ts<br/>✓ day-rank.test.ts<br/>✓ batch.test.ts<br/>✓ gardener-journey.test.ts"]
    TasksStack_Task["A task's details: how, why now, and its last day<br/>✓ window-labels.test.ts<br/>✓ card-copy.test.ts<br/>✓ stage-line.test.ts<br/>✓ frost-night.test.ts"]
    task_done["Done<br/>✓ worked.test.ts<br/>✓ gardener-journey.test.ts<br/>✓ pnpm verify:frost-cards"]
    task_when["When did you do it? Just now, Yesterday, Pick a day<br/>✗ unproven"]:::unproven
    task_not_today["Not today: asked again tomorrow<br/>✓ gardener-journey.test.ts"]
    task_undo["Undo an answer<br/>✗ unproven"]:::unproven
    task_covered["Covered or Brought in, on a frost night<br/>✓ confirmation.test.ts<br/>✓ protected-frost.test.ts"]
    task_every_day["I did this every day, while hardening off<br/>✓ worked.test.ts<br/>✓ hardening-gap.test.ts"]
    task_last_pick["That was the last pick<br/>✗ unproven"]:::unproven
    task_flowers["Watch for flowers, on a pollinating card<br/>✗ unproven"]:::unproven
    task_confirm["Did you do this? For a task from an earlier day<br/>✓ confirmation.test.ts<br/>✓ corrected.test.ts"]
    TasksStack_Move["I moved it: say where the plant went<br/>✗ unproven"]:::unproven
    season_sheet["Season: what comes when<br/>✓ sheet.test.ts<br/>✓ food-coming.test.ts"]
    too_late["Too late to plant this season<br/>✓ too-late-notice.test.ts"]
    away_check_in["Back after time away: check in<br/>✓ away-return.test.ts"]
    TasksStack_Resume["Resume tasks for a paused space<br/>✗ unproven"]:::unproven
    TasksStack_Setup["Set up a planter you were missing<br/>✓ container-spec.test.ts<br/>✓ setup-card.test.ts"]
  end

  Tab_Tasks --> TasksStack_Tasks
  TasksStack_Tasks -->|tap a card| TasksStack_Task
  TasksStack_Tasks -->|Done| task_done
  task_done -->|past its last day| task_when
  task_done -->|Undo| task_undo
  TasksStack_Tasks -->|Not today| task_not_today
  TasksStack_Tasks -->|a frost night card| task_covered
  TasksStack_Tasks -->|a hardening card| task_every_day
  TasksStack_Tasks -->|a harvest card| task_last_pick
  TasksStack_Tasks -->|a pollinating card| task_flowers
  TasksStack_Tasks -->|a task from an earlier day| task_confirm
  TasksStack_Tasks -->|I moved it| TasksStack_Move
  TasksStack_Tasks -->|Season| season_sheet
  TasksStack_Tasks -->|a plant it is too late for| too_late
  TasksStack_Tasks -->|you were away| away_check_in
  TasksStack_Tasks -->|Resume| TasksStack_Resume
  TasksStack_Tasks -->|a planter card| TasksStack_Setup

  subgraph garden [Garden]
    Tab_Garden["Garden tab<br/>✗ unproven"]:::unproven
    GardenStack_Garden["Your garden: every space and plant<br/>✓ stage-bar.test.ts<br/>✓ strip.test.ts"]
    GardenStack_Space["One space and its plants<br/>✗ unproven"]:::unproven
    GardenStack_Plant["A plant and its season<br/>✓ plant-timeline.test.ts"]
    GardenStack_ChangeCount["Change how many<br/>✓ change-count.test.ts"]
    GardenStack_Stage["Change how far along it is<br/>✓ corrected.test.ts"]
    GardenStack_MovePlant["Move it to another space<br/>✓ move.test.ts"]
    plant_end["End a plant, or bring it back<br/>✓ ended.test.ts"]
    GardenStack_AddPlanting["Add a plant<br/>✓ add-planting.test.ts<br/>✓ already-growing.test.ts"]
    GardenStack_AddContainer["Add a container<br/>✗ unproven"]:::unproven
    GardenStack_AddSpace["Add a space<br/>✓ unused-space-id.test.ts"]
    cap_reached["More than the free plan holds: adding waits<br/>✗ unproven"]:::unproven
    GardenStack_Settings["Settings for this space<br/>✓ goal.test.ts"]
    GardenStack_Sun["Sun<br/>✓ light-warnings.test.ts"]
    GardenStack_Goal["Growing for<br/>✓ goal.test.ts<br/>✓ edits.test.ts"]
    GardenStack_City["Location<br/>✗ unproven"]:::unproven
    GardenStack_Name["Name a space or container<br/>✗ unproven"]:::unproven
    GardenStack_Containers["Containers in this space<br/>✗ unproven"]:::unproven
    GardenStack_Container["One container<br/>✓ container-shallow.test.ts"]
    GardenStack_ContainerAnswer["Answer a question about a container<br/>✓ containers/planter-size.test.ts"]
    GardenStack_Setup["What you need to get<br/>✓ container-spec.test.ts"]
    GardenStack_Resting["Pause tasks for this space<br/>✗ unproven"]:::unproven
    GardenStack_ContainerResting["Pause tasks for a container<br/>✗ unproven"]:::unproven
    GardenStack_Resume["Resume tasks for this space<br/>✗ unproven"]:::unproven
    gone_note["What you opened is gone: a short note<br/>✗ unproven"]:::unproven
  end

  Tab_Garden --> GardenStack_Garden
  GardenStack_Garden -->|tap a space| GardenStack_Space
  GardenStack_Garden -->|tap a plant| GardenStack_Plant
  GardenStack_Space -->|tap a plant| GardenStack_Plant
  GardenStack_Plant -->|Change how many| GardenStack_ChangeCount
  GardenStack_Plant -->|Change how far along it is| GardenStack_Stage
  GardenStack_Plant -->|Move it| GardenStack_MovePlant
  GardenStack_Plant -->|More options| plant_end
  GardenStack_Space -->|Add a plant| GardenStack_AddPlanting
  GardenStack_Space -->|Add a container| GardenStack_AddContainer
  GardenStack_Garden -->|Add a space| GardenStack_AddSpace
  GardenStack_AddSpace -->|past the free plan| cap_reached
  GardenStack_Space -->|Settings for this space| GardenStack_Settings
  GardenStack_Settings -->|Sun| GardenStack_Sun
  GardenStack_Settings -->|Growing for| GardenStack_Goal
  GardenStack_Settings -->|Location| GardenStack_City
  GardenStack_Settings -->|Containers| GardenStack_Containers
  GardenStack_Settings -->|the name| GardenStack_Name
  GardenStack_Container -->|the label| GardenStack_Name
  GardenStack_Containers -->|add one| GardenStack_AddContainer
  GardenStack_Container -->|Add a plant| GardenStack_AddPlanting
  GardenStack_Containers -->|tap a container| GardenStack_Container
  GardenStack_Container -->|its size| GardenStack_ContainerAnswer
  GardenStack_Container -->|Pause tasks| GardenStack_ContainerResting
  GardenStack_Space -->|What you need to get| GardenStack_Setup
  GardenStack_Settings -->|Pause tasks| GardenStack_Resting
  GardenStack_Space -->|Resume tasks for this space| GardenStack_Resume
  GardenStack_Plant -->|it is no longer there| gone_note

  subgraph diary [Diary]
    Tab_Diary["Diary: what you did, and your firsts<br/>✓ firsts.test.ts"]
    diary_change["Change answer, for today's Done<br/>✓ taken-back.test.ts"]
  end

  Tab_Diary -->|Change answer| diary_change

  subgraph you [You]
    Tab_You["You tab<br/>✗ unproven"]:::unproven
    YouStack_You["Your settings<br/>✗ unproven"]:::unproven
    YouStack_City["Location<br/>✗ unproven"]:::unproven
    YouStack_Time["Your time<br/>✗ unproven"]:::unproven
    YouStack_Notifications["Notifications<br/>✗ unproven"]:::unproven
    YouStack_Sensors["Sensors<br/>✓ sensor-days.test.ts"]
    YouStack_ConnectEcowitt["Connect an Ecowitt station<br/>✓ connect.test.ts<br/>✓ engine-routes.test.ts<br/>✓ verify-trellis › engine-routes › Sensors"]
    YouStack_Sensor["One sensor and its rain this week<br/>✓ rain-week.test.ts"]
    YouStack_AddSensor["Add a sensor: no tap opens this screen<br/>✗ unproven"]:::unproven
    YouStack_Account["Account: Sign out, Delete account<br/>✗ unproven"]:::unproven
    units["Measurements and Temperature<br/>✓ units.test.ts"]
    theme["Theme<br/>✗ unproven"]:::unproven
    usage_sharing["Share usage data<br/>✗ unproven"]:::unproven
  end

  Journal_Settings["Settings: Journal themes, Units, Notifications, Delete account<br/>✗ unproven"]:::unproven
  about_pages["Privacy policy, Help and feedback, Open-source licences: open in the browser<br/>✓ SitePagesTest.kt<br/>✓ SitePagesTests.swift"]

  Tab_You --> YouStack_You
  YouStack_You -->|Location| YouStack_City
  YouStack_You -->|Your time| YouStack_Time
  YouStack_You -->|Notifications| YouStack_Notifications
  YouStack_You -->|Sensors| YouStack_Sensors
  YouStack_Sensors -->|Add a sensor| YouStack_ConnectEcowitt
  YouStack_Sensors -->|tap a sensor| YouStack_Sensor
  YouStack_You -->|Account| YouStack_Account
  YouStack_You -->|Measurements, Temperature| units
  YouStack_You -->|Theme| theme
  TasksStack_Tasks -->|Settings| Journal_Settings
  Journal_Settings -->|Privacy policy, Help and feedback, Open-source licences| about_pages
  Journal_Settings -->|Delete account| RootStack_Remove
  YouStack_You -->|Share usage data| usage_sharing

  subgraph native_android [Android journal]
    native_android_settings["Settings shows the app version<br/>✗ unproven"]:::unproven
  end

  subgraph removing [Removing]
    RootStack_Remove["Remove a plant, container, space or your account<br/>✗ unproven"]:::unproven
    delete_account["Your account is deleted<br/>✓ remove.test.ts<br/>✓ engine-routes.test.ts<br/>✓ verify-trellis › engine-routes › Identity"]
    start_over["You removed your last space: set a garden up again<br/>✗ unproven"]:::unproven
  end

  GardenStack_Plant -->|Remove it| RootStack_Remove
  GardenStack_Settings -->|remove the space| RootStack_Remove
  GardenStack_Container -->|remove it| RootStack_Remove
  TasksStack_Task -->|take it out| RootStack_Remove
  YouStack_Account -->|Delete account| RootStack_Remove
  RootStack_Remove -->|your account| delete_account
  RootStack_Remove -->|the last space| start_over

  subgraph background [Without a tap]
    daily_message["A daily message with today's tasks<br/>✓ digest.test.ts<br/>✓ timezone.test.ts"]
    frost_push["A frost warning on your phone<br/>✗ unproven"]:::unproven
    gauge_rain["Rain from your gauge counts as watering<br/>✓ rain-days.test.ts<br/>✓ sensor-days-replan.test.ts"]
    answer_sync["Your answers reach your account<br/>✓ harvest-done-sync.test.ts<br/>✓ read-cursor.test.ts<br/>✓ sow-again-sync.test.ts"]
    crash["Something went wrong: a crash screen<br/>✗ unproven"]:::unproven
  end

  YouStack_Notifications -->|turn on| daily_message
  YouStack_Notifications -->|turn on| frost_push
  YouStack_Sensor -->|a rainy day| gauge_rain
  task_done -->|saved| answer_sync

  click setup_place "apps/app/src/screens/onboarding/onboarding-screen.tsx"
  click sign_in "apps/app/src/screens/sign-in-screen.tsx"
  click out_of_reach "apps/app/src/screens/garden-out-of-reach-screen.tsx"
  click TasksStack_Tasks "apps/app/src/screens/tasks/tasks-screen.tsx"
  click TasksStack_Task "apps/app/src/screens/task-detail-screen.tsx"
  click TasksStack_Move "apps/app/src/screens/move-screen.tsx"
  click away_check_in "apps/app/src/screens/check-in-screen.tsx"
  click GardenStack_Garden "apps/app/src/screens/garden-screen.tsx"
  click GardenStack_Plant "apps/app/src/screens/plant-screen.tsx"
  click GardenStack_ChangeCount "apps/app/src/screens/change-count-screen.tsx"
  click GardenStack_Stage "apps/app/src/screens/stage-screen.tsx"
  click GardenStack_AddPlanting "apps/app/src/screens/add-planting-screen.tsx"
  click GardenStack_AddContainer "apps/app/src/screens/add-container-screen.tsx"
  click cap_reached "apps/app/src/screens/cap-reached-screen.tsx"
  click GardenStack_Settings "apps/app/src/screens/space-settings-screen.tsx"
  click GardenStack_Sun "apps/app/src/screens/ask-screen.tsx"
  click GardenStack_City "apps/app/src/screens/change-city-screen.tsx"
  click GardenStack_Name "apps/app/src/screens/naming-screen.tsx"
  click GardenStack_Containers "apps/app/src/screens/containers-screen.tsx"
  click GardenStack_Setup "apps/app/src/screens/space-setup-screen.tsx"
  click GardenStack_Resting "apps/app/src/screens/resting-screen.tsx"
  click gone_note "apps/app/src/screens/missing-answer-screen.tsx"
  click Tab_Diary "apps/app/src/screens/diary-screen.tsx"
  click YouStack_You "apps/app/src/screens/you-screen.tsx"
  click YouStack_Time "apps/app/src/screens/time-investment-screen.tsx"
  click YouStack_Notifications "apps/app/src/screens/notification-settings-screen.tsx"
  click YouStack_Sensors "apps/app/src/screens/sensors-screen.tsx"
  click YouStack_ConnectEcowitt "apps/app/src/screens/connect-ecowitt-screen.tsx"
  click YouStack_Sensor "apps/app/src/screens/sensor-screen.tsx"
  click YouStack_AddSensor "apps/app/src/screens/add-sensor-screen.tsx"
  click YouStack_Account "apps/app/src/screens/account-screen.tsx"
  click RootStack_Remove "apps/app/src/screens/removal-screen.tsx"
```
