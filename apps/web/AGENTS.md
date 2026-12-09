<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Styling

**Tailwind-first** for layout, chrome, buttons, spacing, and UI typography. Prefer semantic theme tokens (`bg-surface`, `text-text-primary`, `border-border-default`, `bg-accent`) over raw `indigo-*` / `gray-*` for app chrome.

**className composition:** Use `clsx` (`import clsx from 'clsx'`) for conditional classes. Do not concatenate template strings or ternaries with a leading space (e.g. `` `base${cond ? ' extra' : ''}` ``). Prefer `clsx('base', cond && 'extra')`.

**Scroll chaining:** Full-height document panels (sidebar, codex, drawers) that fill the viewport column must use `relative scroll-chain-none` on the panel root so wheel/touch does not scroll `html`/`body` when content does not overflow. Real scroll panes inside those columns use `overflow-y-auto overscroll-contain`. See `.scroll-chain-none` in `app/globals.css`.

**Co-located CSS is OK only when** TipTap/ProseMirror, page canvas / pagination, find overlays, non-trivial animations, or media/safe-area rules would be too verbose in utilities. Keep those files on `var(--color-*)` / `var(--surface*)` — do not reintroduce hex/rgb theme duplicates.

Do not rewrite all of `RichTextEditor/styles/`; migrate chrome and duplicated colors to tokens incrementally.

# Layering

Mirror of `.cursor/rules/web-layering.mdc`. Keep the import graph one-way: `app` → `features` → `components` / `lib`.

| Layer                         | Path                       | Role                                                                                                                                         |
| ----------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Routing shell (thin)**      | `app/`                     | Next.js pages, layouts, route-local `_provider` / `_components`. Wire URLs to features; own Server → Client boundaries.                      |
| **Bounded contexts (domain)** | `features/`                | Session, domain contexts, smart `ui/*Container` composition. No barrels; no `"use client"` (see `web-typescript.mdc`).                       |
| **Shared UI (agnostic)**      | `components/`              | Presentational / reusable building blocks. **Must not** import `@/app/**` or `@/features/**` — receive props or bind via feature containers. |
| **Shared utilities (pure)**   | `lib/`, top-level `hooks/` | Pure helpers, adapters, types — no document React context.                                                                                   |
| **App-wide client roots**     | `providers/`               | Boundaries imported from server layouts (Redux, theme, wasm).                                                                                |
