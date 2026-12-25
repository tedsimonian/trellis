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
                            selected: session.currentSpace.container.shape == shape
                        ) {
                            session.garden.spaces[session.garden.currentSpaceIndex].container.shape = shape
                            session.persistGarden()
                        }
                    }
                }
                group(JournalCopy.material) {
                    wrap {
                        ForEach(ContainerMaterial.allCases) { material in
                            CircledButton(
                                title: material.title,
                                theme: session.theme,
                                selected: session.currentSpace.container.material == material
                            ) {
                                session.garden.spaces[session.garden.currentSpaceIndex]
                                    .container.material = material
                                session.persistGarden()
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
                                selected: session.currentSpace.container.place == place
                            ) {
                                session.garden.spaces[session.garden.currentSpaceIndex].container.place = place
                                session.persistGarden()
                            }
                        }
                    }
                }
                measurements
                palletNote
                SetupFooter(
                    theme: session.theme,
                    nextEnabled: session.currentSpace.container.isReady,
                    onBack: session.goBack,
                    onNext: session.goNext
                )
            }
        }
    }

    @ViewBuilder
    private var measurements: some View {
        if session.currentSpace.container.measurementsShown {
            measureRow(JournalCopy.width, value: widthBinding)
            measureRow(JournalCopy.height, value: heightBinding)
        } else {
            WrittenLink(title: JournalCopy.addMeasurements, theme: session.theme) {
                let index = session.garden.currentSpaceIndex
                session.garden.spaces[index].container.measurementsShown = true
                session.garden.spaces[index].container.widthCm = LengthFormat.defaultWidthCm
                session.garden.spaces[index].container.heightCm = LengthFormat.defaultHeightCm
                session.persistGarden()
            }
        }
    }

    @ViewBuilder
    private var palletNote: some View {
        if session.currentSpace.container.place == .palletBed {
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
            get: { session.currentSpace.container.name },
            set: {
                session.garden.spaces[session.garden.currentSpaceIndex].container.name = $0
                session.persistGarden()
            }
        )
    }

    private var widthBinding: Binding<Int> {
        Binding(
            get: { session.currentSpace.container.widthCm ?? LengthFormat.defaultWidthCm },
            set: {
                session.garden.spaces[session.garden.currentSpaceIndex].container.widthCm = $0
                session.persistGarden()
            }
        )
    }

    private var heightBinding: Binding<Int> {
        Binding(
            get: { session.currentSpace.container.heightCm ?? LengthFormat.defaultHeightCm },
            set: {
                session.garden.spaces[session.garden.currentSpaceIndex].container.heightCm = $0
                session.persistGarden()
            }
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
            CircledButton(title: JournalCopy.addASpace, theme: session.theme) {
                if session.garden.spaces.count >= FreeAccount.spaceLimit {
                    spaceLimitNote = true
                }
            }
            if spaceLimitNote {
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
        HStack { content }
    }
}
