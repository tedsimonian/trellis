import SwiftUI

struct SetupFlowView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        JournalScaffold(
            theme: session.theme,
            weather: session.weather,
            cornerLabel: cornerLabel,
            showsLeaf: true
        ) {
            setupBody
        }
    }

    private var cornerLabel: String {
        switch session.route {
        case .setupTime: JournalCopy.time
        case .setupPlantsCatalogue: JournalCopy.catalogue
        case .setupContainer, .setupPlants, .setupPlantsAdd, .setupSpaceOutdoors:
            session.currentSpace.pageLabel
        case .setupSpaceGreenhouse:
            JournalCopy.greenhouse
        default:
            JournalCopy.garden
        }
    }

    @ViewBuilder
    private var setupBody: some View {
        switch session.route {
        case .setupLocation: LocationAskView()
        case .setupLocationTyped: LocationTypedView()
        case .setupSpace: SpaceKindView()
        case .setupSpaceOutdoors: OutdoorPlaceView()
        case .setupSpaceGreenhouse: JournalGreenhouseView()
        case .setupPlants: PlantsView()
        case .setupPlantsAdd: PlantAddView()
        case .setupPlantsCatalogue: PlantCatalogueView()
        case .setupContainer: ContainerView()
        case .setupSpaces: SpacesView()
        case .setupTime: TimeView()
        case .setupReview: ReviewView()
        case .setupLoading: LoadingSetupView()
        default: EmptyView()
        }
    }
}

private struct LocationAskView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            title(JournalCopy.whereIsTheGarden)
            Text(JournalCopy.locationReason)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.muted)
            CircledButton(title: JournalCopy.usePhoneLocation, theme: session.theme) {
                Task { await session.usePhoneLocation() }
            }
            if session.lookingUpPlace {
                PlantLoader(theme: session.theme)
            }
            if let place = session.garden.place {
                Text(place.label)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.ink)
            }
            Spacer()
            SetupFooter(theme: session.theme, onBack: session.goBack, onNext: session.goNext)
        }
    }
}

private struct LocationTypedView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            title(JournalCopy.location)
            TextField(JournalCopy.placePlaceholder, text: $session.placeQuery)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.ink)
                .overlay(alignment: .bottom) {
                    Rectangle().fill(session.theme.ink.opacity(0.4)).frame(height: 1)
                }
                .onChange(of: session.placeQuery) { _, _ in
                    Task { await session.searchPlaces() }
                }
            if session.lookingUpPlace {
                PlantLoader(theme: session.theme)
            } else if !session.placeQuery.isEmpty && session.placeMatches.isEmpty {
                Text(JournalCopy.noMatchingPlace)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.muted)
            } else if !session.placeMatches.isEmpty {
                Text(JournalCopy.matchingPlaces)
                    .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                    .foregroundStyle(session.theme.muted)
                ForEach(session.placeMatches) { place in
                    CircledButton(
                        title: place.label,
                        theme: session.theme,
                        selected: session.garden.place == place
                    ) {
                        session.choose(place: place)
                    }
                }
            }
            Spacer()
            SetupFooter(
                theme: session.theme,
                nextEnabled: session.garden.place != nil,
                onBack: session.goBack,
                onNext: session.goNext
            )
        }
    }
}

private struct SpaceKindView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        choicePage(
            title: JournalCopy.whatIsThisSpace,
            line: JournalCopy.spaceStart,
            options: [
                (JournalCopy.outdoors, session.currentSpace.kind == .outdoors, { session.choose(kind: .outdoors) }),
                (JournalCopy.indoors, session.currentSpace.kind == .indoors, { session.choose(kind: .indoors) }),
                (JournalCopy.greenhouse, session.currentSpace.kind == .greenhouse, { session.choose(kind: .greenhouse) }),
            ],
            nextEnabled: session.currentSpace.kind != nil
        )
    }
}

private struct OutdoorPlaceView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            title(JournalCopy.whereOutdoors)
            Text(JournalCopy.outdoorsHint)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.muted)
            ForEach(OutdoorPlace.allCases) { place in
                CircledButton(
                    title: place.title,
                    theme: session.theme,
                    selected: session.currentSpace.outdoorPlace == place
                ) {
                    session.choose(outdoor: place)
                }
            }
            Spacer()
            SetupFooter(
                theme: session.theme,
                nextEnabled: session.currentSpace.outdoorPlace != nil,
                onBack: session.goBack,
                onNext: session.goNext
            )
        }
    }
}

private struct JournalGreenhouseView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            title(JournalCopy.whereInTheGreenhouse)
            Text(JournalCopy.greenhouseHint)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.muted)
            ForEach(JournalGreenhouse.allCases) { place in
                CircledButton(
                    title: place.title,
                    theme: session.theme,
                    selected: session.currentSpace.greenhousePlace == place
                ) {
                    session.choose(greenhouse: place)
                }
            }
            Spacer()
            SetupFooter(
                theme: session.theme,
                nextEnabled: session.currentSpace.greenhousePlace != nil,
                onBack: session.goBack,
                onNext: session.goNext
            )
        }
    }
}

private struct PlantsView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            title(JournalCopy.whatWillGrow)
            ForEach(session.currentSpace.plants, id: \.self) { plant in
                Button {
                    session.togglePlant(plant)
                } label: {
                    Text("✓  \(plant)")
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                        .foregroundStyle(session.theme.ink)
                }
                .buttonStyle(.plain)
            }
            WrittenLink(title: JournalCopy.addAPlant, theme: session.theme) {
                session.open(.setupPlantsAdd)
            }
            if session.currentSpace.plants.count >= FreeAccount.plantLimit {
                Text(JournalCopy.plantLimit)
                    .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                    .foregroundStyle(session.theme.muted)
            }
            Spacer()
            SetupFooter(
                theme: session.theme,
                nextEnabled: !session.currentSpace.plants.isEmpty,
                onBack: session.goBack,
                onNext: session.goNext
            )
        }
    }
}

private struct PlantAddView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            title(JournalCopy.plantsForThisPlace)
            Text(
                JournalCopy.plantsForPlaceLine(
                    place: session.garden.place?.label ?? JournalCopy.location,
                    space: session.currentSpace.heading
                )
            )
            .font(JournalFont.hand(JournalMeasure.handwrittenBody))
            .foregroundStyle(session.theme.muted)
            ForEach(session.catalogue.recommended(place: session.garden.place, space: session.currentSpace), id: \.self) { plant in
                Button {
                    session.addPlant(plant)
                } label: {
                    Text(session.currentSpace.plants.contains(plant) ? "✓  \(plant)" : "-  \(plant)")
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                        .foregroundStyle(session.theme.ink)
                }
                .buttonStyle(.plain)
            }
            WrittenLink(title: JournalCopy.pickAnotherPlant, theme: session.theme) {
                session.open(.setupPlantsCatalogue)
            }
            Spacer()
            SetupFooter(theme: session.theme, onBack: session.goBack, onNext: session.goNext)
        }
    }
}

private struct PlantCatalogueView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            title(JournalCopy.nameAPlant)
            TextField(JournalCopy.nameAPlant, text: $session.plantQuery)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .overlay(alignment: .bottom) {
                    Rectangle().fill(session.theme.ink.opacity(0.4)).frame(height: 1)
                }
            ForEach(session.catalogue.named(session.plantQuery), id: \.self) { plant in
                Button {
                    session.addPlant(plant)
                    session.open(.setupPlants)
                } label: {
                    Text("-  \(plant)")
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                        .foregroundStyle(session.theme.ink)
                }
                .buttonStyle(.plain)
            }
            Spacer()
            SetupFooter(theme: session.theme, onBack: session.goBack, onNext: session.goNext)
        }
    }
}

private struct ContainerView: View {
    @EnvironmentObject private var session: JournalSession
    @State private var palletOpen = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                title(JournalCopy.whatHoldsThePlants)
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
                        CircledButton(title: shape.title, theme: session.theme, selected: session.currentSpace.container.shape == shape) {
                            session.garden.spaces[session.garden.currentSpaceIndex].container.shape = shape
                            session.persistGarden()
                        }
                    }
                }
                group(JournalCopy.material) {
                    wrap {
                        ForEach(ContainerMaterial.allCases) { material in
                            CircledButton(title: material.title, theme: session.theme, selected: session.currentSpace.container.material == material) {
                                session.garden.spaces[session.garden.currentSpaceIndex].container.material = material
                                session.persistGarden()
                            }
                        }
                    }
                }
                group(JournalCopy.place) {
                    wrap {
                        ForEach(ContainerPlace.allCases) { place in
                            CircledButton(title: place.title, theme: session.theme, selected: session.currentSpace.container.place == place) {
                                session.garden.spaces[session.garden.currentSpaceIndex].container.place = place
                                session.persistGarden()
                            }
                        }
                    }
                }
                if session.currentSpace.container.measurementsShown {
                    measureRow(JournalCopy.width, value: widthBinding)
                    measureRow(JournalCopy.height, value: heightBinding)
                } else {
                    WrittenLink(title: JournalCopy.addMeasurements, theme: session.theme) {
                        session.garden.spaces[session.garden.currentSpaceIndex].container.measurementsShown = true
                        session.garden.spaces[session.garden.currentSpaceIndex].container.widthCm = LengthFormat.defaultWidthCm
                        session.garden.spaces[session.garden.currentSpaceIndex].container.heightCm = LengthFormat.defaultHeightCm
                        session.persistGarden()
                    }
                }
                if session.currentSpace.container.place == .palletBed {
                    Button {
                        palletOpen.toggle()
                    } label: {
                        Text("¹  \(palletOpen ? JournalCopy.palletFootnote : JournalCopy.palletBed)")
                            .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                            .foregroundStyle(session.theme.muted)
                            .underline(pattern: .dot)
                    }
                    .buttonStyle(.plain)
                }
                SetupFooter(
                    theme: session.theme,
                    nextEnabled: session.currentSpace.container.isReady,
                    onBack: session.goBack,
                    onNext: session.goNext
                )
            }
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

private struct SpacesView: View {
    @EnvironmentObject private var session: JournalSession
    @State private var spaceLimitNote = false

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            title(session.garden.spaces.count == 1 ? JournalCopy.oneSpace : JournalCopy.twoSpaces)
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

private struct TimeView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(spacing: 18) {
            title(JournalCopy.howMuchTime)
                .frame(maxWidth: .infinity)
            HStack(spacing: 18) {
                Button("-") {
                    session.garden.time.amount = max(JournalTime.minAmount, session.garden.time.amount - 1)
                    session.persistGarden()
                }
                Text("\(session.garden.time.amount)")
                    .font(JournalFont.hand(36, bold: true))
                Button("+") {
                    session.garden.time.amount = min(JournalTime.maxAmount, session.garden.time.amount + 1)
                    session.persistGarden()
                }
            }
            .font(JournalFont.hand(JournalMeasure.handwrittenTitle))
            .foregroundStyle(session.theme.ink)
            HStack {
                Button("<") { cyclePeriod(-1) }
                Text(session.garden.time.period.title)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .underline()
                Button(">") { cyclePeriod(1) }
            }
            .foregroundStyle(session.theme.ink)
            Spacer()
            SetupFooter(theme: session.theme, onBack: session.goBack, onNext: session.goNext)
        }
    }

    private func cyclePeriod(_ step: Int) {
        let all = TimePeriod.allCases
        guard let index = all.firstIndex(of: session.garden.time.period) else { return }
        let next = (index + step + all.count) % all.count
        session.garden.time.period = all[next]
        session.persistGarden()
    }
}

private struct ReviewView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            title(JournalCopy.isThisCorrect)
            Text(session.garden.place?.label ?? "")
            ForEach(session.garden.spaces) { space in
                Text(space.heading)
                Text(space.plants.joined(separator: ", "))
                Text(space.container.summary(lengthUnit: session.settings.length))
            }
            Text(session.garden.time.summary)
            Spacer()
            SetupFooter(
                theme: session.theme,
                nextTitle: JournalCopy.yes,
                onBack: session.goBack,
                onNext: { Task { await session.saveGarden() } }
            )
        }
        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
        .foregroundStyle(session.theme.ink)
    }
}

private struct LoadingSetupView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(spacing: 18) {
            Spacer()
            GrowingPlant(theme: session.theme, stage: session.loadingStage)
            ProgressRule(theme: session.theme, progress: Double(session.loadingStage + 1) / 7)
            Text(saying)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.ink)
            Spacer()
        }
        .frame(maxWidth: .infinity)
    }

    private var saying: String {
        switch session.loadingStage {
        case 0: JournalCopy.buildingGarden
        case 1: JournalCopy.diggingOut
        case 2: JournalCopy.measuringSpace
        case 3: JournalCopy.organizingArea
        case 4: JournalCopy.fillingPots
        case 5: JournalCopy.settingTasks
        default: JournalCopy.generatingTasks
        }
    }
}

private func title(_ text: String) -> some View {
    Text(text)
        .font(JournalFont.hand(JournalMeasure.handwrittenTitle, bold: true))
}

@MainActor
private func choicePage(
    title: String,
    line: String,
    options: [(String, Bool, () -> Void)],
    nextEnabled: Bool
) -> some View {
    ChoicePage(titleText: title, line: line, options: options, nextEnabled: nextEnabled)
}

private struct ChoicePage: View {
    @EnvironmentObject private var session: JournalSession
    let titleText: String
    let line: String
    let options: [(String, Bool, () -> Void)]
    let nextEnabled: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            title(titleText)
            Text(line)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.muted)
            ForEach(Array(options.enumerated()), id: \.offset) { _, option in
                CircledButton(title: option.0, theme: session.theme, selected: option.1, action: option.2)
            }
            Spacer()
            SetupFooter(theme: session.theme, nextEnabled: nextEnabled, onBack: session.goBack, onNext: session.goNext)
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
