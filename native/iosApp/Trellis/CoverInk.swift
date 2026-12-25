import SwiftUI

struct CoverOutlineLeaf: View {
    let color: Color

    var body: some View {
        ZStack {
            CoverLeafShape()
                .stroke(color, style: StrokeStyle(lineWidth: JournalMeasure.coverStroke, lineCap: .round))
            CoverLeafVein()
                .stroke(color, style: StrokeStyle(lineWidth: JournalMeasure.coverStroke, lineCap: .round))
        }
        .frame(width: JournalMeasure.coverLeafWidth, height: JournalMeasure.coverLeafHeight)
        .rotationEffect(.degrees(-18))
        .accessibilityHidden(true)
    }
}

struct CoverLeafShape: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.midX, y: rect.maxY))
        path.addQuadCurve(
            to: CGPoint(x: rect.midX, y: rect.minY),
            control: CGPoint(x: rect.minX, y: rect.midY)
        )
        path.addQuadCurve(
            to: CGPoint(x: rect.midX, y: rect.maxY),
            control: CGPoint(x: rect.maxX, y: rect.midY)
        )
        return path
    }
}

struct CoverLeafVein: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.midX, y: rect.maxY * 0.92))
        path.addQuadCurve(
            to: CGPoint(x: rect.midX, y: rect.minY + rect.height * 0.18),
            control: CGPoint(x: rect.midX + rect.width * 0.08, y: rect.midY)
        )
        return path
    }
}

struct HandDrawnRoundRect: Shape {
    var cornerRadius: CGFloat
    var seed: CGFloat
    var amplitude: CGFloat = JournalMeasure.coverWobble

    func path(in rect: CGRect) -> Path {
        let inset = rect.insetBy(dx: JournalMeasure.coverStroke, dy: JournalMeasure.coverStroke)
        return sampledHandPath(steps: 96, closed: true) { along in
            let point = pointOnRoundRect(inset, cornerRadius: cornerRadius, along: along)
            let nextAlong = min(1, along + 0.012)
            let next = pointOnRoundRect(inset, cornerRadius: cornerRadius, along: nextAlong)
            let bump = wobble(along, seed: seed, amplitude: amplitude)
            return offsetPerpendicular(from: point, toward: next, by: bump)
        }
    }
}

struct HandDrawnOval: Shape {
    var seed: CGFloat
    var amplitude: CGFloat = JournalMeasure.coverWobble

    func path(in rect: CGRect) -> Path {
        let inset = rect.insetBy(dx: JournalMeasure.coverStroke, dy: JournalMeasure.coverStroke)
        return sampledHandPath(steps: 72, closed: true) { along in
            let angle = along * .pi * 2
            let bump = wobble(along, seed: seed, amplitude: amplitude)
            return CGPoint(
                x: inset.midX + cos(angle) * (inset.width / 2 + bump),
                y: inset.midY + sin(angle) * (inset.height / 2 + bump * 0.55)
            )
        }
    }
}

struct HandDrawnRule: Shape {
    var seed: CGFloat
    var amplitude: CGFloat = JournalMeasure.coverWobble

    func path(in rect: CGRect) -> Path {
        sampledHandPath(steps: 28, closed: false) { along in
            CGPoint(
                x: rect.minX + rect.width * along,
                y: rect.midY + wobble(along, seed: seed, amplitude: amplitude)
            )
        }
    }
}

struct CoverInkButton: View {
    let title: String
    let theme: JournalLook
    var seed: CGFloat = 1.7
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(theme.ink)
                .padding(.horizontal, JournalMeasure.coverButtonPadX)
                .padding(.vertical, JournalMeasure.coverButtonPadY)
                .overlay(
                    HandDrawnOval(seed: seed)
                        .stroke(
                            theme.ink,
                            style: StrokeStyle(lineWidth: JournalMeasure.coverStroke, lineCap: .round)
                        )
                )
        }
        .buttonStyle(.plain)
        .frame(minHeight: JournalMeasure.minTap)
    }
}

struct CoverInkField: View {
    let placeholder: String
    @Binding var text: String
    let theme: JournalLook
    var secret: Bool = false
    var seed: CGFloat = 2.4

    var body: some View {
        field
            .font(JournalFont.hand(JournalMeasure.handwrittenBody))
            .foregroundStyle(theme.ink)
            .padding(.horizontal, JournalMeasure.coverFieldInset)
            .frame(maxWidth: .infinity, minHeight: JournalMeasure.coverFieldHeight, alignment: .leading)
            .overlay(
                HandDrawnRoundRect(cornerRadius: JournalMeasure.coverCorner, seed: seed)
                    .stroke(
                        theme.ink,
                        style: StrokeStyle(lineWidth: JournalMeasure.coverStroke, lineCap: .round)
                    )
            )
            .accessibilityLabel(placeholder)
    }

    @ViewBuilder
    private var field: some View {
        if secret {
            SecureField("", text: $text, prompt: prompt)
                .textContentType(.password)
        } else {
            TextField("", text: $text, prompt: prompt)
                .textContentType(.username)
                .keyboardType(.emailAddress)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
        }
    }

    private var prompt: Text {
        Text(placeholder)
            .font(JournalFont.hand(JournalMeasure.handwrittenBody))
            .foregroundStyle(theme.muted)
    }
}

struct CoverOrDivider: View {
    let theme: JournalLook

    var body: some View {
        HStack(spacing: JournalMeasure.coverOrGap) {
            orRule(seed: 0.8)
            Text(JournalCopy.orWord)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(theme.ink)
            orRule(seed: 2.6)
        }
        .accessibilityElement(children: .combine)
    }

    private func orRule(seed: CGFloat) -> some View {
        HandDrawnRule(seed: seed)
            .stroke(theme.ink, style: StrokeStyle(lineWidth: JournalMeasure.coverStroke, lineCap: .round))
            .frame(height: JournalMeasure.coverRuleHeight)
    }
}

struct CoverAccountLink: View {
    let title: String
    let theme: JournalLook
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(JournalFont.hand(JournalMeasure.handwrittenLink))
                .foregroundStyle(theme.ink)
                .overlay(alignment: .bottom) {
                    HandDrawnRule(seed: 3.1, amplitude: 0.9)
                        .stroke(
                            theme.ink,
                            style: StrokeStyle(lineWidth: JournalMeasure.coverUnderlineStroke, lineCap: .round)
                        )
                        .frame(height: JournalMeasure.coverUnderlineHeight)
                        .offset(y: JournalMeasure.coverUnderlineGap + JournalMeasure.coverUnderlineDrop)
                }
        }
        .buttonStyle(.plain)
        .frame(minHeight: JournalMeasure.minTap, alignment: .leading)
    }
}

/**
 Draws a sampled stroke, optionally closed.
 */
private func sampledHandPath(
    steps: Int,
    closed: Bool,
    point: (CGFloat) -> CGPoint
) -> Path {
    var path = Path()
    for index in 0...steps {
        let along = CGFloat(index) / CGFloat(steps)
        let drawn = point(along)
        if index == 0 {
            path.move(to: drawn)
        } else {
            path.addLine(to: drawn)
        }
    }
    if closed {
        path.closeSubpath()
    }
    return path
}

/**
 Walks a rounded rectangle clockwise from the top-left straight.
 */
private func pointOnRoundRect(_ rect: CGRect, cornerRadius: CGFloat, along: CGFloat) -> CGPoint {
    let radius = min(cornerRadius, rect.width / 2, rect.height / 2)
    let spans = roundRectSpans(rect, radius: radius)
    var distance = along.truncatingRemainder(dividingBy: 1) * spans.perimeter
    if distance < 0 {
        distance += spans.perimeter
    }
    return walkRoundRect(RoundRectWalk(rect: rect, radius: radius, distance: distance, spans: spans))
}

private struct RoundRectWalk {
    var rect: CGRect
    var radius: CGFloat
    var distance: CGFloat
    var spans: RoundRectSpans
}

private struct RoundRectSpans {
    var width: CGFloat
    var height: CGFloat
    var corner: CGFloat
    var perimeter: CGFloat
}

/**
 Measures the straight sides, one corner, and the full walk.
 */
private func roundRectSpans(_ rect: CGRect, radius: CGFloat) -> RoundRectSpans {
    let width = max(rect.width - 2 * radius, 0)
    let height = max(rect.height - 2 * radius, 0)
    let corner = .pi * radius / 2
    return RoundRectSpans(
        width: width,
        height: height,
        corner: corner,
        perimeter: 2 * (width + height) + 4 * corner
    )
}

/**
 Places one point along the rounded-rectangle walk.
 */
private func walkRoundRect(_ walk: RoundRectWalk) -> CGPoint {
    var left = walk.distance
    for hop in roundRectHops(walk) {
        if left <= hop.length {
            return hop.point(left)
        }
        left -= hop.length
    }
    return CGPoint(x: walk.rect.minX + walk.radius, y: walk.rect.minY)
}

private struct RoundRectHop {
    var length: CGFloat
    var point: (CGFloat) -> CGPoint
}

/**
 Lists the eight sides and corners of a rounded rectangle.
 */
private func roundRectHops(_ walk: RoundRectWalk) -> [RoundRectHop] {
    let rect = walk.rect
    let radius = walk.radius
    let spans = walk.spans
    return [
        RoundRectHop(length: spans.width) { along in
            CGPoint(x: rect.minX + radius + along, y: rect.minY)
        },
        RoundRectHop(length: spans.corner) { along in
            cornerPoint(
                center: CGPoint(x: rect.maxX - radius, y: rect.minY + radius),
                radius: radius,
                start: -.pi / 2,
                along: along
            )
        },
        RoundRectHop(length: spans.height) { along in
            CGPoint(x: rect.maxX, y: rect.minY + radius + along)
        },
        RoundRectHop(length: spans.corner) { along in
            cornerPoint(
                center: CGPoint(x: rect.maxX - radius, y: rect.maxY - radius),
                radius: radius,
                start: 0,
                along: along
            )
        },
        RoundRectHop(length: spans.width) { along in
            CGPoint(x: rect.maxX - radius - along, y: rect.maxY)
        },
        RoundRectHop(length: spans.corner) { along in
            cornerPoint(
                center: CGPoint(x: rect.minX + radius, y: rect.maxY - radius),
                radius: radius,
                start: .pi / 2,
                along: along
            )
        },
        RoundRectHop(length: spans.height) { along in
            CGPoint(x: rect.minX, y: rect.maxY - radius - along)
        },
        RoundRectHop(length: spans.corner) { along in
            cornerPoint(
                center: CGPoint(x: rect.minX + radius, y: rect.minY + radius),
                radius: radius,
                start: .pi,
                along: along
            )
        }
    ]
}

/**
 Places a point on one rounded corner.
 */
private func cornerPoint(center: CGPoint, radius: CGFloat, start: CGFloat, along: CGFloat) -> CGPoint {
    let angle = start + (radius == 0 ? 0 : along / radius)
    return CGPoint(x: center.x + cos(angle) * radius, y: center.y + sin(angle) * radius)
}

/**
 Offsets a point across the stroke so the line wobbles.
 */
private func offsetPerpendicular(from point: CGPoint, toward next: CGPoint, by amount: CGFloat) -> CGPoint {
    let deltaX = next.x - point.x
    let deltaY = next.y - point.y
    let length = max(hypot(deltaX, deltaY), 0.001)
    return CGPoint(x: point.x - deltaY / length * amount, y: point.y + deltaX / length * amount)
}

/**
 Gives a small repeating offset so a drawn line is not straight.
 */
private func wobble(_ along: CGFloat, seed: CGFloat, amplitude: CGFloat) -> CGFloat {
    let first = sin((along + seed) * 7.3) * amplitude
    let second = sin((along + seed) * 13.1) * amplitude * 0.45
    return first + second
}
