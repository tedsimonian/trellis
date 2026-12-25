import SwiftUI

struct LocationAskView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            journalTitle(JournalCopy.whereIsTheGarden)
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

struct LocationTypedView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            journalTitle(JournalCopy.location)
            TextField(JournalCopy.placePlaceholder, text: $session.placeQuery)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.ink)
                .overlay(alignment: .bottom) {
                    Rectangle().fill(session.theme.ink.opacity(0.4)).frame(height: 1)
                }
                .onChange(of: session.placeQuery) { _, _ in
                    Task { await session.searchPlaces() }
                }
            placeResults
            Spacer()
            SetupFooter(
                theme: session.theme,
                nextEnabled: session.garden.place != nil,
                onBack: session.goBack,
                onNext: session.goNext
            )
        }
    }

    @ViewBuilder
    private var placeResults: some View {
        if session.lookingUpPlace {
            PlantLoader(theme: session.theme)
        } else if !session.placeQuery.isEmpty && session.placeMatches.isEmpty {
            Text(JournalCopy.noMatchingPlace)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.muted)
        } else if !session.placeMatches.isEmpty {
            matchingPlaces
        }
    }

    private var matchingPlaces: some View {
        VStack(alignment: .leading, spacing: 12) {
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
    }
}

struct SpaceKindView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        choicePage(
            title: JournalCopy.whatIsThisSpace,
            line: JournalCopy.spaceStart,
            options: [
                JournalChoice(
                    title: JournalCopy.outdoors,
                    selected: session.currentSpace.kind == .outdoors,
                    action: { session.choose(kind: .outdoors) }
                ),
                JournalChoice(
                    title: JournalCopy.indoors,
                    selected: session.currentSpace.kind == .indoors,
                    action: { session.choose(kind: .indoors) }
                ),
                JournalChoice(
                    title: JournalCopy.greenhouse,
                    selected: session.currentSpace.kind == .greenhouse,
                    action: { session.choose(kind: .greenhouse) }
                )
            ],
            nextEnabled: session.currentSpace.kind != nil
        )
    }
}

struct OutdoorPlaceView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            journalTitle(JournalCopy.whereOutdoors)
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

struct JournalGreenhouseView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            journalTitle(JournalCopy.whereInTheGreenhouse)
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
