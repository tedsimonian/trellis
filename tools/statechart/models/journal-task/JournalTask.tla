---- MODULE JournalTask ----

VARIABLES life, shown, moreWaiting, online

vars == <<life, shown, moreWaiting, online>>

Init ==
    /\ life = "pending"
    /\ shown = "one"
    /\ moreWaiting \in BOOLEAN
    /\ online \in BOOLEAN

YouMarkDidIt ==
    /\ life = "pending"
    /\ life' = "didIt"
    /\ shown' = "none"
    /\ UNCHANGED <<moreWaiting, online>>

YouMarkNotDone ==
    /\ life = "pending"
    /\ life' = "notDone"
    /\ shown' = "none"
    /\ UNCHANGED <<moreWaiting, online>>

TheNextTaskReplacesIt ==
    /\ life \in {"didIt", "notDone"}
    /\ moreWaiting
    /\ life' = "pending"
    /\ shown' = "one"
    /\ moreWaiting' \in BOOLEAN
    /\ UNCHANGED online

ThePageIsWrittenDone ==
    /\ life \in {"didIt", "notDone"}
    /\ ~moreWaiting
    /\ online
    /\ life' = "writtenDone"
    /\ shown' = "none"
    /\ UNCHANGED <<moreWaiting, online>>

OfflineAsksForAConnection ==
    /\ life \in {"didIt", "notDone"}
    /\ ~moreWaiting
    /\ ~online
    /\ life' = "offlineWait"
    /\ shown' = "none"
    /\ UNCHANGED <<moreWaiting, online>>

AConnectionReturns ==
    /\ life = "offlineWait"
    /\ online' = TRUE
    /\ life' = "writtenDone"
    /\ UNCHANGED <<shown, moreWaiting>>

ANewDayComes ==
    /\ life \in {"writtenDone", "offlineWait"}
    /\ life' = "pending"
    /\ shown' = "one"
    /\ moreWaiting' \in BOOLEAN
    /\ online' \in BOOLEAN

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
