import SwiftUI

private let agreePhrase = "I agree"
private let accountHoldSeconds = 2.0
private let holdStrokeWidth: CGFloat = 2.6

struct GardenBookView: View {
    @EnvironmentObject private var session: JournalSession
    @State private var pendingPlant: String?
    @State private var pendingGarden = false

    var body: some View {
        JournalScaffold(
            theme: session.theme,
            weather: session.weather,
            cornerLabel: JournalCopy.garden,
            showsLeaf: true,
            onLeaf: { session.settingsPane = "main" },
            content: {
                VStack(alignment: .leading, spacing: 14) {
                    Text(JournalCopy.thisGarden)
                        .font(JournalFont.hand(JournalMeasure.handwrittenTitle))
                    ForEach(session.currentSpace.plants, id: \.self) { plant in
                        WrittenLink(title: plant, theme: session.theme) {
                            pendingPlant = plant
                        }
                    }
                    WrittenLink(title: JournalCopy.deleteGarden, theme: session.theme) {
                        pendingGarden = true
                    }
                    gardenConfirms
                    CircledButton(title: JournalCopy.back, theme: session.theme) {
                        session.settingsPane = "main"
                    }
                    Spacer()
                }
                .foregroundStyle(session.theme.ink)
            }
        )
    }

    @ViewBuilder
    private var gardenConfirms: some View {
        if let name = pendingPlant {
            ConfirmAsk(
                theme: session.theme,
                ask: JournalCopy.removePlantAsk(name),
                keep: JournalCopy.keepPlant,
                act: JournalCopy.removePlant,
                onKeep: { pendingPlant = nil },
                onAct: {
                    session.removePlant(name)
                    pendingPlant = nil
                }
            )
        }
        if pendingGarden {
            ConfirmAsk(
                theme: session.theme,
                ask: JournalCopy.deleteGardenAsk,
                keep: JournalCopy.keepGarden,
                act: JournalCopy.deleteGarden,
                onKeep: { pendingGarden = false },
                onAct: session.deleteGarden
            )
        }
    }
}

struct DeleteAccountView: View {
    @EnvironmentObject private var session: JournalSession
    @State private var typed = ""

    var body: some View {
        JournalScaffold(
            theme: session.theme,
            weather: session.weather,
            cornerLabel: JournalCopy.thisBook,
            showsLeaf: true,
            onLeaf: { session.settingsPane = "main" },
            content: {
                VStack(alignment: .leading, spacing: 14) {
                    Text(JournalCopy.areYouSure)
                        .font(JournalFont.hand(JournalMeasure.handwrittenTitle))
                    Text(JournalCopy.deleteAccount)
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                        .foregroundStyle(session.theme.muted)
                    Text(JournalCopy.typeIAgree)
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    TextField("", text: $typed)
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                        .foregroundStyle(session.theme.ink)
                        .overlay(alignment: .bottom) {
                            Rectangle().fill(session.theme.ink).frame(height: 1)
                        }
                    HoldCircledButton(
                        title: JournalCopy.holdToDelete,
                        theme: session.theme,
                        enabled: typed.trimmingCharacters(in: .whitespacesAndNewlines) == agreePhrase,
                        onHeld: session.deleteAccount
                    )
                    CircledButton(title: JournalCopy.keepAccount, theme: session.theme) {
                        session.settingsPane = "main"
                    }
                    Spacer()
                }
                .foregroundStyle(session.theme.ink)
            }
        )
    }
}

struct ConfirmAsk: View {
    let theme: JournalLook
    let ask: String
    let keep: String
    let act: String
    let onKeep: () -> Void
    let onAct: () -> Void

    var body: some View {
        StickyNote(theme: theme) {
            Text(JournalCopy.areYouSure)
                .font(JournalFont.hand(JournalMeasure.handwrittenTitle))
            Text(ask)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
            CircledButton(title: act, theme: theme, action: onAct)
            CircledButton(title: keep, theme: theme, action: onKeep)
        }
    }
}

struct HoldCircledButton: View {
    let title: String
    let theme: JournalLook
    var enabled: Bool = true
    let onHeld: () -> Void
    @State private var holding = false

    var body: some View {
        Text(title)
            .font(JournalFont.hand(JournalMeasure.handwrittenBody))
            .foregroundStyle(enabled ? theme.ink : theme.muted)
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
            .overlay(
                Capsule().stroke(
                    enabled ? theme.ink : theme.muted,
                    lineWidth: holding ? holdStrokeWidth : JournalMeasure.circleStroke
                )
            )
            .frame(minHeight: JournalMeasure.minTap)
            .onLongPressGesture(
                minimumDuration: accountHoldSeconds,
                pressing: { pressing in
                    holding = enabled && pressing
                },
                perform: {
                    if enabled {
                        onHeld()
                    }
                }
            )
    }
}
