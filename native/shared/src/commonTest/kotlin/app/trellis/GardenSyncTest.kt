package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class GardenSyncTest {
    private val http = FakeAccountHttp(setOf("basil", "bean", "mint"))
    private val account = AccountApi(ApiClient("https://example.test", http), "session-token")
    private val catalogue = listOf(CataloguePlant("bean", "Beans", adviceWithheld = false, placeNeeds = null))

    @Test
    fun aFinishedSetupReachesTheAccountOnce() {
        val first = sync(listOf(gardenDraft("Basil", "Beans")), GardenLedger())
        val second = sync(first.drafts!!, first.ledger)
        assertEquals(1, http.spaceCount())
        assertEquals(setOf("basil", "bean"), savedPlantIds())
        assertEquals(first.ledger, second.ledger)
        assertEquals(listOf(gardenDraft("Basil", "Beans").plants.map { it.name }), second.drafts!!.map { it.plants.map(DraftPlant::name) })
    }

    @Test
    fun aLostAnswerDoesNotMakeASecondGarden() {
        val drafts = listOf(gardenDraft("Basil"))
        http.losesAnswersAfterWriting = true
        val lost = sync(drafts, GardenLedger())
        http.losesAnswersAfterWriting = false
        val kept = sync(drafts, lost.ledger)
        assertEquals(1, http.spaceCount())
        assertEquals(1, http.plantings.size)
        assertTrue(kept.ledger.gardenOnAccount)
    }

    @Test
    fun aGardenComesBackOnANewPhone() {
        sync(listOf(gardenDraft("Basil")), GardenLedger())
        val restored = syncGarden(account, emptyList(), GardenLedger())
        val draft = restored.drafts!!.single()
        assertTrue(draft.readyToSave())
        assertEquals("front_yard", draft.outdoorsPlace)
        assertEquals("raised_bed", draft.container?.place)
        assertEquals("in", draft.container?.widthUnit)
        assertEquals(1, http.spaceCount())
    }

    @Test
    fun anUnreachableAccountLeavesTheGardenAlone() {
        http.reachable = false
        val sync = sync(listOf(gardenDraft("Basil")), GardenLedger())
        assertNull(sync.drafts)
        assertEquals(
            LedgerState.Waiting,
            sync.ledger.spaces
                .single()
                .state,
        )
    }

    @Test
    fun aServerFaultIsNotADeletedGarden() {
        val saved = sync(listOf(gardenDraft("Basil")), GardenLedger())
        http.failing = true
        val sync = sync(saved.drafts!!, saved.ledger)
        assertNull(sync.drafts)
        assertTrue(sync.ledger.gardenOnAccount)
    }

    @Test
    fun laterChangesFollowTheGarden() {
        val saved = sync(listOf(gardenDraft("Basil")), GardenLedger())
        val pot = gardenDraft().container!!.copy(name = "Second pot")
        val changed = saved.drafts!!.single().copy(plants = gardenDraft("Mint").plants, extraContainers = listOf(pot))
        val later = sync(listOf(changed), saved.ledger)
        assertEquals(setOf("mint"), savedPlantIds())
        assertEquals(2, http.containerCount())
        assertTrue(later.ledger.removals.isEmpty())
        assertEquals(
            listOf("Mint"),
            later.drafts!!
                .single()
                .plants
                .map { it.name },
        )
    }

    @Test
    fun aRemovalWaitsForSignalAndDoesNotComeBack() {
        val saved = sync(listOf(gardenDraft("Basil", "Mint")), GardenLedger())
        val fewer = listOf(saved.drafts!!.single().copy(plants = gardenDraft("Mint").plants))
        http.reachable = false
        val waiting = sync(fewer, saved.ledger)
        assertEquals(1, waiting.ledger.removals.size)
        http.reachable = true
        val sent = sync(fewer, waiting.ledger)
        assertEquals(setOf("mint"), savedPlantIds())
        assertEquals(
            listOf("Mint"),
            sent.drafts!!
                .single()
                .plants
                .map { it.name },
        )
    }

    @Test
    fun aPlantTheCatalogueDoesNotListStaysOnThePhone() {
        val sync = sync(listOf(gardenDraft("Basil", "Moonflower")), GardenLedger())
        assertEquals(setOf("basil"), savedPlantIds())
        assertEquals(
            listOf("Basil", "Moonflower"),
            sync.drafts!!
                .single()
                .plants
                .map { it.name },
        )
        val sentBefore = http.requests.count { it.method == "POST" }
        sync(sync.drafts!!, sync.ledger)
        assertEquals(sentBefore, http.requests.count { it.method == "POST" })
    }

    @Test
    fun aRefusedPlantIsSentAgainOnceTheCatalogueNamesIt() {
        val drafts = listOf(gardenDraft("Runner"))
        val refused = sync(drafts, GardenLedger())
        assertTrue(savedPlantIds().isEmpty())
        val named = listOf(CataloguePlant("bean", "Runner", adviceWithheld = false, placeNeeds = null))
        syncGarden(account, drafts, trackGarden(refused.ledger, drafts, named))
        assertEquals(setOf("bean"), savedPlantIds())
    }

    @Test
    fun twoDifferentGardensWaitForTheGardenerToChoose() {
        sync(listOf(gardenDraft("Basil")), GardenLedger())
        val phoneGarden = listOf(gardenDraft("Mint"))
        val asked = sync(phoneGarden, GardenLedger())
        assertEquals(setOf("basil"), savedPlantIds())
        assertNull(asked.drafts)
        assertEquals(GardenConflict(accountPlants = listOf("basil"), phonePlants = listOf("Mint")), asked.conflict)

        val chosen = sync(phoneGarden, ledgerAfterGardenDeleted(asked.ledger))
        assertNull(chosen.conflict)
        assertEquals(setOf("mint"), savedPlantIds())
    }

    @Test
    fun setupWaitsUntilTheAccountHasAnswered() {
        val fresh = PhoneGarden(emptyList(), GardenLedger())
        assertEquals(AccountCheck.Checking, accountCheckBefore(fresh))
        http.reachable = false
        val lost = syncGarden(account, fresh.drafts, fresh.ledger)
        assertEquals(AccountCheck.Unreachable, accountCheckAfter(AccountCheck.Checking, lost, PhoneGarden(emptyList(), lost.ledger)))
        http.reachable = true
        val read = syncGarden(account, fresh.drafts, lost.ledger)
        assertEquals(AccountCheck.Settled, accountCheckAfter(AccountCheck.Unreachable, read, PhoneGarden(emptyList(), read.ledger)))
    }

    @Test
    fun aLostSyncDoesNotAnswerTheQuestionOfTwoGardens() {
        val phone = PhoneGarden(listOf(gardenDraft("Mint")), GardenLedger())
        assertEquals(AccountCheck.TwoGardens, accountCheckAfter(AccountCheck.TwoGardens, sync = null, phone))
    }

    @Test
    fun anUnknownPlantIsNamedAndTheRestIsSaved() {
        val drafts = listOf(gardenDraft("Basil", "Sukuma wiki"))
        assertTrue(unsavedGardenIn(PhoneGarden(drafts, GardenLedger())).waitsOnThisPhone)
        val saved = sync(drafts, GardenLedger())
        assertEquals(
            UnsavedGarden(plantsToChooseAgain = listOf("Sukuma wiki"), waitsOnThisPhone = false),
            unsavedGardenIn(PhoneGarden(saved.drafts!!, saved.ledger)),
        )
    }

    @Test
    fun twoPlantsWithOneCatalogueNameBothStayOnTheAccount() {
        sync(listOf(gardenDraft("Beans", "Bean")), GardenLedger())
        val restored = syncGarden(account, emptyList(), GardenLedger())
        val again = sync(restored.drafts!!, restored.ledger)
        assertEquals(2, http.plantings.size)
        assertEquals(
            1,
            again.drafts!!
                .single()
                .plants.size,
        )
    }

    @Test
    fun howAPlantWasStartedComesBackAsChosen() {
        sync(listOf(gardenDraft("Basil").copy(startMethod = START_YOUNG_PLANTS)), GardenLedger())
        assertEquals(
            "young_plant",
            http.plantings.values
                .single()
                .stringField("started_as"),
        )
        val restored = syncGarden(account, emptyList(), GardenLedger())
        assertEquals(START_YOUNG_PLANTS, restored.drafts!!.single().startMethod)
    }

    @Test
    fun aGardenDeletedElsewhereLeavesThisPhone() {
        val saved = sync(listOf(gardenDraft("Basil")), GardenLedger(ownerId = "person-1"))
        http.forgetGarden()
        val sync = sync(saved.drafts!!, saved.ledger)
        assertEquals(emptyList(), sync.drafts)
        assertEquals(GardenLedger(ownerId = "person-1", accountChecked = true), sync.ledger)
    }

    @Test
    fun aPlantRemovedElsewhereLeavesThisPhone() {
        val saved = sync(listOf(gardenDraft("Basil", "Mint")), GardenLedger())
        http.forgetPlanting("basil")
        assertEquals(
            listOf("Mint"),
            sync(saved.drafts!!, saved.ledger)
                .drafts!!
                .single()
                .plants
                .map { it.name },
        )
    }

    @Test
    fun aGardenDeletedOfflineIsDeletedBeforeTheNextOneIsSent() {
        val saved = sync(listOf(gardenDraft("Basil")), GardenLedger())
        http.reachable = false
        val waiting = syncGarden(account, emptyList(), ledgerAfterGardenDeleted(saved.ledger))
        assertTrue(waiting.ledger.deleteWaiting)
        http.reachable = true
        sync(listOf(gardenDraft("Mint")), waiting.ledger)
        assertEquals(setOf("mint"), savedPlantIds())
        assertEquals(1, http.spaceCount())
    }

    @Test
    fun aGardenMissingAnAnswerIsNotSentWithAGuess() {
        val draft = gardenDraft("Basil").let { it.copy(container = it.container!!.copy(material = null)) }
        sync(listOf(draft), GardenLedger())
        assertEquals(0, http.spaceCount())
    }

    @Test
    fun theStoredLedgerReadsBack() {
        val saved = sync(listOf(gardenDraft("Basil", "Moonflower")), GardenLedger(ownerId = "person-1"))
        assertEquals(saved.ledger, gardenLedgerFrom(gardenLedgerText(saved.ledger)))
        assertEquals(GardenLedger(), gardenLedgerFrom(null))
    }

    @Test
    fun bothPhonesWriteTheSameAccountWords() {
        assertEquals("front_yard", accountWord("Front yard"))
        assertEquals("front_yard", accountWord("frontYard"))
        assertEquals("lean_to", accountWord("Lean-to"))
        assertEquals("in_the_ground", accountWord("inTheGround"))
    }

    @Test
    fun onlyAnswersToAccountTasksAreSentAndUnreachedOnesWait() {
        val sample = mark("frost-cover")
        val real = mark("3f2504e0-4f89-41d3-9a0c-0305e82c3301")
        http.reachable = false
        assertTrue(sendAnswers(account, listOf(sample, real)).isEmpty())
        http.reachable = true
        assertEquals(listOf(real), sendAnswers(account, listOf(sample, real)))
        assertEquals("Not enough time", http.answers.single().stringField("reason"))
        assertEquals(JsonValue.Null, http.answers.single()["note"])
    }

    private fun sync(
        drafts: List<SetupDraft>,
        ledger: GardenLedger,
    ): GardenSync = syncGarden(account, drafts, trackGarden(ledger, drafts, catalogue))

    private fun savedPlantIds(): Set<String> =
        http.plantings.values
            .mapNotNull { it.stringField("plant_id") }
            .toSet()

    private fun mark(taskId: String): OfflineMark =
        OfflineMark(
            taskKey = taskId,
            occurredAt = "2026-12-29T09:00:00Z",
            answer = ANSWER_DECLINED,
            answeredOn = "2026-12-29",
            note = null,
            photoPath = null,
            synced = false,
            reason = "Not enough time",
        )

    private fun gardenDraft(vararg plants: String): SetupDraft =
        SetupDraft(
            location =
                GardenPlace(
                    label = "Nairobi",
                    latitude = -1.29,
                    longitude = 36.82,
                    timezone = "Africa/Nairobi",
                    country = "KE",
                    admin1 = null,
                    source = LOCATION_SOURCE_MANUAL,
                ),
            alreadyGrowing = false,
            exposure = EXPOSURE_OUTDOOR,
            outdoorsPlace = "Front yard",
            plants = plants.map { DraftPlant(it.lowercase(), it) },
            startMethod = START_SEEDS,
            container =
                DraftContainer(
                    name = null,
                    shape = "Round",
                    material = "Clay",
                    place = "Raised bed",
                    width = 12.0,
                    widthUnit = "in",
                    height = 25.4,
                    heightUnit = "cm",
                ),
            spacesSeen = true,
            timeAmount = 15,
            timeUnit = "minute",
            timePeriod = "day",
            reviewAccepted = true,
        )
}
