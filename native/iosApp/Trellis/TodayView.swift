import SwiftUI
import Shared

struct TodayView: View {
    private let plan = TodayPlanKt.sampleTodayPlan()
    @State private var shown = false
    @State private var connectionLines = ["Checking the garden services."]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Image("TrellisMark")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 56, height: 56)
                    .accessibilityLabel("Trellis")
                Text(plan.greeting)
                    .font(.largeTitle.weight(.semibold))
                Text(plan.placeLine)
                    .font(.body)
                    .foregroundStyle(Color(red: 0.32, green: 0.30, blue: 0.27))
                ForEach(connectionLines, id: \.self) { line in
                    Text(line)
                        .font(.subheadline)
                        .foregroundStyle(Color(red: 0.32, green: 0.30, blue: 0.27))
                }
                ForEach(Array(plan.tasks.enumerated()), id: \.element.id) { index, task in
                    TaskCard(task: task)
                        .opacity(shown ? 1 : 0)
                        .offset(y: shown ? 0 : 18)
                        .animation(
                            .spring(response: 0.46, dampingFraction: 0.86).delay(Double(index) * 0.06),
                            value: shown
                        )
                }
            }
            .padding(.horizontal, 24)
            .padding(.vertical, 28)
        }
        .background(Color(red: 0.97, green: 0.94, blue: 0.90).ignoresSafeArea())
        .onAppear {
            shown = true
            connectServices()
        }
    }

    private func connectServices() {
        let env: PartialPublicEnv
        do {
            env = try PublicEnvKt.readPartialPublicEnv(
                source: publicEnvValues(plistURL: publicEnvPlistURL()),
                origin: "the iOS build"
            )
        } catch {
            env = PublicEnvKt.emptyPartialPublicEnv()
        }
        let services = LiveServices(env: env, http: HttpCallKt.sharedHttpCall())
        let version =
            Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String
            ?? "0.1.0"
        DispatchQueue.global(qos: .userInitiated).async {
            _ = services.recordProductEvent(
                event: "app_opened",
                distinctId: "ios-unsigned",
                appVersion: version,
                extra: ["surface": "ios"]
            )
            let report = services.connect()
            DispatchQueue.main.async {
                connectionLines = report.lines()
            }
        }
    }
}

private func publicEnvPlistURL() -> URL? {
    Bundle.main.url(forResource: "GeneratedPublicEnv", withExtension: "plist")
}

private struct TaskCard: View {
    let task: TodayTask

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(task.title)
                .font(.title3.weight(.semibold))
                .foregroundStyle(ink)
            Text(task.detail)
                .font(.body)
        }
        .padding(20)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(surface)
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
    }

    private var surface: Color {
        switch task.tone {
        case .cold: Color(red: 0.89, green: 0.93, blue: 0.99)
        case .due: Color(red: 0.98, green: 0.91, blue: 0.85)
        default: Color(red: 0.89, green: 0.93, blue: 0.87)
        }
    }

    private var ink: Color {
        switch task.tone {
        case .cold: Color(red: 0.00, green: 0.31, blue: 0.51)
        case .due: Color(red: 0.43, green: 0.24, blue: 0.00)
        default: Color(red: 0.17, green: 0.33, blue: 0.10)
        }
    }
}
