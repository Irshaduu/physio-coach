# PhysioCoach

An app for people doing physiotherapy at home. They make their own workouts, press Start, and a voice counts for them in English or Malayalam. It works on a phone, also without internet.

## What matters, in this order

1. **Easy to use.** Anybody understands a screen within three seconds. One main button, no needless taps.
2. **Stable.** Nothing a person typed or did is ever lost. A workout never stops because something else failed.
3. **Feels light.** Every tap answers within 0.1 s. No spinner on the main path. Nothing runs while nothing happens. Only `transform` and `opacity` are animated.
4. Everything else.

Before you add a layer, a package or an option, ask: would a user notice if it were missing? If not, leave it out.

This repository is public: no private notes, names, keys or patient data, also not in tests and commit messages.

## Words

- **Workout**: one movement, with a name, a description and a photo. Somebody's own, or ready-made.
- **List**: my workouts in order, each with its reps, hold and rest.
- **Session**: one run through the list. It keeps its own copy of everything and never changes.
- **Guest**: everybody at first. Becomes a real account later, and nothing is lost.

A field has the same name everywhere: `hold_seconds` in Python, JSON, on the phone and in TypeScript.

## How it works

The phone comes first. Screens read the phone's tables. A save goes there and, in the same step, into the `outbox`; the server gets it later. The phone makes the IDs, so sending twice changes nothing.

| Folder | What | Track |
|---|---|---|
| `server/` | Django with Django Ninja | server |
| `web/src/engine/`, `coach/`, `voice/`, `progress/` | Counting, the coach on the phone, speaking, scores | coach |
| `web/src/screens/`, `ui/`, `text/` | Screens, their parts, all texts in both languages | screens |
| `web/src/db/` | The phone's tables and sending | lead |
| `shared/`, `e2e/`, `api/`, `scripts/`, top folder | Ready-made workouts, whole-app tests, hosting, checks | lead |
| `workout/`, `rehabloop/` | The first version. Do not touch; it goes at the end | |

Stay in your track's folders. Only the lead changes what several tracks use: `server/openapi.json`, `web/src/db/index.ts` and `schema.ts`, `web/src/engine/types.ts`, the functions in `coach/index.ts` and `progress/index.ts`, `shared/library.json`.

## Commands

From the top folder. No settings are needed on a developer's machine.

```bash
uv sync && npm ci --prefix web                                             # install
uv run server/manage.py migrate && uv run server/manage.py runserver 8010  # start the server
uv run ruff check server api && uv run mypy server && uv run pytest -n auto
uv run ruff format server api                                              # tidy
scripts/with-postgres.sh uv run pytest -n auto                             # the same tests on PostgreSQL
scripts/update-contract.sh                                                 # after changing addresses or types
```

In `web/`:

```bash
npm run dev       # the app; /api goes to port 8010, or to API=http://127.0.0.1:8020
npm run sample    # the app filled with examples
npm run check     # types, style, tests
npm run fix       # tidy
npm run build && npm run check:size && npm run e2e   # the whole app in a phone-sized browser
```

GitHub runs all of it on every push.

Several worktrees can run side by side. Each needs its own install, its own ports (`runserver 8020`, `API=http://127.0.0.1:8020 npm run dev -- --port 5180`) and its own `E2E_PORT` for `npm run e2e`; the test server takes the next number. Do not run Playwright's own browser download on the cloud computer: the tests find the Chromium that is there.

## Rules

- Test and code in the same commit. For a bug, the failing test first. Never skip or weaken a test.
- Run your checks before you say "done", and say what failed.
- No new package without the lead. No second way of doing something that has one. No dead code.
- Files stay below about 300 lines.
- Colours, text sizes and corners only from `web/src/index.css`. Text at least 16 px, small labels 14, touch areas 48.
- Screen texts live in `src/text/`, spoken lines in `src/voice/lines.ts`.
- Every address answers 404 for a row that is not the user's. Test it with a second user.
- Server problems: `raise Refused(status, code, detail)`; codes are in `server/config/problems.py`.

## Traps

- The first address in `X-Forwarded-For` is made up by the visitor. Never count by it.
- gTTS can wait forever. Give it one time limit for everything.
- iPhones play sound only if a tap starts it directly, with nothing awaited before.
- A phone that opens the app on the home network has no https. There `navigator.locks`, `wakeLock`, the service worker and `crypto.randomUUID` are missing (`src/id.ts` helps).
- All screens load at once, on purpose. After an update the host no longer has the old files, so a part that is loaded later would be missing.
- Never run Vercel's build tool here, only `scripts/with-postgres.sh scripts/check-vercel.sh`, which uses a copy.
- The cloud computer has only Chromium. WebKit, the iPhone's engine, runs on GitHub.
