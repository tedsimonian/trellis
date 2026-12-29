import Shared
import SwiftUI

struct SettingsView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        JournalScaffold(
            theme: session.theme,
            weather: session.weather,
            cornerLabel: JournalCopy.thisBook,
            showsLeaf: true,
            onLeaf: { session.open(.today) },
            content: {
                VStack(alignment: .leading, spacing: 16) {
                    Text(JournalCopy.settings)
                        .font(JournalFont.hand(JournalMeasure.handwrittenTitle))
                    WrittenLink(title: JournalCopy.journalThemes, theme: session.theme) {
                        session.open(.settingsThemes)
                    }
                    WrittenLink(title: JournalCopy.units, theme: session.theme) {
                        session.open(.settingsUnits)
                    }
                    WrittenLink(title: JournalCopy.notifications, theme: session.theme) {
                        session.open(.settingsNotifications)
                    }
                    WrittenLink(title: JournalCopy.usageAndCrashes, theme: session.theme) {
                        session.open(.settingsSharing)
                    }
                    WrittenLink(title: JournalCopy.thisGarden, theme: session.theme) {
                        if !session.garden.askedMoreContainers && session.currentSpace.extraContainers.isEmpty {
                            session.open(.gardenMoreContainers)
                        } else {
                            session.open(.garden)
                        }
                    }
                    WrittenLink(title: JournalCopy.deleteAccount, theme: session.theme) {
                        session.settingsPane = "delete"
                    }
                    WrittenLink(title: JournalCopy.signOut, theme: session.theme, action: session.signOut)
                    WrittenLink(title: JournalCopy.privacyPolicy, theme: session.theme) {
                        openSitePage(SitePagesKt.SITE_PAGE_PRIVACY)
                    }
                    WrittenLink(title: JournalCopy.helpAndFeedback, theme: session.theme) {
                        openSitePage(SitePagesKt.SITE_PAGE_HELP)
                    }
                    WrittenLink(title: JournalCopy.openSourceLicences, theme: session.theme) {
                        openSitePage(SitePagesKt.SITE_PAGE_LICENCES)
                    }
                    Text(JournalCopy.versionLine)
                        .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                        .foregroundStyle(session.theme.muted)
                        .padding(.top, 12)
                    CircledButton(title: JournalCopy.back, theme: session.theme) {
                        session.open(.today)
                    }
                    Spacer()
                }
                .foregroundStyle(session.theme.ink)
            }
        )
    }
}

struct ThemesView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        JournalScaffold(
            theme: session.theme,
            weather: session.weather,
            cornerLabel: JournalCopy.journal,
            showsLeaf: true,
            onLeaf: { session.open(.settings) },
            content: {
                VStack(alignment: .leading, spacing: 14) {
                    Text(JournalCopy.paperForTheBook)
                        .font(JournalFont.hand(JournalMeasure.handwrittenTitle, bold: true))
                    ForEach(JournalLook.allCases) { theme in
                        HStack {
                            Circle()
                                .fill(theme.swatch)
                                .frame(width: 14, height: 14)
                                .overlay(Circle().stroke(session.theme.ink.opacity(0.3)))
                            if session.settings.theme == theme {
                                CircledButton(title: theme.title, theme: session.theme, selected: true) {
                                    session.updateSettings { $0.theme = theme }
                                }
                            } else {
                                Button(theme.title) {
                                    session.updateSettings { $0.theme = theme }
                                }
                                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                                .foregroundStyle(session.theme.ink)
                            }
                        }
                    }
                    Spacer()
                    SetupFooter(
                        theme: session.theme,
                        nextTitle: JournalCopy.settings,
                        onBack: session.goBack,
                        onNext: { session.open(.settings) }
                    )
                }
                .foregroundStyle(session.theme.ink)
            }
        )
    }
}

struct UnitsView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        JournalScaffold(
            theme: session.theme,
            weather: session.weather,
            cornerLabel: JournalCopy.units,
            showsLeaf: true,
            onLeaf: { session.open(.settings) },
            content: {
                VStack(alignment: .leading, spacing: 14) {
                    Text(JournalCopy.howToWriteAmounts)
                        .font(JournalFont.hand(JournalMeasure.handwrittenTitle, bold: true))
                    Text(JournalCopy.temperature)
                        .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                        .foregroundStyle(session.theme.muted)
                    HStack {
                        CircledButton(
                            title: JournalCopy.celsius,
                            theme: session.theme,
                            selected: session.settings.temperature == .celsius
                        ) {
                            session.updateSettings { $0.temperature = .celsius }
                        }
                        CircledButton(
                            title: JournalCopy.fahrenheit,
                            theme: session.theme,
                            selected: session.settings.temperature == .fahrenheit
                        ) {
                            session.updateSettings { $0.temperature = .fahrenheit }
                        }
                    }
                    Text(JournalCopy.length)
                        .font(JournalFont.hand(JournalMeasure.handwrittenSmall))
                        .foregroundStyle(session.theme.muted)
                    HStack {
                        CircledButton(
                            title: JournalCopy.centimetres,
                            theme: session.theme,
                            selected: session.settings.length == .centimetres
                        ) {
                            session.updateSettings { $0.length = .centimetres }
                        }
                        CircledButton(
                            title: JournalCopy.inches,
                            theme: session.theme,
                            selected: session.settings.length == .inches
                        ) {
                            session.updateSettings { $0.length = .inches }
                        }
                    }
                    Spacer()
                    SetupFooter(
                        theme: session.theme,
                        nextTitle: JournalCopy.settings,
                        onBack: session.goBack,
                        onNext: { session.open(.settings) }
                    )
                }
                .foregroundStyle(session.theme.ink)
            }
        )
    }
}

struct NotificationsView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        JournalScaffold(
            theme: session.theme,
            weather: session.weather,
            cornerLabel: JournalCopy.notifications,
            showsLeaf: true,
            onLeaf: { session.open(.settings) },
            content: {
                VStack(alignment: .leading, spacing: 14) {
                    Text(JournalCopy.aTapWhenNeeded)
                        .font(JournalFont.hand(JournalMeasure.handwrittenTitle, bold: true))
                    Text(JournalCopy.notificationHint)
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                        .foregroundStyle(session.theme.muted)
                    HStack {
                        CircledButton(
                            title: JournalCopy.on,
                            theme: session.theme,
                            selected: session.settings.notificationsOn
                        ) {
                            session.updateSettings { $0.notificationsOn = true }
                            TaskNotice.apply(on: true, headline: session.pendingTasks.first?.title)
                        }
                        CircledButton(
                            title: JournalCopy.off,
                            theme: session.theme,
                            selected: !session.settings.notificationsOn
                        ) {
                            session.updateSettings { $0.notificationsOn = false }
                            TaskNotice.cancel()
                        }
                    }
                    Spacer()
                    SetupFooter(
                        theme: session.theme,
                        nextTitle: JournalCopy.settings,
                        onBack: session.goBack,
                        onNext: { session.open(.settings) }
                    )
                }
                .foregroundStyle(session.theme.ink)
            }
        )
        .onAppear {
            if session.settings.notificationsOn {
                TaskNotice.apply(on: true, headline: session.pendingTasks.first?.title)
            }
        }
    }
}

struct SharingView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        JournalScaffold(
            theme: session.theme,
            weather: session.weather,
            cornerLabel: JournalCopy.usageAndCrashes,
            showsLeaf: true,
            onLeaf: { session.open(.settings) },
            content: {
                VStack(alignment: .leading, spacing: 14) {
                    Text(JournalCopy.whatThisPhoneShares)
                        .font(JournalFont.hand(JournalMeasure.handwrittenTitle, bold: true))
                    Text(JournalCopy.sharingHint)
                        .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                        .foregroundStyle(session.theme.muted)
                    HStack {
                        CircledButton(
                            title: JournalCopy.on,
                            theme: session.theme,
                            selected: session.sharesUsage
                        ) {
                            session.shareUsage(true)
                        }
                        CircledButton(
                            title: JournalCopy.off,
                            theme: session.theme,
                            selected: !session.sharesUsage
                        ) {
                            session.shareUsage(false)
                        }
                    }
                    Spacer()
                    SetupFooter(
                        theme: session.theme,
                        nextTitle: JournalCopy.settings,
                        onBack: session.goBack,
                        onNext: { session.open(.settings) }
                    )
                }
                .foregroundStyle(session.theme.ink)
            }
        )
    }
}
