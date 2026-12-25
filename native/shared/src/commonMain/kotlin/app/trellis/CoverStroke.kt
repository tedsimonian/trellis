package app.trellis

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin

private const val OVAL_STEPS = 72

private const val ROUND_RECT_STEPS = 96

private const val RULE_STEPS = 28

private const val WOBBLE_SLOW = 7.3f

private const val WOBBLE_FAST = 13.1f

private const val WOBBLE_SECOND = 0.45f

private const val OVAL_VERTICAL = 0.55f

private const val NEXT_ALONG = 0.012f

private const val MIN_LENGTH = 0.001f

data class CoverPoint(
    val x: Float,
    val y: Float,
)

data class CoverStrokeFrame(
    val width: Float,
    val height: Float,
    val seed: Float,
    val amplitude: Float,
    val stroke: Float,
)

/**
 * Gives a small repeating offset so a drawn line is not straight.
 */
fun coverWobble(
    along: Float,
    seed: Float,
    amplitude: Float,
): Float {
    val first = sin((along + seed) * WOBBLE_SLOW) * amplitude
    val second = sin((along + seed) * WOBBLE_FAST) * amplitude * WOBBLE_SECOND
    return first + second
}

/**
 * Samples a hand-drawn oval inside the frame.
 */
fun coverOvalPoints(frame: CoverStrokeFrame): List<CoverPoint> {
    val inset = frame.stroke
    val left = inset
    val top = inset
    val width = (frame.width - inset * 2f).coerceAtLeast(MIN_LENGTH)
    val height = (frame.height - inset * 2f).coerceAtLeast(MIN_LENGTH)
    val midX = left + width / 2f
    val midY = top + height / 2f
    return List(OVAL_STEPS + 1) { index ->
        val along = index.toFloat() / OVAL_STEPS
        val angle = along * PI.toFloat() * 2f
        val bump = coverWobble(along, frame.seed, frame.amplitude)
        CoverPoint(
            x = midX + cos(angle) * (width / 2f + bump),
            y = midY + sin(angle) * (height / 2f + bump * OVAL_VERTICAL),
        )
    }
}

/**
 * Samples a hand-drawn rounded rectangle inside the frame.
 *
 * @param radius - the corner radius, in the same pixels as the frame
 */
fun coverRoundRectPoints(
    frame: CoverStrokeFrame,
    radius: Float,
): List<CoverPoint> {
    val inset = frame.stroke
    val left = inset
    val top = inset
    val right = frame.width - inset
    val bottom = frame.height - inset
    val corner = radius.coerceAtMost((right - left) / 2f).coerceAtMost((bottom - top) / 2f)
    return List(ROUND_RECT_STEPS + 1) { index ->
        val along = index.toFloat() / ROUND_RECT_STEPS
        val point = pointOnRoundRect(RoundRectBox(left, top, right, bottom, corner), along)
        val nextAlong = (along + NEXT_ALONG).coerceAtMost(1f)
        val next = pointOnRoundRect(RoundRectBox(left, top, right, bottom, corner), nextAlong)
        val bump = coverWobble(along, frame.seed, frame.amplitude)
        offsetPerpendicular(point, next, bump)
    }
}

/**
 * Samples a hand-drawn horizontal rule across the frame.
 */
fun coverRulePoints(frame: CoverStrokeFrame): List<CoverPoint> {
    val midY = frame.height / 2f
    return List(RULE_STEPS + 1) { index ->
        val along = index.toFloat() / RULE_STEPS
        CoverPoint(
            x = frame.width * along,
            y = midY + coverWobble(along, frame.seed, frame.amplitude),
        )
    }
}

private data class RoundRectBox(
    val left: Float,
    val top: Float,
    val right: Float,
    val bottom: Float,
    val radius: Float,
)

private fun pointOnRoundRect(
    box: RoundRectBox,
    along: Float,
): CoverPoint {
    val width = (box.right - box.left - 2f * box.radius).coerceAtLeast(0f)
    val height = (box.bottom - box.top - 2f * box.radius).coerceAtLeast(0f)
    val corner = PI.toFloat() * box.radius / 2f
    val perimeter = 2f * (width + height) + 4f * corner
    var left = along.coerceIn(0f, 1f) * perimeter
    val hops = roundRectHops(box, width, height, corner)
    for (hop in hops) {
        if (left <= hop.length) {
            return hop.point(left)
        }
        left -= hop.length
    }
    return CoverPoint(box.left + box.radius, box.top)
}

private data class RoundRectHop(
    val length: Float,
    val point: (Float) -> CoverPoint,
)

private fun roundRectHops(
    box: RoundRectBox,
    width: Float,
    height: Float,
    corner: Float,
): List<RoundRectHop> {
    val radius = box.radius
    return listOf(
        RoundRectHop(width) { along -> CoverPoint(box.left + radius + along, box.top) },
        RoundRectHop(corner) { along ->
            cornerPoint(
                CornerWalk(box.right - radius, box.top + radius, radius, -PI.toFloat() / 2f, along),
            )
        },
        RoundRectHop(height) { along -> CoverPoint(box.right, box.top + radius + along) },
        RoundRectHop(corner) { along ->
            cornerPoint(CornerWalk(box.right - radius, box.bottom - radius, radius, 0f, along))
        },
        RoundRectHop(width) { along -> CoverPoint(box.right - radius - along, box.bottom) },
        RoundRectHop(corner) { along ->
            cornerPoint(
                CornerWalk(box.left + radius, box.bottom - radius, radius, PI.toFloat() / 2f, along),
            )
        },
        RoundRectHop(height) { along -> CoverPoint(box.left, box.bottom - radius - along) },
        RoundRectHop(corner) { along ->
            cornerPoint(CornerWalk(box.left + radius, box.top + radius, radius, PI.toFloat(), along))
        },
    )
}

private data class CornerWalk(
    val centerX: Float,
    val centerY: Float,
    val radius: Float,
    val start: Float,
    val along: Float,
)

private fun cornerPoint(walk: CornerWalk): CoverPoint {
    val angle = walk.start + if (walk.radius == 0f) 0f else walk.along / walk.radius
    return CoverPoint(
        walk.centerX + cos(angle) * walk.radius,
        walk.centerY + sin(angle) * walk.radius,
    )
}

private fun offsetPerpendicular(
    from: CoverPoint,
    toward: CoverPoint,
    amount: Float,
): CoverPoint {
    val deltaX = toward.x - from.x
    val deltaY = toward.y - from.y
    val length = hypot(deltaX, deltaY).coerceAtLeast(MIN_LENGTH)
    return CoverPoint(from.x - deltaY / length * amount, from.y + deltaX / length * amount)
}
