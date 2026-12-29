package app.trellis

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

private const val OVAL_STEPS = 72
private const val ROUND_RECT_STEPS = 96
private const val RULE_STEPS = 28
private const val WALK_NUDGE = 0.012f

data class CoverStrokeBox(
    val width: Float,
    val height: Float,
    val paperWidth: Float,
)

/**
 * Samples the shared hand-drawn oval used on both covers.
 */
fun coverOvalPoints(
    box: CoverStrokeBox,
    seed: Float,
): FloatArray {
    val inset = coverPaperLength(COVER_STROKE, box.paperWidth) / 2f
    val amplitude = coverPaperLength(COVER_WOBBLE, box.paperWidth)
    return sampledHandPath(OVAL_STEPS, closed = true) { along ->
        val innerWidth = max(box.width - 2f * inset, 1f)
        val innerHeight = max(box.height - 2f * inset, 1f)
        val angle = along * PI.toFloat() * 2f
        val bump = coverWobble(along, seed, amplitude)
        CoverStrokePoint(
            x = inset + innerWidth / 2f + cos(angle) * (innerWidth / 2f + bump),
            y = inset + innerHeight / 2f + sin(angle) * (innerHeight / 2f + bump * 0.55f),
        )
    }
}

/**
 * Samples the shared hand-drawn rounded rectangle used on both covers.
 */
fun coverRoundRectPoints(
    box: CoverStrokeBox,
    cornerRadius: Float,
    seed: Float,
): FloatArray {
    val inset = coverPaperLength(COVER_STROKE, box.paperWidth) / 2f
    val amplitude = coverPaperLength(COVER_WOBBLE, box.paperWidth)
    val rect =
        CoverStrokeRect(
            left = inset,
            top = inset,
            right = max(box.width - inset, inset + 1f),
            bottom = max(box.height - inset, inset + 1f),
            cornerRadius = cornerRadius,
        )
    return sampledHandPath(ROUND_RECT_STEPS, closed = true) { along ->
        val point = pointOnRoundRect(rect, along)
        val next = pointOnRoundRect(rect, min(1f, along + WALK_NUDGE))
        offsetPerpendicular(point, next, coverWobble(along, seed, amplitude))
    }
}

/**
 * Samples the shared hand-drawn rule used on both covers.
 */
fun coverRulePoints(
    box: CoverStrokeBox,
    seed: Float,
): FloatArray {
    val amplitude = coverPaperLength(COVER_WOBBLE, box.paperWidth)
    return sampledHandPath(RULE_STEPS, closed = false) { along ->
        CoverStrokePoint(
            x = box.width * along,
            y = box.height / 2f + coverWobble(along, seed, amplitude),
        )
    }
}

private data class CoverStrokePoint(
    val x: Float,
    val y: Float,
)

private data class CoverStrokeRect(
    val left: Float,
    val top: Float,
    val right: Float,
    val bottom: Float,
    val cornerRadius: Float,
)

private fun sampledHandPath(
    steps: Int,
    closed: Boolean,
    point: (Float) -> CoverStrokePoint,
): FloatArray {
    val packed = FloatArray((steps + 1) * 2)
    for (index in 0..steps) {
        val drawn = point(index.toFloat() / steps.toFloat())
        packed[index * 2] = drawn.x
        packed[index * 2 + 1] = drawn.y
    }
    if (closed) {
        packed[steps * 2] = packed[0]
        packed[steps * 2 + 1] = packed[1]
    }
    return packed
}

private fun pointOnRoundRect(
    rect: CoverStrokeRect,
    along: Float,
): CoverStrokePoint {
    val width = rect.right - rect.left
    val height = rect.bottom - rect.top
    val radius = min(rect.cornerRadius, min(width / 2f, height / 2f))
    val straightWidth = max(width - 2f * radius, 0f)
    val straightHeight = max(height - 2f * radius, 0f)
    val corner = PI.toFloat() * radius / 2f
    val perimeter = 2f * (straightWidth + straightHeight) + 4f * corner
    var distance = along.mod(1f) * perimeter
    if (distance < 0f) {
        distance += perimeter
    }
    return walkRoundRect(
        CoverRoundRectWalk(rect, radius, straightWidth, straightHeight, corner, distance),
    )
}

private data class CoverRoundRectWalk(
    val rect: CoverStrokeRect,
    val radius: Float,
    val straightWidth: Float,
    val straightHeight: Float,
    val corner: Float,
    val distance: Float,
)

private fun walkRoundRect(walk: CoverRoundRectWalk): CoverStrokePoint {
    var left = walk.distance
    val hops = roundRectHops(walk)
    for ((length, hop) in hops) {
        if (left <= length) {
            return hop(left)
        }
        left -= length
    }
    return CoverStrokePoint(walk.rect.left + walk.radius, walk.rect.top)
}

private fun roundRectHops(walk: CoverRoundRectWalk): List<Pair<Float, (Float) -> CoverStrokePoint>> {
    val rect = walk.rect
    val radius = walk.radius
    return listOf(
        walk.straightWidth to { along: Float -> CoverStrokePoint(rect.left + radius + along, rect.top) },
        walk.corner to { along: Float ->
            cornerPoint(rect.right - radius, rect.top + radius, radius, -PI.toFloat() / 2f, along)
        },
        walk.straightHeight to { along: Float -> CoverStrokePoint(rect.right, rect.top + radius + along) },
        walk.corner to { along: Float ->
            cornerPoint(rect.right - radius, rect.bottom - radius, radius, 0f, along)
        },
        walk.straightWidth to { along: Float -> CoverStrokePoint(rect.right - radius - along, rect.bottom) },
        walk.corner to { along: Float ->
            cornerPoint(rect.left + radius, rect.bottom - radius, radius, PI.toFloat() / 2f, along)
        },
        walk.straightHeight to { along: Float -> CoverStrokePoint(rect.left, rect.bottom - radius - along) },
        walk.corner to { along: Float ->
            cornerPoint(rect.left + radius, rect.top + radius, radius, PI.toFloat(), along)
        },
    )
}

private fun cornerPoint(
    centerX: Float,
    centerY: Float,
    radius: Float,
    start: Float,
    along: Float,
): CoverStrokePoint {
    val angle = start + if (radius == 0f) 0f else along / radius
    return CoverStrokePoint(centerX + cos(angle) * radius, centerY + sin(angle) * radius)
}

private fun offsetPerpendicular(
    point: CoverStrokePoint,
    next: CoverStrokePoint,
    amount: Float,
): CoverStrokePoint {
    val deltaX = next.x - point.x
    val deltaY = next.y - point.y
    val length = max(hypot(deltaX, deltaY), 0.001f)
    return CoverStrokePoint(point.x - deltaY / length * amount, point.y + deltaX / length * amount)
}

private fun coverWobble(
    along: Float,
    seed: Float,
    amplitude: Float,
): Float {
    val first = sin((along + seed) * 7.3f) * amplitude
    val second = sin((along + seed) * 13.1f) * amplitude * 0.45f
    return first + second
}
