import Shared
import SwiftUI

/// Stands in front of the book until it is known which garden belongs in it.
struct AccountCheckView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        JournalScaffold(theme: session.theme, weather: nil, cornerLabel: "", showsLeaf: false) {
            if session.accountCheck == AccountCheck.unreachable {
                OutOfReachPage()
            } else if session.accountCheck == AccountCheck.twoGardens, let conflict = session.gardenConflict {
                TwoGardensPage(conflict: conflict)
            } else {
                PlantLoader(theme: session.theme)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
    }
}

private struct OutOfReachPage: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            journalTitle(JournalCopy.accountOutOfReach)
            Text(JournalCopy.accountOutOfReachHint)
                .foregroundStyle(session.theme.muted)
            CircledButton(title: JournalCopy.tryAgain, theme: session.theme, action: session.checkAccountAgain)
            WrittenLink(title: JournalCopy.signOut, theme: session.theme, action: session.signOut)
            Spacer()
        }
        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
        .foregroundStyle(session.theme.ink)
    }
}

private enum GardenChoice {
    case account
    case phone
}

private struct TwoGardensPage: View {
    @EnvironmentObject private var session: JournalSession
    @State private var asked: GardenChoice?
    let conflict: GardenConflict

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                journalTitle(JournalCopy.twoGardens)
                Text(JournalCopy.twoGardensHint)
                    .foregroundStyle(session.theme.muted)
                Text(JournalCopy.gardenOnAccount(plantLine(conflict.accountPlants)))
                CircledButton(title: JournalCopy.keepAccountGarden, theme: session.theme) { asked = .account }
                Text(JournalCopy.gardenOnPhone(plantLine(conflict.phonePlants)))
                CircledButton(title: JournalCopy.keepPhoneGarden, theme: session.theme) { asked = .phone }
                if let asked {
                    confirm(asked)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
        .foregroundStyle(session.theme.ink)
    }

    private func confirm(_ choice: GardenChoice) -> some View {
        let keepsAccount = choice == .account
        return ConfirmAsk(
            theme: session.theme,
            ask: keepsAccount ? JournalCopy.deletePhoneGardenAsk : JournalCopy.deleteAccountGardenAsk,
            keep: JournalCopy.goBack,
            act: keepsAccount ? JournalCopy.keepAccountGarden : JournalCopy.keepPhoneGarden,
            onKeep: { asked = nil },
            onAct: keepsAccount ? session.keepAccountGarden : session.keepPhoneGarden
        )
    }

    private func plantLine(_ names: [String]) -> String {
        names.isEmpty ? JournalCopy.noPlantsYet : names.joined(separator: ", ")
    }
}
