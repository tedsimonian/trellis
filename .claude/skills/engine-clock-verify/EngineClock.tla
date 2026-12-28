---- MODULE EngineClock ----
EXTENDS Integers, Sequences, FiniteSets, TLC

CONSTANTS ClockInsideStep, Spaces, MaxClock

VARIABLES
  wall,
  memo,
  pc,
  at,
  dueClock,
  workClock,
  pending

vars ==
  <<wall, memo, pc, at, dueClock, workClock, pending>>

NoClock == -1

EmptyMemo == [s \in {} |-> 0]

FreshRun == memo = EmptyMemo

Init ==
  /\ wall = 0
  /\ memo = EmptyMemo
  /\ pc = "idle"
  /\ at = NoClock
  /\ dueClock = NoClock
  /\ workClock = [s \in Spaces |-> NoClock]
  /\ pending = {}

Tick ==
  /\ pc = "idle"
  /\ wall < MaxClock
  /\ wall' = wall + 1
  /\ UNCHANGED <<memo, pc, at, dueClock, workClock, pending>>

BeginRun ==
  /\ pc = "idle"
  /\ pc' = "clock"
  /\ pending' = Spaces
  /\ IF FreshRun
       THEN /\ dueClock' = NoClock
            /\ workClock' = [s \in Spaces |-> NoClock]
       ELSE UNCHANGED <<dueClock, workClock>>
  /\ IF ClockInsideStep
       THEN at' = NoClock
       ELSE at' = wall
  /\ UNCHANGED <<wall, memo>>

ReadClockInside ==
  /\ ClockInsideStep
  /\ pc = "clock"
  /\ IF "read-clock" \in DOMAIN memo
       THEN /\ at' = memo["read-clock"]
            /\ UNCHANGED memo
       ELSE /\ memo' = memo @@ ("read-clock" :> wall)
            /\ at' = wall
  /\ pc' = "due"
  /\ UNCHANGED <<wall, dueClock, workClock, pending>>

SkipClockStep ==
  /\ ~ClockInsideStep
  /\ pc = "clock"
  /\ pc' = "due"
  /\ UNCHANGED <<wall, memo, at, dueClock, workClock, pending>>

RecordDue ==
  /\ pc = "due"
  /\ IF "due" \in DOMAIN memo
       THEN UNCHANGED <<memo, dueClock>>
       ELSE /\ memo' = memo @@ ("due" :> at)
            /\ dueClock' = at
  /\ pc' = "work"
  /\ UNCHANGED <<wall, at, workClock, pending>>

RecordWork ==
  /\ pc = "work"
  /\ pending # {}
  /\ \E s \in pending :
       /\ IF s \in DOMAIN memo
            THEN UNCHANGED <<memo, workClock>>
            ELSE /\ memo' = memo @@ (s :> at)
                 /\ workClock' = [workClock EXCEPT ![s] = at]
       /\ pending' = pending \ {s}
  /\ UNCHANGED <<wall, pc, at, dueClock>>

FinishRun ==
  /\ pc = "work"
  /\ pending = {}
  /\ pc' = "idle"
  /\ memo' = EmptyMemo
  /\ at' = NoClock
  /\ UNCHANGED <<wall, dueClock, workClock, pending>>

Crash ==
  /\ pc \in {"clock", "due", "work"}
  /\ pc' = "idle"
  /\ UNCHANGED <<wall, memo, at, dueClock, workClock, pending>>

Next ==
  \/ Tick
  \/ BeginRun
  \/ ReadClockInside
  \/ SkipClockStep
  \/ RecordDue
  \/ RecordWork
  \/ FinishRun
  \/ Crash

Spec == Init /\ [][Next]_vars

SameInstant ==
  dueClock = NoClock
    \/ \A s \in Spaces :
         workClock[s] = NoClock \/ workClock[s] = dueClock

====
