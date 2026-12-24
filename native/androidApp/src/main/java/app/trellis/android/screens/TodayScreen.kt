package app.trellis.android.screens

import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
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
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import app.trellis.android.R
import app.trellis.android.garden.GardenBook
import app.trellis.android.garden.JournalTask
import app.trellis.android.garden.LengthUnit
import app.trellis.android.garden.TaskMark
import app.trellis.android.garden.TemperatureUnit
import app.trellis.android.garden.TapedPhoto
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
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

@Composable
fun TodayScreen(
    book: GardenBook,
    online: Boolean,
    onDiary: () -> Unit,
    onSettings: () -> Unit,
    onDidIt: (String) -> Unit,
    onNotDone: (String, String, String) -> Unit,
    onAddPhoto: () -> Unit,
) {
    val pending = book.tasks.filter { it.mark == TaskMark.Open }
    val task = pending.firstOrNull()
    var seeMore by remember { mutableStateOf(false) }
    var howTo by remember { mutableStateOf(false) }
    var notDone by remember { mutableStateOf(false) }
    var reason by remember { mutableStateOf("") }
    var note by remember { mutableStateOf("") }
    var openPhoto by remember { mutableStateOf<String?>(null) }
    var swipe by remember { mutableFloatStateOf(0f) }

    JournalScaffold {
        JournalHead(
            book = book,
            dateIso = book.todayIso.ifEmpty { LocalDate.now().toString() },
            onDate = onDiary,
            onSettings = onSettings,
        )
        Spacer(Modifier.height(16.dp))
        if (task == null) {
            HandText(stringResource(R.string.written_tasks_done), size = TitleSize)
            if (!online) {
                Spacer(Modifier.height(18.dp))
                HandText(stringResource(R.string.offline_more_tasks), color = journalColors().mute)
            }
        } else {
            Column(
                modifier =
                    Modifier.pointerInput(task.id) {
                        detectHorizontalDragGestures(
                            onDragEnd = {
                                if (swipe > 80f) onDidIt(task.id)
                                swipe = 0f
                            },
                            onHorizontalDrag = { _, amount -> swipe += amount },
                        )
                    },
            ) {
                HandText(task.instruction, size = TitleSize)
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                    UnderlinedLink(stringResource(R.string.see_more)) { seeMore = !seeMore }
                    UnderlinedLink(task.actionLink) { howTo = !howTo }
                }
                if (seeMore) {
                    Spacer(Modifier.height(10.dp))
                    HandText(task.detail)
                    book.place?.let { HandText(stringResource(R.string.see_more_place, it.line()), color = journalColors().mute) }
                }
                if (howTo) {
                    Spacer(Modifier.height(10.dp))
                    HandText(task.detail)
                }
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    CircledButton(stringResource(R.string.did_it)) { onDidIt(task.id) }
                    CircledButton(stringResource(R.string.not_done)) { notDone = true }
                }
            }
            if (!online) {
                Spacer(Modifier.height(16.dp))
                HandText(stringResource(R.string.offline_can_mark), color = journalColors().mute)
            }
            TapedPhotos(book.photos) { openPhoto = it }
            if (pending.size > 1) {
                Spacer(Modifier.height(36.dp))
                HandText(stringResource(R.string.another_task_waiting), color = journalColors().leaf)
            }
        }
        if (notDone && task != null) {
            Spacer(Modifier.height(16.dp))
            NotDoneNote(
                reason = reason,
                note = note,
                onReason = { reason = it },
                onNote = { note = it },
                onPhoto = onAddPhoto,
                onKeep = {
                    onNotDone(task.id, reason.ifBlank { note }, note)
                    notDone = false
                    reason = ""
                    note = ""
                },
            )
        }
    }
    openPhoto?.let { uri ->
        FullPhoto(uri) { openPhoto = null }
    }
}

@Composable
fun PastScreen(
    pageDate: String,
    book: GardenBook,
    onDiary: () -> Unit,
    onEarlier: (String) -> Unit,
    onChange: (String, TaskMark) -> Unit,
) {
    val page = book.diary.find { it.dateIso == pageDate }
    var warning by remember { mutableStateOf(false) }
    var changingId by remember { mutableStateOf<String?>(null) }
    JournalScaffold {
        JournalHead(
            book = book.copy(weather = page?.weather ?: book.weather),
            dateIso = pageDate,
            onDate = onDiary,
            onSettings = null,
        )
        Spacer(Modifier.height(16.dp))
        if (page == null) {
            HandText(stringResource(R.string.no_pages_yet), size = TitleSize)
        } else {
            page.tasks.forEach { task ->
                HandText(task.instruction, size = TitleSize)
                HandText(answerLine(task), color = journalColors().mute)
                Spacer(Modifier.height(8.dp))
                CircledButton(stringResource(R.string.change)) {
                    changingId = task.id
                    warning = true
                }
                Spacer(Modifier.height(12.dp))
            }
        }
        val earlier = book.diary.map { it.dateIso }.filter { it < pageDate }.maxOrNull()
        if (earlier != null) {
            UnderlinedLink(stringResource(R.string.flip_earlier)) { onEarlier(earlier) }
        }
        if (warning) {
            Spacer(Modifier.height(12.dp))
            StickyNote {
                HandText(stringResource(R.string.later_tasks_redone), size = TitleSize)
                HandText(stringResource(R.string.change_warning))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    CircledButton(stringResource(R.string.continue_label)) {
                        val id = changingId
                        val current = page?.tasks?.find { it.id == id }?.mark
                        if (id != null && current != null) {
                            val next = if (current == TaskMark.Done) TaskMark.NotDone else TaskMark.Done
                            onChange(id, next)
                        }
                        warning = false
                    }
                    CircledButton(stringResource(R.string.leave_it)) { warning = false }
                }
            }
        }
    }
}

@Composable
fun JournalHead(
    book: GardenBook,
    dateIso: String,
    onDate: () -> Unit,
    onSettings: (() -> Unit)?,
) {
    val colors = journalColors()
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        WeatherDrawing(book.weather.kind)
        HandText(weatherLabel(book), color = colors.mute)
    }
    HandText(
        text = formatJournalDate(dateIso),
        color = colors.mute,
        modifier = Modifier.fillMaxWidth().clickable(onClick = onDate),
        align = androidx.compose.ui.text.style.TextAlign.End,
    )
    if (onSettings != null) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
            UnderlinedLink(stringResource(R.string.today_settings), onClick = onSettings)
        }
    }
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
fun weatherLabel(book: GardenBook): String {
    val amount =
        if (book.temperatureUnit == TemperatureUnit.Fahrenheit) {
            ((book.weather.celsius * 9) / 5) + 32
        } else {
            book.weather.celsius
        }
    val unit = if (book.temperatureUnit == TemperatureUnit.Fahrenheit) "°F" else "°C"
    return stringResource(R.string.weather_line, book.weather.word, "$amount$unit")
}

@Composable
private fun answerLine(task: JournalTask): String =
    when (task.mark) {
        TaskMark.Done -> stringResource(R.string.did_it_on_this_day)
        TaskMark.NotDone -> task.notDoneReason ?: stringResource(R.string.not_done_on_this_day)
        TaskMark.Open -> ""
    }
