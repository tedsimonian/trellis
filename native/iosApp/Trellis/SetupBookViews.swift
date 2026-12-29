import AVFoundation
import Shared
import Speech
import SwiftUI

struct GardenStartView: View {
    @EnvironmentObject private var session: JournalSession

    var body: some View {
        choicePage(
            title: JournalCopy.alreadyGrowingAsk,
            line: JournalCopy.alreadyGrowingHint,
            options: [
                JournalChoice(
                    title: JournalCopy.newGarden,
                    selected: session.garden.alreadyGrowing == false,
                    action: { choose(false) }
                ),
                JournalChoice(
                    title: JournalCopy.alreadyGrowing,
                    selected: session.garden.alreadyGrowing == true,
                    action: { choose(true) }
                )
            ],
            nextEnabled: session.garden.alreadyGrowing != nil
        )
    }

    private func choose(_ growing: Bool) {
        session.garden.alreadyGrowing = growing
        session.persistGarden()
    }
}

struct DescribeGardenView: View {
    @EnvironmentObject private var session: JournalSession
    @State private var speaking = false

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            journalTitle(JournalCopy.describeThisGarden)
            Text(JournalCopy.describeGardenHint)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.muted)
            TextField(JournalCopy.describeThisGarden, text: descriptionBinding, axis: .vertical)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.ink)
            CircledButton(title: JournalCopy.speakTheGarden, theme: session.theme) {
                speaking = true
                GardenSpeech.listen { spoken in
                    speaking = false
                    guard let spoken, !spoken.isEmpty else { return }
                    if session.garden.existingDescription.isEmpty {
                        session.garden.existingDescription = spoken
                    } else {
                        session.garden.existingDescription += " \(spoken)"
                    }
                    session.persistGarden()
                }
            }
            if speaking {
                PlantLoader(theme: session.theme)
            }
            Spacer()
            SetupFooter(
                theme: session.theme,
                nextEnabled: !session.garden.existingDescription.trimmingCharacters(in: .whitespacesAndNewlines)
                    .isEmpty,
                onBack: session.goBack,
                onNext: session.goNext
            )
        }
    }

    private var descriptionBinding: Binding<String> {
        Binding(
            get: { session.garden.existingDescription },
            set: {
                session.garden.existingDescription = $0
                session.persistGarden()
            }
        )
    }
}

struct PlantsStartView: View {
    @EnvironmentObject private var session: JournalSession
    var forPendingPlant: Bool = false

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            journalTitle(JournalCopy.seedsOrYoungPlants)
            Text(JournalCopy.seedsOrYoungHint)
                .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                .foregroundStyle(session.theme.muted)
            CircledButton(
                title: JournalCopy.seeds,
                theme: session.theme,
                selected: chosenStart == JournalStart.seeds
            ) {
                choose(JournalStart.seeds)
            }
            CircledButton(
                title: JournalCopy.youngPlants,
                theme: session.theme,
                selected: chosenStart == JournalStart.youngPlants
            ) {
                choose(JournalStart.youngPlants)
            }
            WrittenLink(title: JournalCopy.otherStart, theme: session.theme) {
                choose(JournalStart.other)
            }
            if chosenStart == JournalStart.other {
                TextField(JournalCopy.otherStartHint, text: noteBinding)
                    .font(JournalFont.hand(JournalMeasure.handwrittenBody))
                    .foregroundStyle(session.theme.ink)
            }
            Spacer()
            SetupFooter(
                theme: session.theme,
                nextEnabled: startReady,
                onBack: session.goBack,
                onNext: session.goNext
            )
        }
    }

    private var chosenStart: String? {
        forPendingPlant ? session.pendingStartMethod : session.garden.startMethod
    }

    private var startReady: Bool {
        SetupDraftKt.startAnswerReady(startMethod: chosenStart, note: noteText)
    }

    private var noteText: String {
        forPendingPlant ? session.pendingStartedAsNote : (session.garden.startedAsNote ?? "")
    }

    private var noteBinding: Binding<String> {
        Binding(
            get: { noteText },
            set: { note in
                let kept = String(note.prefix(Int(SetupDraftKt.STARTED_AS_NOTE_LIMIT)))
                if forPendingPlant {
                    session.pendingStartedAsNote = kept
                } else {
                    session.garden.startedAsNote = kept
                }
                session.persistGarden()
            }
        )
    }

    private func choose(_ method: String) {
        if forPendingPlant {
            session.choosePendingStart(method)
        } else {
            session.garden.startMethod = method
            if method != JournalStart.other {
                session.garden.startedAsNote = nil
            }
            session.persistGarden()
        }
    }
}

enum JournalStart {
    static let seeds = "seeds"
    static let youngPlants = "young_plants"
    static let other = "other"
}

enum GardenSpeech {
    static func listen(_ done: @escaping (String?) -> Void) {
        SFSpeechRecognizer.requestAuthorization { status in
            guard status == .authorized, let recognizer = SFSpeechRecognizer(), recognizer.isAvailable else {
                DispatchQueue.main.async { done(nil) }
                return
            }
            let request = SFSpeechAudioBufferRecognitionRequest()
            let session = AVAudioSession.sharedInstance()
            try? session.setCategory(.record, mode: .measurement, options: .duckOthers)
            try? session.setActive(true, options: .notifyOthersOnDeactivation)
            let engine = AVAudioEngine()
            let input = engine.inputNode
            let format = input.outputFormat(forBus: 0)
            input.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in
                request.append(buffer)
            }
            do {
                try engine.start()
            } catch {
                DispatchQueue.main.async { done(nil) }
                return
            }
            recognizer.recognitionTask(with: request) { result, error in
                if let result, result.isFinal {
                    engine.stop()
                    input.removeTap(onBus: 0)
                    DispatchQueue.main.async { done(result.bestTranscription.formattedString) }
                } else if error != nil {
                    engine.stop()
                    input.removeTap(onBus: 0)
                    DispatchQueue.main.async { done(nil) }
                }
            }
        }
    }
}
