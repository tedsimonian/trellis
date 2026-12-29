package app.trellis.android.screens

import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import app.trellis.DayWeather
import app.trellis.JournalNote
import app.trellis.TemperatureUnit
import app.trellis.TodayPage
import app.trellis.TodayPageKind
import app.trellis.android.R
import app.trellis.android.garden.PhoneBook
import app.trellis.android.garden.TapedPhoto
import app.trellis.android.garden.answerLine
import app.trellis.android.garden.phoneGarden
import app.trellis.android.garden.weatherKindOf
import app.trellis.android.journal.BodySize
import app.trellis.android.journal.CircledButton
import app.trellis.android.journal.HandText
import app.trellis.android.journal.Handwritten
import app.trellis.android.journal.JournalScaffold
import app.trellis.android.journal.SmallSize
import app.trellis.android.journal.StickyNote
import app.trellis.android.journal.TitleSize
import app.trellis.android.journal.UnderlinedLink
import app.trellis.android.journal.WeatherDrawing
import app.trellis.android.journal.journalColors
import app.trellis.howToLink
import app.trellis.notesFor
import app.trellis.unsavedGardenIn
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

private const val SWIPE_ANSWER_PX = 80f
private const val DOTTED_ON_PX = 6f
private const val DOTTED_OFF_PX = 5f

@Composable
fun TodayScreen(
    book: PhoneBook,
    page: TodayPage,
    photos: List<TapedPhoto>,
    onDiary: () -> Unit,
    onSettings: () -> Unit,
    onGarden: () -> Unit,
    onDidIt: (String) -> Unit,
    onNotDone: (String, String, String) -> Unit,
    onAddPhoto: () -> Unit,
) {
    val task = page.task
    var seeMore by remember(task?.id) { mutableStateOf(false) }
    var howTo by remember(task?.id) { mutableStateOf(false) }
    var notDone by remember(task?.id) { mutableStateOf(false) }
    var reason by remember(task?.id) { mutableStateOf("") }
    var note by remember(task?.id) { mutableStateOf("") }
    var openPhoto by remember { mutableStateOf<String?>(null) }
    var openNote by remember(task?.id) { mutableStateOf<JournalNote?>(null) }
    var swipe by remember { mutableFloatStateOf(0f) }
    val notes = task?.let(::notesFor).orEmpty()

    JournalScaffold(scroll = false) {
        Column(modifier = Modifier.fillMaxSize()) {
            Column(modifier = Modifier.weight(1f).verticalScroll(rememberScrollState())) {
                JournalHead(
                    weather = page.weather,
                    units = book.settings.units.temperature,
                    dateIso = page.day,
                    onDate = onDiary,
                )
                Spacer(Modifier.height(18.dp))
                if (task == null) {
                    EmptyToday(page)
                } else {
                    Column(
                        modifier =
                            Modifier.pointerInput(task.id) {
                                detectHorizontalDragGestures(
                                    onDragEnd = {
                                        if (swipe > SWIPE_ANSWER_PX) onDidIt(task.id)
                                        if (swipe < -SWIPE_ANSWER_PX) notDone = true
                                        swipe = 0f
                                    },
                                    onHorizontalDrag = { _, amount -> swipe += amount },
                                )
                            },
                    ) {
                        FootnotedHeadline(task.headline, notes) { openNote = it }
                        Spacer(Modifier.height(14.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                            if (task.body.isNotBlank()) {
                                UnderlinedLink(stringResource(R.string.see_more)) { seeMore = !seeMore }
                            }
                            if (task.instructions.isNotBlank()) {
                                UnderlinedLink(howToLink(task)) { howTo = !howTo }
                            }
                        }
                        if (seeMore) {
                            Spacer(Modifier.height(10.dp))
                            HandText(task.body)
                            book.setup.location?.let {
                                HandText(stringResource(R.string.see_more_place, it.label), color = journalColors().mute)
                            }
                        }
                        if (howTo) {
                            Spacer(Modifier.height(10.dp))
                            HandText(task.instructions)
                        }
                        Spacer(Modifier.height(16.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            CircledButton(stringResource(R.string.did_it)) { onDidIt(task.id) }
                            CircledButton(stringResource(R.string.not_done)) { notDone = true }
                        }
                    }
                    if (page.offline) {
                        Spacer(Modifier.height(16.dp))
                        HandText(stringResource(R.string.offline_can_mark), color = journalColors().mute)
                    }
                    TapedPhotos(photos) { openPhoto = it }
                }
            }
            Spacer(Modifier.height(12.dp))
            if (task != null && page.anotherTaskWaiting) {
                HandText(stringResource(R.string.another_task_waiting), color = journalColors().mute)
                Spacer(Modifier.height(18.dp))
            }
            if (unsavedGardenIn(book.phoneGarden()).plantsToChooseAgain.isNotEmpty()) {
                UnderlinedLink(stringResource(R.string.plants_need_choosing), onClick = onGarden)
                Spacer(Modifier.height(12.dp))
            }
            UnderlinedLink(stringResource(R.string.today_settings), onClick = onSettings)
        }
    }
    if (notDone && task != null) {
        Dialog(onDismissRequest = { notDone = false }) {
            NotDoneNote(
                reason = reason,
                note = note,
                onReason = { reason = it },
                onNote = { note = it },
                onPhoto = onAddPhoto,
                onKeep = {
                    val kept = reason.trim()
                    if (kept.isEmpty()) return@NotDoneNote
                    onNotDone(task.id, kept, note)
                    notDone = false
                    reason = ""
                    note = ""
                },
            )
        }
    }
    openNote?.let { shown ->
        Dialog(onDismissRequest = { openNote = null }) {
            StickyNote {
                HandText(shown.word, size = TitleSize)
                HandText(shown.meaning)
                CircledButton(stringResource(R.string.close)) { openNote = null }
            }
        }
    }
    openPhoto?.let { uri ->
        FullPhoto(uri) { openPhoto = null }
    }
}

/**
 * Writes why today's page holds no task. Nothing is written while the account is still being asked.
 */
@Composable
private fun EmptyToday(page: TodayPage) {
    val title =
        when (page.kind) {
            TodayPageKind.TaskOpen, TodayPageKind.AskingAccount -> return
            TodayPageKind.WrittenTasksDone -> R.string.written_tasks_done
            TodayPageKind.NotWrittenYet -> R.string.no_tasks_today
            TodayPageKind.CouldNotLoad -> R.string.could_not_load_today
        }
    HandText(stringResource(title), size = TitleSize)
    if (page.offline) {
        Spacer(Modifier.height(18.dp))
        HandText(stringResource(R.string.offline_more_tasks), color = journalColors().mute)
    }
}

@Composable
fun PastScreen(
    pageDate: String,
    book: PhoneBook,
    onDiary: () -> Unit,
    onFlip: (String) -> Unit,
    onChange: (Int, Boolean) -> Unit,
) {
    val page = book.diary.find { it.day == pageDate }
    var warning by remember { mutableStateOf(false) }
    var changing by remember { mutableStateOf(false) }
    JournalScaffold {
        JournalHead(
            weather = page?.weather,
            units = book.settings.units.temperature,
            dateIso = pageDate,
            onDate = onDiary,
        )
        Spacer(Modifier.height(16.dp))
        if (page == null) {
            HandText(stringResource(R.string.no_pages_yet), size = TitleSize)
        } else {
            page.entries.forEachIndexed { index, entry ->
                HandText(entry.wording, size = TitleSize)
                HandText(answerLine(entry), color = journalColors().mute)
                entry.note?.let { HandText(it) }
                if (changing) {
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        CircledButton(stringResource(R.string.did_it)) { onChange(index, true) }
                        CircledButton(stringResource(R.string.not_done)) { onChange(index, false) }
                    }
                }
                Spacer(Modifier.height(12.dp))
            }
        }
        FlipLinks(days = book.diary.map { it.day }, pageDate = pageDate, onFlip = onFlip)
        if (!changing && page != null) {
            Spacer(Modifier.height(12.dp))
            CircledButton(stringResource(R.string.change)) { warning = true }
        }
    }
    if (warning) {
        Dialog(onDismissRequest = { warning = false }) {
            StickyNote {
                HandText(stringResource(R.string.later_tasks_redone), size = TitleSize)
                HandText(stringResource(R.string.change_warning))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    CircledButton(stringResource(R.string.continue_label)) {
                        warning = false
                        changing = true
                    }
                    CircledButton(stringResource(R.string.leave_it)) { warning = false }
                }
            }
        }
    }
}

@Composable
private fun FlipLinks(
    days: List<String>,
    pageDate: String,
    onFlip: (String) -> Unit,
) {
    val earlier = days.filter { it < pageDate }.maxOrNull()
    val later = days.filter { it > pageDate }.minOrNull()
    Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
        if (earlier != null) UnderlinedLink(stringResource(R.string.flip_earlier)) { onFlip(earlier) }
        if (later != null) UnderlinedLink(stringResource(R.string.flip_later)) { onFlip(later) }
    }
}

@Composable
fun JournalHead(
    weather: DayWeather?,
    units: TemperatureUnit,
    dateIso: String,
    onDate: () -> Unit,
) {
    val colors = journalColors()
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        if (weather != null) {
            weatherKindOf(weather.word)?.let { WeatherDrawing(it) }
            HandText(weatherLabel(weather, units), size = BodySize, color = colors.ink)
        }
    }
    HandText(
        text = formatJournalDate(dateIso),
        size = SmallSize,
        color = colors.mute,
        modifier = Modifier.fillMaxWidth().clickable(onClick = onDate),
        align = androidx.compose.ui.text.style.TextAlign.Center,
    )
}

@Composable
private fun NotDoneNote(
    reason: String,
    note: String,
    onReason: (String) -> Unit,
    onNote: (String) -> Unit,
    onPhoto: () -> Unit,
    onKeep: () -> Unit,
) {
    val colors = journalColors()
    val cannot = stringResource(R.string.cannot_do_this)
    val notEnough = stringResource(R.string.not_enough_time)
    StickyNote {
        HandText(stringResource(R.string.why_not_done), size = TitleSize)
        CircledButton(cannot, selected = reason == cannot) { onReason(cannot) }
        CircledButton(notEnough, selected = reason == notEnough) { onReason(notEnough) }
        HandText(stringResource(R.string.written_reason), size = SmallSize)
        BasicTextField(
            value = reason,
            onValueChange = onReason,
            textStyle = TextStyle(fontFamily = Handwritten, fontSize = SmallSize, color = colors.ink),
            cursorBrush = SolidColor(colors.ink),
            modifier = Modifier.fillMaxWidth(),
        )
        HandText(stringResource(R.string.short_note), size = SmallSize)
        BasicTextField(
            value = note,
            onValueChange = onNote,
            textStyle = TextStyle(fontFamily = Handwritten, fontSize = SmallSize, color = colors.ink),
            cursorBrush = SolidColor(colors.ink),
            modifier = Modifier.fillMaxWidth(),
        )
        UnderlinedLink(stringResource(R.string.add_a_photo), onClick = onPhoto)
        CircledButton(stringResource(R.string.keep_this_reason), onClick = onKeep)
    }
}

@Composable
private fun TapedPhotos(
    photos: List<TapedPhoto>,
    onOpen: (String) -> Unit,
) {
    if (photos.isEmpty()) return
    Spacer(Modifier.height(16.dp))
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        photos.forEach { photo ->
            TapedPhotoThumb(photo, onOpen)
        }
    }
}

@Composable
private fun TapedPhotoThumb(
    photo: TapedPhoto,
    onOpen: (String) -> Unit,
) {
    val context = LocalContext.current
    val bitmap =
        remember(photo.uri) {
            runCatching {
                context.contentResolver.openInputStream(android.net.Uri.parse(photo.uri))?.use { stream ->
                    BitmapFactory.decodeStream(stream)
                }
            }.getOrNull()
        }
    Column(
        modifier =
            Modifier
                .rotate(photo.tiltDegrees)
                .clickable { onOpen(photo.uri) },
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(
            modifier =
                Modifier
                    .size(width = 36.dp, height = 10.dp)
                    .background(journalColors().tape),
        )
        Box(
            modifier =
                Modifier
                    .background(journalColors().paper)
                    .padding(6.dp),
        ) {
            if (bitmap != null) {
                Image(
                    bitmap = bitmap.asImageBitmap(),
                    contentDescription = stringResource(R.string.photo_full),
                    modifier = Modifier.size(72.dp),
                    contentScale = ContentScale.Crop,
                )
            }
        }
    }
}

@Composable
private fun FullPhoto(
    uri: String,
    onClose: () -> Unit,
) {
    val context = LocalContext.current
    val bitmap =
        remember(uri) {
            runCatching {
                context.contentResolver.openInputStream(android.net.Uri.parse(uri))?.use { stream ->
                    BitmapFactory.decodeStream(stream)
                }
            }.getOrNull()
        }
    Dialog(onDismissRequest = onClose) {
        Column(
            modifier = Modifier.background(journalColors().paper).padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            if (bitmap != null) {
                Image(
                    bitmap = bitmap.asImageBitmap(),
                    contentDescription = stringResource(R.string.photo_full),
                    modifier = Modifier.fillMaxWidth().height(320.dp),
                    contentScale = ContentScale.Fit,
                )
            }
            Spacer(Modifier.height(12.dp))
            CircledButton(stringResource(R.string.close), onClick = onClose)
        }
    }
}

fun formatJournalDate(iso: String): String {
    val date = runCatching { LocalDate.parse(iso) }.getOrElse { LocalDate.now() }
    return date.format(DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy", Locale.ENGLISH))
}

@Composable
fun weatherLabel(
    weather: DayWeather?,
    units: TemperatureUnit,
): String {
    if (weather == null) return ""
    val celsius = weather.temperatureC
    val amount =
        if (units == TemperatureUnit.Fahrenheit) {
            ((celsius * 9) / 5) + 32
        } else {
            celsius
        }
    val unit = if (units == TemperatureUnit.Fahrenheit) "°F" else "°C"
    val shown = amount.toInt()
    val word = weather.word.replaceFirstChar { letter -> letter.titlecase() }
    return stringResource(R.string.weather_line, word, "$shown$unit")
}

@Composable
fun FootnotedHeadline(
    headline: String,
    notes: List<JournalNote>,
    onOpen: (JournalNote) -> Unit,
) {
    val hits = headlineHits(headline, notes)
    if (hits.isEmpty()) {
        HandText(headline, size = TitleSize)
        return
    }
    val colors = journalColors()
    var layout by remember { mutableStateOf<TextLayoutResult?>(null) }
    val annotated =
        buildAnnotatedString {
            var cursor = 0
            for (hit in hits) {
                append(headline.substring(cursor, hit.start))
                pushStringAnnotation(tag = "note", annotation = hit.note.word)
                append(headline.substring(hit.start, hit.end))
                pop()
                cursor = hit.end
            }
            append(headline.substring(cursor))
        }
    Text(
        text = annotated,
        color = colors.ink,
        fontFamily = Handwritten,
        fontSize = TitleSize,
        style = TextStyle(lineHeight = TitleSize * 1.28f),
        onTextLayout = { layout = it },
        modifier =
            Modifier
                .pointerInput(headline, notes) {
                    detectTapGestures { offset ->
                        val at = layout?.getOffsetForPosition(offset) ?: return@detectTapGestures
                        val word =
                            annotated
                                .getStringAnnotations("note", at, at)
                                .firstOrNull()
                                ?.item
                        notes.find { it.word.equals(word, ignoreCase = true) }?.let(onOpen)
                    }
                }.drawWithContent {
                    drawContent()
                    val drawn = layout ?: return@drawWithContent
                    for (hit in hits) {
                        val start = drawn.getBoundingBox(hit.start)
                        val end = drawn.getBoundingBox((hit.end - 1).coerceAtLeast(hit.start))
                        drawLine(
                            color = colors.ink,
                            start = Offset(start.left, start.bottom),
                            end = Offset(end.right, start.bottom),
                            strokeWidth = 2f,
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(DOTTED_ON_PX, DOTTED_OFF_PX)),
                        )
                    }
                },
    )
}

private data class HeadlineHit(
    val start: Int,
    val end: Int,
    val note: JournalNote,
)

private fun headlineHits(
    headline: String,
    notes: List<JournalNote>,
): List<HeadlineHit> {
    val lower = headline.lowercase()
    return notes
        .mapNotNull { note ->
            val at = lower.indexOf(note.word.lowercase())
            if (at < 0) {
                null
            } else {
                HeadlineHit(at, at + note.word.length, note)
            }
        }.sortedBy { it.start }
}
