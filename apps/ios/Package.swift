// swift-tools-version: 6.0

import PackageDescription

/// UniFFI core XCFramework from `scripts/build-ios-core.sh` is required.
/// Document algos have no Swift fallback — the app will not build without HexabatzCore.

let package = Package(
    name: "Hexabatz",
    platforms: [
        .iOS(.v17),
    ],
    products: [
        .library(
            name: "Hexabatz",
            targets: ["Hexabatz"]
        ),
    ],
    dependencies: [
        .package(path: "Packages/HexabatzCore"),
        .package(url: "https://github.com/bring-shrubbery/lucide-swift.git", from: "1.16.0"),
    ],
    targets: [
        .target(
            name: "Hexabatz",
            dependencies: [
                .product(name: "HexabatzCore", package: "HexabatzCore"),
                .product(name: "Lucide", package: "lucide-swift"),
            ],
            exclude: [
                "Config/SecretsLocal.swift",
                "Config/SecretsLocal.swift.example",
                "Config/SecretsProduction.swift",
                "Config/SecretsProduction.swift.example",
            ],
            resources: [
                .process("Resources"),
            ],
            linkerSettings: [
                .linkedLibrary("sqlite3"),
            ]
        ),
        .testTarget(
            name: "HexabatzTests",
            dependencies: ["Hexabatz"],
            path: "Tests/HexabatzTests",
            resources: [
                .copy("Fixtures"),
            ]
        ),
    ]
)
