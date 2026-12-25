import Foundation

/// Reads the public values written into the iOS build. A missing file is an empty map, the same as a
/// build that was never given those names.
func publicEnvValues(plistURL: URL?) -> [String: String] {
    guard
        let plistURL,
        let values = NSDictionary(contentsOf: plistURL) as? [String: String]
    else {
        return [:]
    }
    return values
}
