import SwiftUI
import UIKit

struct JournalScaffold<Content: View>: View {
    let theme: JournalLook
    let weather: WeatherReading?
    let cornerLabel: String
    let showsLeaf: Bool
    var showsFoot: Bool = true
    var padsContent: Bool = true
    var drawsOwnPaper: Bool = false
    var onLeaf: (() -> Void)?
    @ViewBuilder var content: Content

    var body: some View {
        ZStack {
            weatherField.ignoresSafeArea()
            VStack(spacing: 0) {
                page
                    .padding(.horizontal, drawsOwnPaper ? 0 : JournalMeasure.pageInset)
                    .padding(.vertical, JournalMeasure.pageInset)
            }
        }
    }

    private var page: some View {
        VStack(alignment: .leading, spacing: 0) {
            if showsLeaf || !cornerLabel.isEmpty {
                header
            }
            content
            if !drawsOwnPaper {
                Spacer(minLength: 0)
            }
            if showsFoot {
                Text(JournalCopy.aiMistakes)
                    .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                    .foregroundStyle(theme.muted)
                    .frame(maxWidth: .infinity)
                    .padding(.bottom, JournalMeasure.pagePadding)
            }
        }
        .padding(.horizontal, padsContent ? JournalMeasure.pagePadding : 0)
        .padding(.top, padsContent ? JournalMeasure.pagePadding : 0)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(drawsOwnPaper ? Color.clear : theme.paper)
        .overlay(alignment: .top) {
            if theme.ruled {
                ruledLines
            }
        }
    }

    private var header: some View {
        HStack {
            if showsLeaf {
                Button(action: { onLeaf?() }, label: {
                    LeafMark(color: theme.leaf)
                })
                .buttonStyle(.plain)
                .frame(minWidth: JournalMeasure.minTap, minHeight: JournalMeasure.minTap, alignment: .leading)
            }
            Spacer()
            Text(cornerLabel)
                .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                .foregroundStyle(theme.muted)
        }
        .padding(.bottom, 8)
    }

    private var ruledLines: some View {
        GeometryReader { proxy in
            Path { path in
                var lineY = JournalMeasure.ruleGap
                while lineY < proxy.size.height {
                    path.move(to: CGPoint(x: 0, y: lineY))
                    path.addLine(to: CGPoint(x: proxy.size.width, y: lineY))
                    lineY += JournalMeasure.ruleGap
                }
            }
            .stroke(theme.rule, lineWidth: 1)
        }
        .allowsHitTesting(false)
    }

    private var weatherField: some View {
        ZStack {
            theme.field
            WeatherFieldMarks(kind: weather?.kind, ink: theme.ink.opacity(0.18))
        }
    }
}

struct CircledButton: View {
    let title: String
    let theme: JournalLook
    var selected: Bool = false
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(theme.ink)
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
                .padding(.horizontal, 16)
                .padding(.vertical, 8)
                .background(selected ? theme.ink.opacity(0.08) : Color.clear)
                .overlay(
                    Capsule()
                        .stroke(theme.ink, lineWidth: JournalMeasure.circleStroke)
                )
        }
        .buttonStyle(.plain)
        .frame(minHeight: JournalMeasure.minTap)
    }
}

struct WrittenLink: View {
    let title: String
    let theme: JournalLook
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(theme.ink)
                .underline()
        }
        .buttonStyle(.plain)
        .frame(maxWidth: .infinity, minHeight: JournalMeasure.minTap, alignment: .leading)
        .contentShape(Rectangle())
    }
}

struct SetupFooter: View {
    let theme: JournalLook
    var nextTitle: String = JournalCopy.next
    var nextEnabled: Bool = true
    let onBack: () -> Void
    let onNext: () -> Void

    var body: some View {
        HStack {
            CircledButton(title: JournalCopy.back, theme: theme, action: onBack)
            Spacer()
            CircledButton(title: nextTitle, theme: theme, action: onNext)
                .opacity(nextEnabled ? 1 : 0.35)
                .disabled(!nextEnabled)
        }
        .padding(.top, 16)
    }
}

struct LeafMark: View {
    let color: Color

    var body: some View {
        LeafShape()
            .stroke(color, lineWidth: 1.4)
            .frame(width: 16, height: 22)
            .rotationEffect(.degrees(-18))
    }
}

struct LeafShape: Shape {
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

struct WeatherSketch: View {
    let kind: WeatherKind
    let ink: Color

    var body: some View {
        Group {
            switch kind {
            case .sunny, .clear:
                sun
            case .rainy, .snowy:
                rain
            case .foggy, .overcast:
                cloud
            }
        }
        .frame(width: JournalMeasure.weatherSketch, height: JournalMeasure.weatherSketch)
        .foregroundStyle(ink)
    }

    private var sun: some View {
        Circle()
            .stroke(ink, lineWidth: 1.4)
            .padding(5)
            .overlay {
                ForEach(0..<8, id: \.self) { index in
                    Capsule()
                        .fill(ink)
                        .frame(width: 1.4, height: 4)
                        .offset(y: -11)
                        .rotationEffect(.degrees(Double(index) * 45))
                }
            }
    }

    private var cloud: some View {
        Capsule()
            .stroke(ink, lineWidth: 1.4)
            .frame(width: 20, height: 10)
    }

    private var rain: some View {
        VStack(spacing: 2) {
            cloud
            HStack(spacing: 3) {
                Capsule().fill(ink).frame(width: 1.4, height: 6)
                Capsule().fill(ink).frame(width: 1.4, height: 6)
                Capsule().fill(ink).frame(width: 1.4, height: 6)
            }
        }
    }
}

struct WeatherFieldMarks: View {
    let kind: WeatherKind?
    let ink: Color

    var body: some View {
        GeometryReader { proxy in
            if kind == .rainy {
                Path { path in
                    var rainX: CGFloat = 0
                    while rainX < proxy.size.width + proxy.size.height {
                        path.move(to: CGPoint(x: rainX, y: 0))
                        path.addLine(to: CGPoint(x: rainX - proxy.size.height, y: proxy.size.height))
                        rainX += 14
                    }
                }
                .stroke(ink, lineWidth: 1)
            }
        }
        .allowsHitTesting(false)
    }
}

struct StickyNote<Content: View>: View {
    let theme: JournalLook
    @ViewBuilder var content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            content
        }
        .padding(18)
        .frame(maxWidth: JournalMeasure.stickyWidth, alignment: .leading)
        .background(theme.sticky)
        .shadow(color: Color.black.opacity(0.18), radius: 6, y: 3)
        .rotationEffect(.degrees(-1.4))
    }
}

struct PlantLoader: View {
    let theme: JournalLook
    var grown: Bool = false

    var body: some View {
        VStack(spacing: 6) {
            if grown {
                GrowingPlant(theme: theme, stage: 4)
            } else {
                LeafMark(color: theme.leaf)
                    .frame(width: JournalMeasure.plantLoader, height: JournalMeasure.plantLoader)
            }
        }
    }
}

struct GrowingPlant: View {
    let theme: JournalLook
    let stage: Int

    var body: some View {
        VStack(spacing: 0) {
            Capsule()
                .fill(theme.leaf)
                .frame(width: 3, height: CGFloat(18 + stage * 8))
            HStack(spacing: 10) {
                if stage >= 1 { leaf.rotationEffect(.degrees(-40)) }
                if stage >= 3 { leaf.rotationEffect(.degrees(40)) }
            }
            if stage >= 5 {
                Circle()
                    .fill(Color(red: 0.72, green: 0.28, blue: 0.32))
                    .frame(width: 8, height: 8)
                    .offset(y: -CGFloat(22 + stage * 6))
            }
        }
        .frame(height: 72)
    }

    private var leaf: some View {
        LeafShape()
            .fill(theme.leaf)
            .frame(width: 14, height: 20)
    }
}

struct ProgressRule: View {
    let theme: JournalLook
    let progress: Double

    var body: some View {
        GeometryReader { proxy in
            ZStack(alignment: .leading) {
                Capsule().fill(theme.rule)
                Capsule()
                    .fill(theme.leaf)
                    .frame(width: proxy.size.width * progress)
            }
        }
        .frame(height: JournalMeasure.progressHeight)
        .padding(.horizontal, 24)
    }
}

struct TapedPhotoView: View {
    let photo: TapedPhoto
    let onOpen: () -> Void

    var body: some View {
        Button(action: onOpen) {
            ZStack(alignment: .top) {
                photoImage
                    .frame(width: JournalMeasure.photoSide, height: JournalMeasure.photoSide)
                    .clipped()
                    .padding(6)
                    .background(Color.white)
                    .shadow(color: Color.black.opacity(0.16), radius: 2, y: 1)
                Rectangle()
                    .fill(Color(red: 0.86, green: 0.78, blue: 0.52).opacity(0.85))
                    .frame(width: 28, height: 10)
                    .offset(y: -4)
            }
            .rotationEffect(.degrees(photo.tiltDegrees))
        }
        .buttonStyle(.plain)
    }

    @ViewBuilder
    private var photoImage: some View {
        if let image = UIImage(data: photo.jpeg) {
            Image(uiImage: image)
                .resizable()
                .scaledToFill()
        } else {
            Color.gray.opacity(0.2)
        }
    }
}

struct FootnoteBlock: View {
    let notes: [Footnote]
    let theme: JournalLook
    let onOpen: (Int) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            ForEach(notes) { note in
                Button {
                    onOpen(note.number)
                } label: {
                    HStack(alignment: .firstTextBaseline, spacing: 4) {
                        Text("\(note.number)")
                            .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                            .baselineOffset(6)
                        Text(note.meaning)
                            .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                    }
                    .foregroundStyle(theme.muted)
                    .multilineTextAlignment(.leading)
                }
                .buttonStyle(.plain)
            }
        }
    }
}
