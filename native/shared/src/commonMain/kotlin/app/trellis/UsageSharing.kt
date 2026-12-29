package app.trellis

/**
 * The gardener's one choice about usage counts and crash reports.
 */
fun interface UsageSharing {
    /**
     * Reads the choice as it stands now. Ask again before every send, because the gardener can turn
     * sharing off while an event is waiting.
     */
    fun isOn(): Boolean
}
