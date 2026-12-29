# Release verification

## Current evidence

Checked 2026-12-29 in the Slice 13 worktree based on `059fe4b` (these Slice 13 changes were uncommitted when checked). Results below describe the local Vite app and this working tree only.

| Check | Result | Evidence |
| --- | --- | --- |
| TypeScript and production build | PASS | `npm run build` completed; Vite built `dist/`. Vite reports a 634,634-byte JS chunk warning above its 500 kB advisory threshold. |
| Public-control smoke: 3D Modern, 1280×800 | PASS | `npm run e2e`, desktop Chromium; sign navigation, work/pause state, horn message, MAP return, reload, no page/console errors or failed requests. |
| Public-control smoke: Classic 96, 1280×800 | PASS | Same checks in desktop Chromium. |
| Public-control smoke: 3D Modern, 390×844 | PASS | Same checks in mobile Chromium with touch enabled. |
| Public-control smoke: Classic 96, 390×844 | PASS | Same checks in mobile Chromium with touch enabled. |
| Media manifest route | PASS | Browser fetched `./media/sounds_mp3.json` and received HTTP 200 on desktop and mobile. This verifies delivery, not audio playback. |
| Save across reload | FAIL | No `tc96-builder-v1` value exists after opening Time Card and reloading, on desktop and mobile. |
| Foreman Joe narration | FAIL | Visiting Quarry creates no `<audio>` element, on desktop and mobile. The public UI currently does not use the audio engine. |
| Full jobs and Truck Book flow | BLOCKED | Current public UI has sign navigation and a work timer, but no job-stage targets or book page controls. Reference `smoke.cjs` / `play.cjs` gameplay assertions cannot be exercised through the current public app. |
| Raw `dist/` cap | FAIL | `npm run audit:dist`: 65 files (pass, must be <75); 16,707,652 bytes (fail, must be <15,000,000; over by 1,707,652 bytes). |

The E2E suite currently reports 6 passed and 4 failed across the configured desktop and mobile projects. The four failures are the save and narration checks above. The smoke checks establish only the public interactions currently implemented; they do not represent the requested full game playthrough.

## External release targets

These targets need separate evidence from the exact published revision. None was available in this worktree, so none is marked verified.

| Target | Status | Evidence required |
| --- | --- | --- |
| Published web app (`here.now`) | NOT VERIFIED | Published URL and smoke run against that URL. No URL was supplied in this worktree. |
| Windows installer | NOT VERIFIED | Installed build, launch result, and smoke evidence. |
| macOS installer | NOT VERIFIED | Installed build, launch result, and smoke evidence. |
| Linux installer | NOT VERIFIED | Installed build, launch result, and smoke evidence. |
| Android APK | NOT VERIFIED | Installed APK, launch result, and touch smoke evidence. |
| iOS app | NOT VERIFIED | Installed app, launch result, and touch smoke evidence. |

No `src-tauri/` directory or platform installer artifact is present in this worktree. Do not mark the release ready until the failures above are resolved, the size gate passes, and each published or installed target has its own recorded evidence.

## Reproduce local checks

```sh
npm run build
npm run audit:dist
npm run e2e
```

Playwright tests and browser traces are written to `test-results/` and `playwright-report/` when the suite runs. Set `PLAYWRIGHT_BASE_URL` to test a specific published URL instead of starting the local Vite server.
