import Foundation
import Shared
import UserNotifications

enum TaskNotice {
    static let identifier = "pending-task"

    static func apply(on: Bool, headline: String?) {
        guard on else {
            cancel()
            return
        }
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { granted, _ in
            guard granted else {
                cancel()
                return
            }
            schedule(headline: headline)
        }
    }

    static func cancel() {
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [identifier])
        center.removeDeliveredNotifications(withIdentifiers: [identifier])
    }

    private static func schedule(headline: String?) {
        cancel()
        guard let body = headline?.trimmingCharacters(in: .whitespacesAndNewlines), !body.isEmpty else {
            return
        }
        let content = UNMutableNotificationContent()
        content.title = JournalCopy.productName
        content.body = body
        content.sound = .default
        let delay = TimeInterval(TaskNoticeKt.PENDING_TASK_NOTICE_DELAY_SECONDS)
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: delay, repeats: false)
        let request = UNNotificationRequest(identifier: identifier, content: content, trigger: trigger)
        UNUserNotificationCenter.current().add(request)
    }
}
