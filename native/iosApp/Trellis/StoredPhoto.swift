import Foundation
import Shared

struct StoredPhoto: Codable {
    var id: String
    var day: String?
    var taskId: String?
    var state: String?
    var jpeg: Data?

    init(_ photo: JournalPhoto) {
        id = photo.id
        day = photo.day
        taskId = photo.taskId
        state = photo.state.name
    }

    /**
     Answers nil for a photo stored before photos were files. `carriedPhoto` reads those.
     */
    var photo: JournalPhoto? {
        guard let day else { return nil }
        return JournalPhoto(
            id: id,
            day: day,
            taskId: taskId ?? "",
            state: JournalPhotoKt.photoStateNamed(name: state ?? "")
        )
    }
}
