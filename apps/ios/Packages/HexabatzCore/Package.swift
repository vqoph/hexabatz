// swift-tools-version: 6.0
// Local UniFFI wrapper for hexabatz-core.
// Swift sources: Sources/HexabatzCore (copied from packages/core/bindings/swift)
// Binary: HexabatzCore.xcframework (symlink → apps/ios/Vendor/… from build scripts)
// Only depended on by the app Package when the XCFramework exists.
//
// SwiftPM requires every target path to stay under this package root — do not
// point path: at ../../Vendor or packages/core/bindings (those fail resolve).

import PackageDescription

let package = Package(
    name: "HexabatzCore",
    platforms: [
        .iOS(.v17),
    ],
    products: [
        .library(
            name: "HexabatzCore",
            targets: ["HexabatzCore"]
        ),
    ],
    targets: [
        .binaryTarget(
            name: "HexabatzCoreFFI",
            path: "HexabatzCore.xcframework"
        ),
        .target(
            name: "HexabatzCore",
            dependencies: [
                "HexabatzCoreFFI",
            ]
        ),
    ]
)
