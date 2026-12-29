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
    var seed: CGFloat
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            CoverHandCentered(
                text: title,
                size: coverPaper(CoverLayoutKt.COVER_BODY_FONT, paperWidth: paperWidth),
                color: theme.ink
            )
            .overlay(
                CoverStrokeOval(seed: seed, paperWidth: paperWidth)
                    .stroke(theme.ink, style: coverStrokeStyle(paperWidth: paperWidth))
            )
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
    }
}

enum CoverFieldKind {
    case email
    case password
    case newPassword
}

struct CoverInkField: View {
    let placeholder: String
    @Binding var text: String
    let theme: JournalLook
    let paperWidth: CGFloat
    let kind: CoverFieldKind
    var focus: FocusState<CoverFieldKind?>.Binding
    let onReturn: () -> Void

    var body: some View {
        let fontSize = coverPaper(CoverLayoutKt.COVER_BODY_FONT, paperWidth: paperWidth)
        let inset = coverPaper(CoverLayoutKt.COVER_FIELD_INSET, paperWidth: paperWidth)
        GeometryReader { proxy in
            field
                .focused(focus, equals: kind)
                .onSubmit(onReturn)
                .accessibilityLabel(placeholder)
                .font(JournalFont.coverHand(fontSize))
                .foregroundStyle(theme.ink)
                .padding(.horizontal, inset)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                .overlay(alignment: .topLeading) {
                    if text.isEmpty {
                        CoverHandLabel(
                            text: placeholder,
                            size: fontSize,
                            color: theme.muted
                        )
                        .padding(.leading, inset)
                        .offset(y: coverHandLineTop(fieldHeight: proxy.size.height, fontSize: fontSize))
                        .allowsHitTesting(false)
                        .accessibilityHidden(true)
                    }
                }
                .contentShape(Rectangle())
                .onTapGesture { focus.wrappedValue = kind }
        }
        .overlay(
            CoverStrokeRoundRect(
                cornerRadius: coverPaper(CoverLayoutKt.COVER_FIELD_CORNER, paperWidth: paperWidth),
                seed: seed,
                paperWidth: paperWidth
            )
            .stroke(theme.ink, style: coverStrokeStyle(paperWidth: paperWidth))
            .allowsHitTesting(false)
        )
    }

    private var seed: CGFloat {
        CGFloat(kind == .email ? CoverLayoutKt.COVER_EMAIL_SEED : CoverLayoutKt.COVER_PASSWORD_SEED)
    }

    @ViewBuilder
    private var field: some View {
        switch kind {
        case .password:
            SecureField("", text: $text, prompt: Text(""))
                .textContentType(.password)
                .submitLabel(.go)
        case .newPassword:
            SecureField("", text: $text, prompt: Text(""))
                .textContentType(.newPassword)
                .submitLabel(.go)
        case .email:
            TextField("", text: $text, prompt: Text(""))
                .textContentType(.username)
                .keyboardType(.emailAddress)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
        }
    }
}

struct CoverOrDivider: View {
    let theme: JournalLook
    let paperWidth: CGFloat

    var body: some View {
        HStack(spacing: coverPaper(CoverLayoutKt.COVER_OR_GAP, paperWidth: paperWidth)) {
            orRule(seed: CGFloat(CoverLayoutKt.COVER_OR_LEFT_SEED))
            CoverHandLabel(
                text: JournalCopy.orWord,
                size: coverPaper(CoverLayoutKt.COVER_OR_FONT, paperWidth: paperWidth),
                color: theme.ink
            )
            orRule(seed: CGFloat(CoverLayoutKt.COVER_OR_RIGHT_SEED))
        }
        .accessibilityElement(children: .combine)
    }

    private func orRule(seed: CGFloat) -> some View {
        CoverStrokeRule(seed: seed, paperWidth: paperWidth)
            .stroke(theme.ink, style: coverStrokeStyle(paperWidth: paperWidth))
            .frame(maxWidth: .infinity)
            .frame(height: coverPaper(CoverLayoutKt.COVER_DIVIDER_HEIGHT, paperWidth: paperWidth))
    }
}

struct CoverInkLink: View {
    let title: String
    let theme: JournalLook
    let paperWidth: CGFloat
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 0) {
                CoverHandLabel(text: title, size: fontSize, color: theme.muted)
                CoverStrokeRule(seed: CGFloat(CoverLayoutKt.COVER_UNDERLINE_SEED), paperWidth: paperWidth)
                    .stroke(theme.muted, style: underlineStyle)
                    .frame(
                        width: coverHandInk(text: title, size: fontSize).width,
                        height: length(CoverLayoutKt.COVER_SIGN_IN_UNDERLINE_HEIGHT)
                    )
                    .padding(.top, length(CoverLayoutKt.COVER_LINK_UNDERLINE_GAP))
            }
            .padding(.vertical, length(CoverLayoutKt.COVER_LINK_TOUCH))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
    }

    private var fontSize: CGFloat { length(CoverLayoutKt.COVER_LINK_FONT) }

    private var underlineStyle: StrokeStyle {
        StrokeStyle(lineWidth: length(CoverLayoutKt.COVER_UNDERLINE_STROKE), lineCap: .round, lineJoin: .round)
    }

    private func length(_ drawingPx: Float) -> CGFloat {
        coverPaper(drawingPx, paperWidth: paperWidth)
    }
}

struct CoverHandNote: View {
    let text: String
    let color: Color
    let paperWidth: CGFloat

    var body: some View {
        Text(text)
            .font(JournalFont.coverHand(coverPaper(CoverLayoutKt.COVER_BODY_FONT, paperWidth: paperWidth)))
            .foregroundStyle(color)
            .multilineTextAlignment(.leading)
            .fixedSize(horizontal: false, vertical: true)
    }
}

struct CoverHandLabel: View {
    let text: String
    let size: CGFloat
    let color: Color

    var body: some View {
        let ink = coverHandInk(text: text, size: size)
        CoverHandCanvas(text: text, size: size, color: UIColor(color), centered: false)
            .frame(width: ink.width, height: ink.height)
            .accessibilityLabel(text)
    }
}

struct CoverHandCentered: View {
    let text: String
    let size: CGFloat
    let color: Color

    var body: some View {
        CoverHandCanvas(text: text, size: size, color: UIColor(color), centered: true)
            .accessibilityLabel(text)
    }
}

private struct CoverHandCanvas: UIViewRepresentable {
    let text: String
    let size: CGFloat
    let color: UIColor
    let centered: Bool

    func makeUIView(context: Context) -> CoverHandCanvasView {
        let view = CoverHandCanvasView()
        view.isOpaque = false
        view.backgroundColor = .clear
        view.isUserInteractionEnabled = false
        view.clipsToBounds = false
        return view
    }

    func updateUIView(_ view: CoverHandCanvasView, context: Context) {
        view.text = text
        view.fontSize = size
        view.ink = color
        view.centered = centered
        view.setNeedsDisplay()
    }
}

private final class CoverHandCanvasView: UIView {
    var text = ""
    var fontSize: CGFloat = 1
    var ink = UIColor.black
    var centered = false

    override func draw(_ rect: CGRect) {
        guard let context = UIGraphicsGetCurrentContext() else {
            return
        }
        let bounds = coverHandInk(text: text, size: fontSize)
        let origin = centered
            ? coverHandCenteredOrigin(bounds: bounds, in: rect)
            : coverHandDrawOrigin(bounds: bounds)
        drawCoverHand(
            CoverHandDraw(
                text: text,
                size: fontSize,
                color: ink,
                origin: origin,
                shape: .contextual
            ),
            in: context
        )
    }
}
