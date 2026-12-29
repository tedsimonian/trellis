package app.trellis.android.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import app.trellis.JournalPhoto
import app.trellis.android.R
import app.trellis.android.garden.photoFrom
import app.trellis.android.journal.CircledButton
import app.trellis.android.journal.journalColors
import app.trellis.photoTilt
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File

private const val SMALL_PHOTO_PIXELS = 288
private const val FULL_PHOTO_PIXELS = 2048
private val SmallPhotoSide = 72.dp
private val FullPhotoHeight = 560.dp

/**
 * Tapes photos onto a page, each at its own slight angle. A tap opens one full size, where it can be
 * removed.
 */
@Composable
fun TapedPhotos(
    photos: List<JournalPhoto>,
    photoFile: (String) -> File,
    onRemove: (String) -> Unit,
) {
    if (photos.isEmpty()) return
    var opened by remember { mutableStateOf<String?>(null) }
    Spacer(Modifier.height(16.dp))
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        photos.forEachIndexed { place, photo ->
            SmallPhoto(photoFile(photo.id), photoTilt(place).toFloat()) { opened = photo.id }
        }
    }
    photos.find { it.id == opened }?.let { photo ->
        FullPhoto(photoFile(photo.id), onClose = { opened = null }, onRemove = { onRemove(photo.id) })
    }
}

@Composable
private fun SmallPhoto(
    file: File,
    tiltDegrees: Float,
    onOpen: () -> Unit,
) {
    val picture = pictureIn(file, SMALL_PHOTO_PIXELS)
    Column(
        modifier = Modifier.rotate(tiltDegrees).clickable(onClick = onOpen),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(modifier = Modifier.size(width = 36.dp, height = 10.dp).background(journalColors().tape))
        Box(modifier = Modifier.background(journalColors().paper).padding(6.dp).size(SmallPhotoSide)) {
            if (picture != null) {
                Image(
                    bitmap = picture,
                    contentDescription = stringResource(R.string.photo_full),
                    modifier = Modifier.size(SmallPhotoSide),
                    contentScale = ContentScale.Crop,
                )
            }
        }
    }
}

@Composable
private fun FullPhoto(
    file: File,
    onClose: () -> Unit,
    onRemove: () -> Unit,
) {
    var asking by remember { mutableStateOf(false) }
    val picture = pictureIn(file, FULL_PHOTO_PIXELS)
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Column(
            modifier = Modifier.fillMaxWidth().background(journalColors().paper).padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            if (picture != null) {
                Image(
                    bitmap = picture,
                    contentDescription = stringResource(R.string.photo_full),
                    modifier = Modifier.fillMaxWidth().heightIn(max = FullPhotoHeight),
                    contentScale = ContentScale.Fit,
                )
            }
            Spacer(Modifier.height(12.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                CircledButton(stringResource(R.string.close), onClick = onClose)
                CircledButton(stringResource(R.string.remove_photo)) { asking = true }
            }
        }
    }
    if (asking) {
        Dialog(onDismissRequest = { asking = false }) {
            ConfirmAsk(
                ask = stringResource(R.string.remove_photo_ask),
                keep = stringResource(R.string.keep_photo),
                act = stringResource(R.string.remove_photo),
                onKeep = { asking = false },
                onAct = onRemove,
            )
        }
    }
}

@Composable
private fun pictureIn(
    file: File,
    longestSide: Int,
): ImageBitmap? {
    val picture by produceState<ImageBitmap?>(null, file, longestSide) {
        value = withContext(Dispatchers.IO) { photoFrom(file, longestSide)?.asImageBitmap() }
    }
    return picture
}
