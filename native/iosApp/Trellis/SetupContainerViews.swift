import SwiftUI

struct ContainerView: View {
    @EnvironmentObject private var session: JournalSession
    @State private var palletOpen = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                journalTitle(JournalCopy.whatHoldsThePlants)
                Text(JournalCopy.oneContainer)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.muted)
                TextField(JournalCopy.containerName, text: nameBinding)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .overlay(alignment: .bottom) {
                        Rectangle().fill(session.theme.ink.opacity(0.4)).frame(height: 1)
                    }
                group(JournalCopy.shape) {
                    ForEach(ContainerShape.allCases) { shape in
                        CircledButton(
                            title: shape.title,
                            theme: session.theme,
                            selected: session.editingPot.shape == shape
                        ) {
                            session.setPot { $0.shape = shape }
                        }
                    }
                }
                group(JournalCopy.material) {
                    wrap {
                        ForEach(ContainerMaterial.allCases) { material in
                            CircledButton(
                                title: material.title,
                                theme: session.theme,
                                selected: session.editingPot.material == material
                            ) {
                                session.setPot { $0.material = material }
                            }
                        }
                    }
                }
                group(JournalCopy.place) {
                    wrap {
                        ForEach(ContainerPlace.allCases) { place in
                            CircledButton(
                                title: place.title,
                                theme: session.theme,
                                selected: session.editingPot.place == place
                            ) {
                                session.setPot { $0.place = place }
                            }
                        }
                    }
                }
                measurements
                palletNote
                SetupFooter(
                    theme: session.theme,
                    nextEnabled: session.editingPot.isReady,
                    onBack: session.goBack,
                    onNext: session.goNext
                )
            }
        }
    }

    @ViewBuilder
    private var measurements: some View {
        if session.editingPot.measurementsShown {
            measureRow(JournalCopy.width, value: widthBinding)
            measureRow(JournalCopy.height, value: heightBinding)
        } else {
            WrittenLink(title: JournalCopy.addMeasurements, theme: session.theme) {
                session.setPot { pot in
                    pot.measurementsShown = true
                    pot.widthCm = LengthFormat.defaultWidthCm
                    pot.heightCm = LengthFormat.defaultHeightCm
                }
            }
        }
    }

    @ViewBuilder
    private var palletNote: some View {
        if session.editingPot.place == .palletBed {
            Button(action: { palletOpen.toggle() }, label: {
                Text("¹  \(palletOpen ? JournalCopy.palletFootnote : JournalCopy.palletBed)")
                    .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                    .foregroundStyle(session.theme.muted)
                    .underline(pattern: .dot)
            })
            .buttonStyle(.plain)
        }
    }

    private var nameBinding: Binding<String> {
        Binding(
            get: { session.editingPot.name },
            set: { name in session.setPot { pot in pot.name = name } }
        )
    }

    private var widthBinding: Binding<Int> {
        Binding(
            get: { session.editingPot.widthCm ?? LengthFormat.defaultWidthCm },
            set: { value in session.setPot { pot in pot.widthCm = value } }
        )
    }

    private var heightBinding: Binding<Int> {
        Binding(
            get: { session.editingPot.heightCm ?? LengthFormat.defaultHeightCm },
            set: { value in session.setPot { pot in pot.heightCm = value } }
        )
    }

    private func measureRow(_ label: String, value: Binding<Int>) -> some View {
        HStack {
            Text(label)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
            Button("-") { value.wrappedValue = max(LengthFormat.minCm, value.wrappedValue - LengthFormat.stepCm) }
            TextField("", value: value, format: .number)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .keyboardType(.numberPad)
                .frame(width: 48)
                .multilineTextAlignment(.center)
                .underline()
            Button("+") { value.wrappedValue = min(LengthFormat.maxCm, value.wrappedValue + LengthFormat.stepCm) }
            Button(LengthFormat.unitLabel(session.settings.length)) {
                session.updateSettings { settings in
                    settings.length = settings.length == .centimetres ? .inches : .centimetres
                }
            }
            .underline()
        }
        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
        .foregroundStyle(session.theme.ink)
    }
}

struct SpacesView: View {
    @EnvironmentObject private var session: JournalSession
    @State private var spaceLimitNote = false

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            journalTitle(session.garden.spaces.count == 1 ? JournalCopy.oneSpace : JournalCopy.twoSpaces)
            ForEach(session.garden.spaces) { space in
                VStack(alignment: .leading, spacing: 4) {
                    Text(space.heading)
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody, bold: true))
                    Text(space.container.summary(lengthUnit: session.settings.length))
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    Text(space.plants.joined(separator: ", "))
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                        .foregroundStyle(session.theme.muted)
                }
            }
            if session.garden.spaces.count < FreeAccount.spaceLimit {
                CircledButton(title: JournalCopy.addASpace, theme: session.theme) {
                    spaceLimitNote = true
                }
            } else {
                Text(JournalCopy.oneSpaceOnly)
                    .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                    .foregroundStyle(session.theme.muted)
            }
            Spacer()
            SetupFooter(theme: session.theme, onBack: session.goBack, onNext: session.goNext)
        }
    }
}

private func group<Content: View>(_ label: String, @ViewBuilder content: () -> Content) -> some View {
    VStack(alignment: .leading, spacing: 8) {
        Text(label)
            .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
        content()
    }
    .padding(.top, 8)
}

private func wrap<Content: View>(@ViewBuilder content: () -> Content) -> some View {
    FlowWrap(content: content)
}

private struct FlowWrap<Content: View>: View {
    @ViewBuilder var content: Content

    var body: some View {
        MaterialFlow(spacing: 8) { content }
    }
}

private struct MaterialFlow: Layout {
    var spacing: CGFloat

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let limit = proposal.width ?? .infinity
        var left: CGFloat = 0
        var top: CGFloat = 0
        var rowHeight: CGFloat = 0
        var width: CGFloat = 0
        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if left > 0, left + size.width > limit {
                top += rowHeight + spacing
                left = 0
                rowHeight = 0
            }
            width = max(width, left + size.width)
            rowHeight = max(rowHeight, size.height)
            left += size.width + spacing
        }
        return CGSize(width: width, height: top + rowHeight)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var left = bounds.minX
        var top = bounds.minY
        var rowHeight: CGFloat = 0
        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if left > bounds.minX, left + size.width > bounds.maxX {
                top += rowHeight + spacing
                left = bounds.minX
                rowHeight = 0
            }
            subview.place(at: CGPoint(x: left, y: top), proposal: ProposedViewSize(size))
            rowHeight = max(rowHeight, size.height)
            left += size.width + spacing
        }
    }
}
