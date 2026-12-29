import Foundation
import Shared
import UserNotifications

enum TaskNotice {
    static let sentKey = "trellis.notice.sent"
    static let scheduledKey = "trellis.notice.scheduled"

    static func apply(
        on: Bool,
        tasks: [JournalTask],
        day: String,
        pageDay: String,
        timeZone: TimeZone,
    ) {
        guard on else {
            cancel()
            return
        }
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { granted, _ in
            guard granted else {
                cancel()
                return
            }
            schedule(tasks: tasks, day: day, pageDay: pageDay, timeZone: timeZone)
        }
    }

    static func cancel() {
        let ids = scheduledIds()
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: ids)
        center.removeDeliveredNotifications(withIdentifiers: ids)
        UserDefaults.standard.set([String](), forKey: scheduledKey)
    }

    static func sync(
        on: Bool,
        tasks: [JournalTask],
        day: String,
        pageDay: String,
        timeZone: TimeZone,
    ) {
        apply(on: on, tasks: tasks, day: day, pageDay: pageDay, timeZone: timeZone)
    }

    static func markSent(taskId: String, day: String) {
        var next = sentKeys()
        next.insert(TaskNoticeKt.reminderSentKey(taskId: taskId, day: day))
        UserDefaults.standard.set(Array(next), forKey: sentKey)
    }

    private static func schedule(
        tasks: [JournalTask],
        day: String,
        pageDay: String,
        timeZone: TimeZone,
    ) {
        cancel()
        let planned =
            TaskNoticeKt.plannedTaskReminders(
                pending: tasks,
                day: day,
                pageDay: pageDay,
                alreadySent: sentKeys(),
            )
        planned.forEach { reminder in
            add(reminder: reminder, timeZone: timeZone)
        }
        UserDefaults.standard.set(planned.map(\.taskId), forKey: scheduledKey)
    }

    private static func add(
        reminder: PlannedTaskReminder,
        timeZone: TimeZone,
    ) {
        let content = UNMutableNotificationContent()
        content.title = JournalCopy.productName
        content.body = reminder.headline
        content.sound = .default
        content.userInfo = ["taskId": reminder.taskId, "day": reminder.day]
        let request = UNNotificationRequest(
            identifier: reminder.taskId,
            content: content,
            trigger: trigger(for: reminder, timeZone: timeZone),
        )
        UNUserNotificationCenter.current().add(request)
    }

    private static func trigger(
        for reminder: PlannedTaskReminder,
        timeZone: TimeZone,
    ) -> UNNotificationTrigger {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        let parts = reminder.day.split(separator: "-").compactMap { Int($0) }
        var fire = DateComponents()
        fire.calendar = calendar
        fire.timeZone = timeZone
        if parts.count == 3 {
            fire.year = parts[0]
            fire.month = parts[1]
            fire.day = parts[2]
        }
        fire.hour = Int(reminder.hour)
        fire.minute = 0
        if let date = calendar.date(from: fire), date > Date() {
            return UNCalendarNotificationTrigger(dateMatching: fire, repeats: false)
        }
        let delay = TimeInterval(TaskNoticeKt.MISSED_TASK_REMINDER_DELAY_SECONDS)
        return UNTimeIntervalNotificationTrigger(timeInterval: delay, repeats: false)
    }

    private static func scheduledIds() -> [String] {
        UserDefaults.standard.stringArray(forKey: scheduledKey) ?? []
    }

    private static func sentKeys() -> Set<String> {
        Set(UserDefaults.standard.stringArray(forKey: sentKey) ?? [])
    }
}

@MainActor
func gardenTimeZone(_ session: JournalSession) -> TimeZone {
    let named = session.garden.place?.timezone ?? ""
    return TimeZone(identifier: named) ?? .current
}

@MainActor
func gardenDayKey(_ session: JournalSession) -> String {
    JournalDayFormat.key(Date(), timeZone: gardenTimeZone(session))
}

final class TaskNoticeCenter: NSObject, UNUserNotificationCenterDelegate {
    static let shared = TaskNoticeCenter()

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void,
    ) {
        mark(notification)
        completionHandler([.banner, .sound])
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void,
    ) {
        mark(response.notification)
        completionHandler()
    }

    private func mark(_ notification: UNNotification) {
        let info = notification.request.content.userInfo
        guard let taskId = info["taskId"] as? String, let day = info["day"] as? String else { return }
        TaskNotice.markSent(taskId: taskId, day: day)
    }
}
