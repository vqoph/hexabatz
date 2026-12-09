# Documentation

## Architecture

- [Overview](./architecture/overview.md) — monorepo overview
- [Document-centric model](./architecture/document-centric.md) — domain & storage
- [Shared document core](./architecture/shared-core.md) — `ts-shared` + Rust `core` / UniFFI
- [ADR 0001: SSE instead of Mercure](./architecture/adr/0001-sse-instead-of-mercure.md) — document events transport

## Editor

- [Markdown subset](./editor/markdown-subset.md) — canonical WYSIWYG contract
- [Edit window](./editor/edit-window.md) — sliding mount for long docs (`packages/core`)

## Platform

- [iOS core on Linux](./platform/ios-core-linux-sdk.md) — unsupported DIY cross-build

## Roadmap

- [Roadmap](./roadmap/roadmap.md) — product plans (spell & grammar, public live viewer)
- [Spell & grammar checker](./roadmap/spell-grammar-checker.md)
- [Public live viewer](./roadmap/public-live-viewer.md)

Naming conventions live in [CONTRIBUTING.md](../CONTRIBUTING.md).
