import CoreText
import Shared
import SwiftUI
import UIKit

struct CoverTrellisLeaf: View {
    let paperWidth: CGFloat

    var body: some View {
        let leaf = coverBox(CoverLayoutKt.COVER_LEAF, paperWidth: paperWidth)
        let side = leaf.height * CGFloat(CoverLayoutKt.COVER_MARK_SIDE / CoverLayoutKt.COVER_MARK_LEAF_HEIGHT)
        Image("TrellisMark")
            .resizable()
            .scaledToFit()
            .frame(width: side, height: side)
            .offset(
                x: -side * CGFloat(CoverLayoutKt.COVER_MARK_LEAF_LEFT / CoverLayoutKt.COVER_MARK_SIDE),
                y: -side * CGFloat(CoverLayoutKt.COVER_MARK_LEAF_TOP / CoverLayoutKt.COVER_MARK_SIDE)
            )
            .frame(width: leaf.width, height: leaf.height, alignment: .topLeading)
            .accessibilityHidden(true)
    }
}

struct CoverStrokeOval: Shape {
    var seed: CGFloat
    var paperWidth: CGFloat

    func path(in rect: CGRect) -> Path {
        sharedStrokePath(
            CoverStrokeKt.coverOvalPoints(
                box: CoverStrokeBox(
                    width: Float(rect.width),
                    height: Float(rect.height),
                    paperWidth: Float(paperWidth)
                ),
                seed: Float(seed)
            )
        )
    }
}

struct CoverStrokeRoundRect: Shape {
    var cornerRadius: CGFloat
    var seed: CGFloat
    var paperWidth: CGFloat

    func path(in rect: CGRect) -> Path {
        sharedStrokePath(
            CoverStrokeKt.coverRoundRectPoints(
                box: CoverStrokeBox(
                    width: Float(rect.width),
                    height: Float(rect.height),
                    paperWidth: Float(paperWidth)
                ),
                cornerRadius: Float(cornerRadius),
                seed: Float(seed)
            )
        )
    }
}

struct CoverStrokeRule: Shape {
    var seed: CGFloat
    var paperWidth: CGFloat

    func path(in rect: CGRect) -> Path {
        sharedStrokePath(
            CoverStrokeKt.coverRulePoints(
                box: CoverStrokeBox(
                    width: Float(rect.width),
                    height: Float(rect.height),
                    paperWidth: Float(paperWidth)
                ),
                seed: Float(seed)
            )
        )
    }
}

struct CoverInkButton: View {
    let title: String
    let theme: JournalLook
    let paperWidth: CGFloat
    var seed: CGFloat = CGFloat(CoverLayoutKt.COVER_GOOGLE_SEED)
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(JournalFont.hand(coverPaper(CoverLayoutKt.COVER_BODY_FONT, paperWidth: paperWidth)))
                .foregroundStyle(theme.ink)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .overlay(
                    CoverStrokeOval(seed: seed, paperWidth: paperWidth)
                        .stroke(
                            theme.ink,
                            style: StrokeStyle(
                                lineWidth: coverPaper(CoverLayoutKt.COVER_STROKE, paperWidth: paperWidth),
                                lineCap: .round
                            )
                        )
                )
        }
        .buttonStyle(.plain)
    }
}

struct CoverInkField: View {
    let placeholder: String
    @Binding var text: String
    let theme: JournalLook
    let paperWidth: CGFloat
    var secret: Bool = false
    var seed: CGFloat = CGFloat(CoverLayoutKt.COVER_EMAIL_SEED)

    var body: some View {
        field
            .font(JournalFont.hand(coverPaper(CoverLayoutKt.COVER_BODY_FONT, paperWidth: paperWidth)))
            .foregroundStyle(theme.ink)
            .padding(.horizontal, coverPaper(CoverLayoutKt.COVER_FIELD_INSET, paperWidth: paperWidth))
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            .overlay(
                CoverStrokeRoundRect(
                    cornerRadius: coverPaper(CoverLayoutKt.COVER_FIELD_CORNER, paperWidth: paperWidth),
                    seed: seed,
                    paperWidth: paperWidth
                )
                .stroke(
                    theme.ink,
                    style: StrokeStyle(
                        lineWidth: coverPaper(CoverLayoutKt.COVER_STROKE, paperWidth: paperWidth),
                        lineCap: .round
                    )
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
            .font(JournalFont.hand(coverPaper(CoverLayoutKt.COVER_BODY_FONT, paperWidth: paperWidth)))
            .foregroundStyle(theme.muted)
    }
}

struct CoverOrDivider: View {
    let theme: JournalLook
    let paperWidth: CGFloat

    var body: some View {
        HStack(spacing: coverPaper(CoverLayoutKt.COVER_OR_GAP, paperWidth: paperWidth)) {
            orRule(seed: CGFloat(CoverLayoutKt.COVER_OR_LEFT_SEED))
                .frame(maxWidth: .infinity)
            Text(JournalCopy.orWord)
                .font(JournalFont.hand(coverPaper(CoverLayoutKt.COVER_OR_FONT, paperWidth: paperWidth)))
                .foregroundStyle(theme.ink)
                .offset(
                    y: coverHandInkCenterShift(
                        text: JournalCopy.orWord,
                        size: coverPaper(CoverLayoutKt.COVER_OR_FONT, paperWidth: paperWidth)
                    )
                )
            orRule(seed: CGFloat(CoverLayoutKt.COVER_OR_RIGHT_SEED))
                .frame(maxWidth: .infinity)
        }
        .accessibilityElement(children: .combine)
    }

    private func orRule(seed: CGFloat) -> some View {
        CoverStrokeRule(seed: seed, paperWidth: paperWidth)
            .stroke(
                theme.ink,
                style: StrokeStyle(
                    lineWidth: coverPaper(CoverLayoutKt.COVER_STROKE, paperWidth: paperWidth),
                    lineCap: .round
                )
            )
    }
}

struct CoverAccountLink: View {
    let title: String
    let theme: JournalLook
    let paperWidth: CGFloat
    let action: () -> Void

    var body: some View {
        let size = coverPaper(CoverLayoutKt.COVER_LINK_FONT, paperWidth: paperWidth)
        let ink = coverHandInkShift(text: title, size: size)
        Button(action: action) {
            Text(title)
                .font(JournalFont.hand(size))
                .foregroundStyle(theme.muted)
                .offset(x: ink.width, y: ink.height)
        }
        .buttonStyle(.plain)
        .frame(minHeight: JournalMeasure.minTap, alignment: .topLeading)
    }
}

struct CoverHandLabel: View {
    let text: String
    let size: CGFloat
    let color: Color

    var body: some View {
        let ink = coverHandInkShift(text: text, size: size)
        Text(text)
            .font(JournalFont.hand(size))
            .foregroundStyle(color)
            .offset(x: ink.width, y: ink.height)
    }
}

/**
 Scales a drawing-paper length onto this phone's paper.
 */
func coverPaper(_ drawingPx: Float, paperWidth: CGFloat) -> CGFloat {
    CGFloat(CoverLayoutKt.coverPaperLength(drawingPx: drawingPx, paperWidth: Float(paperWidth)))
}

/**
 Places a drawing-paper box onto this phone's paper.
 */
func coverBox(_ box: CoverBox, paperWidth: CGFloat) -> CGRect {
    let placed = CoverLayoutKt.coverPaperBox(box: box, paperWidth: Float(paperWidth))
    return CGRect(
        x: CGFloat(placed.left),
        y: CGFloat(placed.top),
        width: CGFloat(placed.width),
        height: CGFloat(placed.height)
    )
}

/**
 Shifts Caveat text so its ink starts at the shared cover box.
 */
func coverHandInkShift(text: String, size: CGFloat) -> CGSize {
    guard let metrics = coverHandInkMetrics(text: text, size: size) else {
        return .zero
    }
    return CGSize(width: -metrics.ink.minX, height: -(metrics.ascent - metrics.ink.maxY))
}

/**
 Shifts Caveat text so its ink is centered in the line box.
 */
func coverHandInkCenterShift(text: String, size: CGFloat) -> CGFloat {
    guard let metrics = coverHandInkMetrics(text: text, size: size) else {
        return 0
    }
    let lineHeight = metrics.ascent + metrics.descent
    let inkCenter = metrics.ascent - (metrics.ink.minY + metrics.ink.maxY) / 2
    return lineHeight / 2 - inkCenter
}

private struct CoverHandInkMetrics {
    let ascent: CGFloat
    let descent: CGFloat
    let ink: CGRect
}

private func coverHandInkMetrics(text: String, size: CGFloat) -> CoverHandInkMetrics? {
    guard let font = UIFont(name: "Caveat-Regular", size: size) else {
        return nil
    }
    let line = CTLineCreateWithAttributedString(
        NSAttributedString(string: text, attributes: [.font: font])
    )
    var ascent: CGFloat = 0
    var descent: CGFloat = 0
    var leading: CGFloat = 0
    CTLineGetTypographicBounds(line, &ascent, &descent, &leading)
    return CoverHandInkMetrics(
        ascent: ascent,
        descent: descent,
        ink: CTLineGetImageBounds(line, nil)
    )
}

/**
 Turns a packed shared stroke into a SwiftUI path.
 */
private func sharedStrokePath(_ packed: KotlinFloatArray) -> Path {
    var path = Path()
    let count = Int(packed.size)
    var index = 0
    while index + 1 < count {
        let point = CGPoint(
            x: CGFloat(packed.get(index: Int32(index))),
            y: CGFloat(packed.get(index: Int32(index + 1)))
        )
        if index == 0 {
            path.move(to: point)
        } else {
            path.addLine(to: point)
        }
        index += 2
    }
    return path
}
