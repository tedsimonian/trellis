import Foundation
import Shared
import UIKit

/// Opens an approved Trellis page in the phone browser.
func openSitePage(_ path: String) {
    let origin = publicEnvFromBundle().engineUrl
    let address = SitePagesKt.sitePageUrl(engineUrl: origin, path: path)
    guard let url = URL(string: address) else { return }
    UIApplication.shared.open(url)
}
