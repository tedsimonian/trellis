---- MODULE JournalTask ----

VARIABLES life, shown, moreWaiting, online, heldPage

vars == <<life, shown, moreWaiting, online, heldPage>>

Init ==
    /\ life = "asking"
    /\ shown = "none"
    /\ moreWaiting = FALSE
    /\ online \in BOOLEAN
    /\ heldPage \in {"none", "earlier"}

TodaysPageArrives ==
    /\ life \in {"asking", "notWritten"}
    /\ online
    /\ life' = "pending"
    /\ shown' = "one"
    /\ heldPage' = "today"
    /\ moreWaiting' \in BOOLEAN
    /\ UNCHANGED online

NoPageIsWrittenYet ==
    /\ life = "asking"
    /\ online
    /\ life' = "notWritten"
    /\ heldPage' = "none"
    /\ UNCHANGED <<shown, moreWaiting, online>>

TheAccountDoesNotAnswer ==
    /\ life = "asking"
    /\ life' = "couldNotLoad"
    /\ UNCHANGED <<shown, moreWaiting, online, heldPage>>

TheSignalGoes ==
    /\ life = "notWritten"
    /\ online' = FALSE
    /\ life' = "couldNotLoad"
    /\ UNCHANGED <<shown, moreWaiting, heldPage>>

ThePhoneAsksAgain ==
    /\ life = "couldNotLoad"
    /\ online' = TRUE
    /\ life' = "asking"
    /\ UNCHANGED <<shown, moreWaiting, heldPage>>

YouMarkDidIt ==
    /\ life = "pending"
    /\ life' = "didIt"
    /\ shown' = "none"
    /\ UNCHANGED <<moreWaiting, online, heldPage>>

YouMarkNotDone ==
    /\ life = "pending"
    /\ life' = "notDone"
    /\ shown' = "none"
    /\ UNCHANGED <<moreWaiting, online, heldPage>>

TheNextTaskReplacesIt ==
    /\ life \in {"didIt", "notDone"}
    /\ moreWaiting
    /\ life' = "pending"
    /\ shown' = "one"
    /\ moreWaiting' \in BOOLEAN
    /\ UNCHANGED <<online, heldPage>>

ThePageIsWrittenDone ==
    /\ life \in {"didIt", "notDone"}
    /\ ~moreWaiting
    /\ life' = "writtenDone"
    /\ UNCHANGED <<shown, moreWaiting, online, heldPage>>

ANewDayComes ==
    /\ life \in {"pending", "writtenDone", "notWritten", "couldNotLoad"}
    /\ life' = "asking"
    /\ shown' = "none"
    /\ moreWaiting' = FALSE
    /\ online' \in BOOLEAN
    /\ heldPage' = IF heldPage = "none" THEN "none" ELSE "earlier"

Next ==
    \/ TodaysPageArrives
    \/ NoPageIsWrittenYet
    \/ TheAccountDoesNotAnswer
    \/ TheSignalGoes
    \/ ThePhoneAsksAgain
    \/ YouMarkDidIt
    \/ YouMarkNotDone
    \/ TheNextTaskReplacesIt
    \/ ThePageIsWrittenDone
    \/ ANewDayComes

Spec == Init /\ [][Next]_vars

AnAnsweredTaskLeavesThePage == life \in {"didIt", "notDone"} => shown = "none"

OneTaskAtATime == shown \in {"one", "none"} /\ (shown = "one" => life = "pending")

ATaskShowsOnlyOnItsOwnDay == shown = "one" => heldPage = "today"

DoneMeansAWrittenPage == life = "writtenDone" => heldPage = "today"

====
