import Lucide
import SwiftUI
#if canImport(UIKit)
import UIKit
#endif

/// Lucide icons used by the iOS app, named to match web `lucide-react` where possible.
enum AppIconName: Sendable {
    case search
    case plus
    case x
    case menu
    case sun
    case moon
    case monitor
    case history
    case settings
    case layoutGrid
    case list
    case listTree
    case listOrdered
    case bold
    case italic
    case strikethrough
    case superscript
    case `subscript`
    case underline
    case sigma
    case bookType
    case undo
    case redo
    case link
    case link2
    case quote
    case messageSquare
    case stickyNote
    case bookMarked
    case bookPlus
    case pencil
    case check
    case trash
    case ellipsis
    case mapPin
    case locateFixed
    case arrowLeft
    case chevronUp
    case chevronDown
    case chevronLeft
    case chevronRight
    case lock
    case triangleAlert
    case codeXml
    case filePlus
    case copy
    case refreshCw
    case rotateCcw
    case userRound
    case fileText
    case layers
    case bookOpen
    case drama
    case cloudCheck
    case cloudUpload
    case cloudAlert
    /// Floppy-disk local save (Lucide `save`).
    case save
    /// Local save acknowledged (Lucide `save-check`).
    case saveCheck
    case circle
    case circleCheck

    var lucide: LucideIcon {
        switch self {
        case .search: .search
        case .plus: .plus
        case .x: .x
        case .menu: .menu
        case .sun: .sun
        case .moon: .moon
        case .monitor: .monitor
        // lucide-swift (lucide-static@1.48) has no `history`; closest glyph to web History.
        case .history: .rotateCcw
        case .settings: .settings
        case .layoutGrid: .layoutGrid
        case .list: .list
        case .listTree: .listTree
        case .listOrdered: .listOrdered
        case .bold: .bold
        case .italic: .italic
        case .strikethrough: .strikethrough
        case .superscript: .superscript
        case .subscript: .subscript
        case .underline: .underline
        case .sigma: .sigma
        case .bookType: .bookType
        case .undo: .undo2
        case .redo: .redo2
        case .link: .link
        case .link2: .link2
        case .quote: .textQuote
        case .messageSquare: .messageSquare
        case .stickyNote: .stickyNote
        case .bookMarked: .bookBookmark
        case .bookPlus: .bookPlus
        case .pencil: .pencil
        case .check: .check
        case .trash: .trash
        case .ellipsis: .ellipsis
        case .mapPin: .mapPin
        case .locateFixed: .locateFixed
        case .arrowLeft: .arrowLeft
        case .chevronUp: .chevronUp
        case .chevronDown: .chevronDown
        case .chevronLeft: .chevronLeft
        case .chevronRight: .chevronRight
        case .lock: .lock
        case .triangleAlert: .triangleAlert
        case .codeXml: .codeXml
        case .filePlus: .filePlus
        case .copy: .copy
        case .refreshCw: .refreshCw
        case .rotateCcw: .rotateCcw
        case .userRound: .userRound
        case .fileText: .fileText
        case .layers: .layers
        case .bookOpen: .bookOpen
        case .drama: .drama
        case .cloudCheck: .cloudCheck
        case .cloudUpload: .cloudUpload
        case .cloudAlert: .cloudAlert
        case .save: .save
        case .saveCheck: .saveCheck
        case .circle: .circle
        case .circleCheck: .circleCheck
        }
    }
}

/// Shared Lucide icon view — prefer this over `Image(systemName:)` for web parity.
struct AppIcon: View {
    var name: AppIconName
    var size: CGFloat = 20

    var body: some View {
        Lucide(name.lucide)
            .frame(width: size, height: size)
    }
}

#if canImport(UIKit)
enum AppIconImage {
    /// Renders a Lucide icon to `UIImage` for UIKit drawing (e.g. chapter chip pencil).
    @MainActor
    static func uiImage(
        _ name: AppIconName,
        size: CGFloat,
        color: UIColor
    ) -> UIImage? {
        let view = AppIcon(name: name, size: size)
            .foregroundStyle(Color(color))
        let renderer = ImageRenderer(content: view)
        renderer.scale = UITraitCollection.current.displayScale
        return renderer.uiImage
    }
}
#endif
