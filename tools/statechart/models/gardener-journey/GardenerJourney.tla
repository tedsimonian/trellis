---- MODULE GardenerJourney ----

VARIABLES screen, signedIn, gardenSaved

vars == <<screen, signedIn, gardenSaved>>

Init ==
    /\ screen = "opening"
    /\ signedIn \in BOOLEAN
    /\ gardenSaved \in IF signedIn THEN BOOLEAN ELSE {FALSE}

Account == <<signedIn, gardenSaved>>

TheAppOpens ==
    /\ screen = "opening"
    /\ screen' = CASE ~signedIn -> "cover"
                   [] gardenSaved -> "today"
                   [] OTHER -> "setup"
    /\ UNCHANGED Account

YouLeaveTheCover ==
    /\ screen = "cover"
    /\ signedIn' = TRUE
    /\ screen' = IF gardenSaved THEN "today" ELSE "setup"
    /\ UNCHANGED gardenSaved

YouFinishSetup ==
    /\ screen = "setup"
    /\ screen' = "loading"
    /\ UNCHANGED Account

LoadingOpensToday ==
    /\ screen = "loading"
    /\ screen' = "today"
    /\ gardenSaved' = TRUE
    /\ UNCHANGED signedIn

YouOpenDiary ==
    /\ screen = "today"
    /\ screen' = "diary"
    /\ UNCHANGED Account

YouOpenPast ==
    /\ screen = "diary"
    /\ screen' = "past"
    /\ UNCHANGED Account

YouOpenSettings ==
    /\ screen = "today"
    /\ screen' = "settings"
    /\ UNCHANGED Account

YouReturnToToday ==
    /\ screen \in {"diary", "past", "settings"}
    /\ screen' = "today"
    /\ UNCHANGED Account

YouReturnToDiary ==
    /\ screen = "past"
    /\ screen' = "diary"
    /\ UNCHANGED Account

YouSignOut ==
    /\ screen \in {"today", "diary", "past", "settings"}
    /\ screen' = "cover"
    /\ signedIn' = FALSE
    /\ UNCHANGED gardenSaved

YouDeleteTheGarden ==
    /\ screen = "settings"
    /\ screen' = "setup"
    /\ gardenSaved' = FALSE
    /\ UNCHANGED signedIn

YouDeleteTheAccount ==
    /\ screen = "settings"
    /\ screen' = "cover"
    /\ signedIn' = FALSE
    /\ gardenSaved' = FALSE

Next ==
    \/ TheAppOpens
    \/ YouLeaveTheCover
    \/ YouFinishSetup
    \/ LoadingOpensToday
    \/ YouOpenDiary
    \/ YouOpenPast
    \/ YouOpenSettings
    \/ YouReturnToToday
    \/ YouReturnToDiary
    \/ YouSignOut
    \/ YouDeleteTheGarden
    \/ YouDeleteTheAccount

Spec == Init /\ [][Next]_vars

OnlyTheCoverWhenSignedOut == screen \in {"opening", "cover"} \/ signedIn

ASavedGardenOpensToday ==
    screen \in {"today", "diary", "past", "settings"} => gardenSaved

NoGardenStaysInSetup == screen \in {"setup", "loading"} => ~gardenSaved

====
