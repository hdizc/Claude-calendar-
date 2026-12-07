# Napkin Runbook

## Curation Rules
- Re-prioritize on every read.
- Keep recurring, high-value notes only.
- Max 10 items per category.
- Each item includes date + "Do instead".

## Execution & Validation (Highest Priority)
1. **[2026-12-07] Parser changes can silently break other phrasings**
   Do instead: add a case to `test/parser.test.js` first, then run `node test/parser.test.js` (all must pass; tests pin "now" to Sun 2026-12-06 10:00).
2. **[2026-12-07] UI can't be checked against real Google from the sandbox**
   Do instead: serve with `python3 -m http.server`, drive with Playwright, mock `window.google` in an init script and `context.route('https://www.googleapis.com/**')`; fake the clock by subclassing `Date`.
3. **[2026-12-07] Users keep the old app because of the service worker**
   Do instead: bump `CACHE` in `sw.js` (`diari-aku-vN`) whenever any shipped file changes.
4. **[2026-12-07] Popups for Google re-login are blocked after an `await`**
   Do instead: call `ensure()` (js/app.js) synchronously at the top of every click handler, before any `await`.

## Shell & Command Reliability
1. **[2026-12-07] Shallow clone has no remote-tracking ref, so the stop hook reports "unpushed commits" after a successful push**
   Do instead: after pushing run `git update-ref refs/remotes/origin/<branch> HEAD` and confirm with `git ls-remote origin <branch>`.
2. **[2026-12-07] Repo settings (visibility, Pages) and `*.github.io` are blocked by the session proxy**
   Do instead: give the user the direct link (`https://github.com/hdizc/Claude-calendar-/settings` or `/settings/pages`) and have them click it; verify via `api.github.com/repos/hdizc/Claude-calendar-` (`visibility`, `has_pages`).
3. **[2026-12-07] `gh` token is invalid in this environment**
   Do instead: use plain `git` for push and `curl` (no auth header needed through proxy) for read-only GitHub API.

## Domain Behavior Guardrails
1. **[2026-12-07] Live site is served from branch `claude/diari-aku-pwa`, not `main`**
   Do instead: push fixes to that branch; site is https://hdizc.github.io/Claude-calendar-/ (capital C).
2. **[2026-12-07] No server: auth is a 1-hour GIS token; refresh needs a user gesture**
   Do instead: never add a backend or client secret unless the user asks; keep cached events visible and show the "Sambung semula" bar.
3. **[2026-12-07] Priority/done live inside the Google event**
   Do instead: read/write `extendedProperties.private.diariPriority` ('1'..'3') and `diariDone` ('1'/'0'); keep `colorId` 11/5/2 in sync; fall back to description `Prioriti: …` then colorId.
4. **[2026-12-07] User's Google Calendar timezone is UTC, user is in Malaysia**
   Do instead: always send `timeZone` from the browser (`Intl...timeZone`) on timed events; never rely on calendar default.
5. **[2026-12-07] Apple Reminders has no web API**
   Do instead: recommend adding the Google account in iOS Settings → Calendar; Shortcuts URL scheme only if user insists.

## User Directives
1. **[2026-12-07] User writes casual Malay and is non-technical**
   Do instead: reply in simple Malay with numbered click-by-click steps and direct links; offer screenshots help.
2. **[2026-12-07] Keep the app free and Claude-independent**
   Do instead: no paid APIs, no AI calls, no billing; free hosting only.
