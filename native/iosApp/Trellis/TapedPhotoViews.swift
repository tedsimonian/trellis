import Shared
import SwiftUI
import UIKit

struct TapedPhotosView: View {
    @EnvironmentObject private var session: JournalSession
    let photos: [JournalPhoto]

    var body: some View {
        LazyVGrid(columns: columns, alignment: .leading, spacing: gap) {
            ForEach(Array(photos.enumerated()), id: \.element.id) { place, photo in
                TapedPhotoView(
                    photoId: photo.id,
                    tiltDegrees: JournalPhotoKt.photoTilt(place: Int32(place))
                ) {
                    session.openedPhoto = photo
                }
            }
        }
        .padding(.top, 8)
    }

    private var columns: [GridItem] {
        [GridItem(.adaptive(minimum: JournalMeasure.photoSide + 2 * photoBorder), spacing: gap)]
    }
}

struct FullPhotoView: View {
    @EnvironmentObject private var session: JournalSession
    @State private var asking = false
    let photo: JournalPhoto

    var body: some View {
        ZStack {
            fullPhoto
            if asking {
                Color.black.opacity(0.18).ignoresSafeArea()
                ConfirmAsk(
                    theme: session.theme,
                    ask: JournalCopy.removePhotoAsk,
                    keep: JournalCopy.keepPhoto,
                    act: JournalCopy.removePhoto,
                    onKeep: { asking = false },
                    onAct: { session.removePhoto(photo) }
                )
            }
        }
    }

    private var fullPhoto: some View {
        VStack {
            StoredPhotoView(photoId: photo.id, longestSide: longestKeptSide, fills: false)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            HStack(spacing: 10) {
                CircledButton(title: JournalCopy.close, theme: session.theme) {
                    session.openedPhoto = nil
                }
                CircledButton(title: JournalCopy.removePhoto, theme: session.theme) {
                    asking = true
                }
            }
        }
        .padding(24)
        .background(session.theme.paper.opacity(0.96))
    }
}

private struct TapedPhotoView: View {
    let photoId: String
    let tiltDegrees: Double
    let onOpen: () -> Void

    var body: some View {
        Button(action: onOpen) {
            ZStack(alignment: .top) {
                StoredPhotoView(photoId: photoId, longestSide: smallPhotoPixels, fills: true)
                    .frame(width: JournalMeasure.photoSide, height: JournalMeasure.photoSide)
                    .clipped()
                    .padding(photoBorder)
                    .background(Color.white)
                    .shadow(color: Color.black.opacity(0.16), radius: 2, y: 1)
                Rectangle()
                    .fill(Color(red: 0.86, green: 0.78, blue: 0.52).opacity(0.85))
                    .frame(width: 28, height: 10)
                    .offset(y: -4)
            }
            .rotationEffect(.degrees(tiltDegrees))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(JournalCopy.gardenPhoto)
    }
}

private struct StoredPhotoView: View {
    @EnvironmentObject private var session: JournalSession
    @State private var picture: UIImage?
    let photoId: String
    let longestSide: Int
    let fills: Bool

    var body: some View {
        shownPicture
            .task(id: photoId) {
                let folder = session.photoFolder
                let (wanted, side) = (photoId, longestSide)
                picture = await Task.detached { folder.picture(wanted, longestSide: side) }.value
            }
    }

    @ViewBuilder
    private var shownPicture: some View {
        if let picture {
            Image(uiImage: picture)
                .resizable()
                .aspectRatio(contentMode: fills ? .fill : .fit)
        } else {
            Color.gray.opacity(0.2)
        }
    }
}

private let smallPhotoPixels = 288
private let photoBorder: CGFloat = 6
private let gap: CGFloat = 8
