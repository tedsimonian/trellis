---- MODULE JournalTask ----

VARIABLES life, shown, moreWaiting, online, answeredToday

vars == <<life, shown, moreWaiting, online, answeredToday>>

Init ==
    /\ moreWaiting \in BOOLEAN
    /\ online \in BOOLEAN
    /\ answeredToday = FALSE
    /\ \/ /\ life = "pending"
          /\ shown = "one"
       \/ /\ shown = "none"
          /\ moreWaiting = FALSE
          /\ life = IF online THEN "noTasks" ELSE "offlineWait"

YouMarkDidIt ==
    /\ life = "pending"
    /\ life' = "didIt"
    /\ shown' = "none"
    /\ answeredToday' = TRUE
    /\ UNCHANGED <<moreWaiting, online>>

YouMarkNotDone ==
    /\ life = "pending"
    /\ life' = "notDone"
    /\ shown' = "none"
    /\ answeredToday' = TRUE
    /\ UNCHANGED <<moreWaiting, online>>

TheNextTaskReplacesIt ==
    /\ life \in {"didIt", "notDone"}
    /\ moreWaiting
    /\ life' = "pending"
    /\ shown' = "one"
    /\ moreWaiting' \in BOOLEAN
    /\ UNCHANGED <<online, answeredToday>>

ThePageIsWrittenDone ==
    /\ life \in {"didIt", "notDone"}
    /\ ~moreWaiting
    /\ online
    /\ answeredToday
    /\ life' = "writtenDone"
    /\ shown' = "none"
    /\ UNCHANGED <<moreWaiting, online, answeredToday>>

OfflineAsksForAConnection ==
    /\ life \in {"didIt", "notDone", "noTasks"}
    /\ ~moreWaiting
    /\ ~online
    /\ life' = "offlineWait"
    /\ shown' = "none"
    /\ UNCHANGED <<moreWaiting, online, answeredToday>>

AConnectionReturns ==
    /\ life = "offlineWait"
    /\ online' = TRUE
    /\ life' = IF answeredToday THEN "writtenDone" ELSE "noTasks"
    /\ UNCHANGED <<shown, moreWaiting, answeredToday>>

ANewDayComes ==
    /\ life \in {"writtenDone", "offlineWait", "noTasks"}
    /\ answeredToday' = FALSE
    /\ moreWaiting' \in BOOLEAN
    /\ online' \in BOOLEAN
    /\ \/ /\ life' = "pending"
          /\ shown' = "one"
       \/ /\ shown' = "none"
          /\ moreWaiting' = FALSE
          /\ life' = IF online' THEN "noTasks" ELSE "offlineWait"

Next ==
    \/ YouMarkDidIt
    \/ YouMarkNotDone
    \/ TheNextTaskReplacesIt
    \/ ThePageIsWrittenDone
    \/ OfflineAsksForAConnection
    \/ AConnectionReturns
    \/ ANewDayComes

Spec == Init /\ [][Next]_vars

AnAnsweredTaskLeavesThePage == life \in {"didIt", "notDone"} => shown = "none"

OneTaskAtATime == shown \in {"one", "none"} /\ (shown = "one" => life = "pending")

====
