package app.trellis.android

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val Paper = Color(0xFFF7F0E5)
private val Ink = Color(0xFF191715)
private val Leaf = Color(0xFF2C5519)
private val Cold = Color(0xFF13588B)

private val TrellisColors =
    lightColorScheme(
        primary = Leaf,
        onPrimary = Color.White,
        background = Paper,
        onBackground = Ink,
        surface = Color(0xFFEDE4D6),
        onSurface = Ink,
        secondary = Cold,
    )

@Composable
fun TrellisTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = TrellisColors,
        content = content,
    )
}
