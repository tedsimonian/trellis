package app.trellis.android.garden

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import app.trellis.PHOTO_QUALITY_PERCENTS
import app.trellis.photoFileName
import app.trellis.photoFits
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.io.OutputStream

private const val PHOTO_FOLDER = "journal-photos"
private const val LONGEST_SIDE_PIXELS = 2048
private const val QUARTER_TURN = 90f
private const val HALF_TURN = 180f
private const val THREE_QUARTER_TURN = 270f

/**
 * Holds the journal's photos as files of the app's own. The address a photo picker gives stops
 * opening once the phone restarts, so a photo is copied here the moment it is picked.
 */
class PhotoFiles(
    context: Context,
) {
    private val resolver = context.contentResolver
    private val folder = File(context.filesDir, PHOTO_FOLDER)

    /**
     * Copies a picked photo, upright and small enough to send, however large it was. The copy is
     * drawn afresh, so the place the photo was taken stays behind.
     *
     * @returns false when the picked photo cannot be read
     */
    fun keep(
        uri: String,
        photoId: String,
    ): Boolean =
        runCatching {
            val source = Uri.parse(uri)
            val photo = uprightPhoto { resolver.openInputStream(source) } ?: return false
            write(photoId, jpegThatFits(photo) ?: return false)
        }.getOrDefault(false)

    /**
     * Keeps a photo the account sent. Answers false when this phone has no room for it.
     */
    fun write(
        photoId: String,
        jpeg: ByteArray,
    ): Boolean = runCatching { writeWhole(photoId) { it.write(jpeg) } }.getOrDefault(false)

    fun fileOf(photoId: String): File = File(folder, photoFileName(photoId))

    fun bytesOf(photoId: String): ByteArray? = fileOf(photoId).takeIf { it.isFile }?.readBytes()

    fun delete(photoIds: List<String>) {
        photoIds.forEach { fileOf(it).delete() }
    }

    /**
     * Clears images no page holds, left by a change that was cut short. Only safe before a photo can
     * be added, because an image is written before its page names it.
     */
    fun keepOnly(photoIds: List<String>) {
        val kept = photoIds.map(::photoFileName).toSet()
        folder.listFiles()?.filter { it.name !in kept }?.forEach { it.delete() }
    }

    /**
     * Writes the image out to the disk itself before it takes its name. Without that, a phone that
     * loses power soon after is left with an empty photo.
     */
    private fun writeWhole(
        photoId: String,
        fill: (OutputStream) -> Unit,
    ): Boolean {
        folder.mkdirs()
        val unfinished = File(folder, "$photoId.part")
        unfinished.outputStream().use {
            fill(it)
            it.fd.sync()
        }
        return unfinished.renameTo(fileOf(photoId))
    }
}

private fun jpegThatFits(photo: Bitmap): ByteArray? =
    PHOTO_QUALITY_PERCENTS.firstNotNullOfOrNull { quality ->
        val jpeg = ByteArrayOutputStream()
        photo.compress(Bitmap.CompressFormat.JPEG, quality, jpeg)
        jpeg.toByteArray().takeIf { photoFits(it.size) }
    }

/**
 * Reads a stored photo at about the size it is shown.
 *
 * @param longestSide - in pixels
 */
fun photoFrom(
    file: File,
    longestSide: Int,
): Bitmap? = sampledPhoto(longestSide) { file.takeIf { it.isFile }?.inputStream() }

private fun uprightPhoto(open: () -> InputStream?): Bitmap? {
    val sampled = sampledPhoto(LONGEST_SIDE_PIXELS, open) ?: return null
    val turn = open()?.use(::turnOf) ?: 0f
    val longest = maxOf(sampled.width, sampled.height)
    val scale = minOf(1f, LONGEST_SIDE_PIXELS.toFloat() / longest)
    val matrix =
        Matrix().apply {
            postScale(scale, scale)
            postRotate(turn)
        }
    return Bitmap.createBitmap(sampled, 0, 0, sampled.width, sampled.height, matrix, true)
}

private fun sampledPhoto(
    longestSide: Int,
    open: () -> InputStream?,
): Bitmap? {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    open()?.use { BitmapFactory.decodeStream(it, null, bounds) }
    val sampling = BitmapFactory.Options().apply { inSampleSize = sampleSize(bounds, longestSide) }
    return open()?.use { BitmapFactory.decodeStream(it, null, sampling) }
}

/**
 * The largest halving that keeps the photo at least as large as asked.
 */
private fun sampleSize(
    bounds: BitmapFactory.Options,
    longestSide: Int,
): Int {
    val longest = maxOf(bounds.outWidth, bounds.outHeight)
    var sample = 1
    while (longest / (sample * 2) >= longestSide) sample *= 2
    return sample
}

private fun turnOf(photo: InputStream): Float =
    when (ExifInterface(photo).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
        ExifInterface.ORIENTATION_ROTATE_90 -> QUARTER_TURN
        ExifInterface.ORIENTATION_ROTATE_180 -> HALF_TURN
        ExifInterface.ORIENTATION_ROTATE_270 -> THREE_QUARTER_TURN
        else -> 0f
    }
