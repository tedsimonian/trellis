package app.trellis

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class JournalPageTest {
    @Test
    fun notesComeFromTheTaskWords() {
        val notes =
            notesFor(
                sampleJournalTask("pinch").copy(
                    headline = "Pinch the basil",
                    body = "Take the growing tip so the plant bushes out.",
                    instructions = "Pinch just above a pair of leaves.",
                ),
            )
        assertEquals(listOf("pinch"), notes.map { it.word })
        assertTrue(notes.first().meaning.contains("growing tip"))
    }

    @Test
    fun aTaskWithNoHardWordHasNoNote() {
        val notes =
            notesFor(
                sampleJournalTask("wait").copy(
                    headline = "Look at the pots",
                    body = "See whether the soil is still damp.",
                    instructions = "Look at the soil.",
                ),
            )
        assertTrue(notes.isEmpty())
    }

    @Test
    fun howToLinkNamesTheJob() {
        val task = sampleJournalTask("harden").copy(headline = "Start hardening off the basil", actionName = "How to harden off")
        assertEquals("How to harden off", howToLink(task))
        assertEquals("How to pinch", howToLink(task.copy(headline = "Pinch the basil", actionName = null)))
        assertEquals("How to do this", howToLink(task.copy(headline = "   ", actionName = null)))
    }
}
