# Font-advance metrics

JSON advance tables (`<id>.json`) are **generated and gitignored**. Do not edit
by hand — regenerate, then re-copy into iOS Resources:

```bash
npm run generate:font-metrics   # or: npm run build --workspace=shared-assets
npm run copy:fonts:ios
```

Turbo `build` / `test` / `typecheck` for `api` and `web` run the shared-assets
build first (`dependsOn: ["^build"]`).

`copy:fonts:ios` copies only `*.json` into
`apps/ios/Sources/Hexabatz/Resources/Metrics/`. Do not put a `README.md` there:
SwiftPM `.process("Resources")` conflicts on duplicate resource basenames.
