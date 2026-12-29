# PhysioCoach

An app for people doing physiotherapy at home. They choose from 100 exercises or make their own, press Start, and a coach shows each one and counts, in English or Malayalam. It works on a phone and on a laptop, also without internet.

## What matters, in this order

1. **Easy to use.** Anybody understands a screen within three seconds. One main button, no needless taps.
2. **Stable.** Nothing a person typed or did is ever lost. A session never stops because something else failed.
3. **Feels light.** Every tap answers within 0.1 s. No spinner on the main path. Nothing runs while nothing happens. Only `transform` and `opacity` are animated, and the coach is painted only while it moves and somebody can see it.
4. Everything else.

Before you add a layer, a package or an option, ask: would a user notice if it were missing? If not, leave it out.

This repository is public: no private notes, names, keys or patient data, also not in tests and commit messages.

## Words

- **Exercise**: one movement, with a name, a description and a picture. Ready-made, or somebody's own. The code still says `workout`, on the phone and on the server.
- **Plan**: my exercises in order, each with its reps, hold, rest and sides. In the code: the list.
- **Set**: ready-made exercises that go well together. One tap puts them into the plan.
- **Session**: one run through the plan. While it counts, nothing about it changes. While it waits, it follows the plan: exercises can be added, changed and taken out, and what is done stays done.
- **Home**: the session at rest, before Start and in every pause. Everything can be reached from here, and Start, Pause and Continue are the same button at the same place.
- **Both sides**: all reps with one side, then all with the other. `reps` counts for each side, `target_reps` and `done_reps` of a session count both.
- **Moves**: some exercises are not held, they go on while the seconds count: `back` and forth, `round` and round, or once, `slow`.
- **First page**: asks once how somebody wants to go on: with Google, without an account, or with a username. After that, and for everybody who has a plan, `/` is Home.
- **Guest**: everybody without an account. Becomes a real account later, and nothing is lost.

A field has the same name everywhere: `hold_seconds` in Python, JSON, on the phone and in TypeScript.

## How it works

The phone comes first. Screens read the phone's tables. A save goes there and, in the same step, into the `outbox`; the server gets it later. The phone makes the IDs, so sending twice changes nothing.

For Google the browser goes to Google's page and comes back, the same way on every phone (`server/accounts/google.py`). No script of Google's runs in the app, and none of anybody else.

| Folder | What | Track |
|---|---|---|
| `server/` | Django with Django Ninja | server |
| `web/src/engine/`, `coach/`, `voice/`, `progress/` | Counting, the coach on the phone, speaking, scores | coach |
| `web/src/screens/`, `ui/`, `text/` | Screens, their parts, all texts in both languages | screens |
| `web/src/figure/` | The coach as a drawing, and the poses of every exercise | figure |
| `web/src/db/`, `library/` | The phone's tables and sending; the ready-made exercises | lead |
| `shared/library/`, `e2e/`, `api/`, `scripts/`, top folder | Texts of the ready-made exercises, whole-app tests, hosting, checks | lead |

Stay in your track's folders. Only the lead changes what several tracks use: `server/openapi.json`, `web/src/db/index.ts` and `schema.ts`, `web/src/engine/types.ts`, the functions in `coach/index.ts` and `progress/index.ts`, `shared/library/`.

### The ready-made exercises

`shared/library/` has one file for each part of the body, with all texts in both languages, and `index.json` with the parts and the sets. The server and the phone read the same files. The `slug` joins an exercise with its poses in `web/src/figure/scenes/`.

The coach is not a film and not a photo. A pose says where the joints are (`pose.ts`), `skeleton.ts` finds the angles, `body.ts` and `hand.ts` put balls on the bones and draw a line around them, from every side. The same scene becomes a file (`svg()`, for lists) and a moving picture (`paint()`, on a canvas). The frame of a scene is made for pictures of 4 to 3. On a stage of another shape `bestView()` shows the figure as large as it can, and never cuts a face.

A new exercise, or a change of one:

1. Texts in `shared/library/<part>.json`. Every medical statement needs a public source (NHS, OrthoInfo, MedlinePlus, CSP). Never drop a warning to make a text shorter, also not in the other language.
2. Poses with the same slug in `web/src/figure/scenes/<part>.ts`. Look at them, also half-way: `MIDDLE=1 node scripts/sheet.mjs knee /tmp/knee.png`, in `web/`.
3. `npm run draw` in `web/`, then `uv run scripts/make-voice.py` for the sounds in both languages. It makes only those that are missing.
4. The tests compare texts, poses, pictures and sounds, and say what is missing.

### The voice

Everything the coach says is a recorded sound that comes with the app, one voice for each language, never the phone's own. `src/voice/lines.ts` has the texts, `scripts/make-voice.py` makes `web/public/voice/<language>/`, and a file is named after its voice and its text. Who speaks stands in `scripts/voice/`, one file for each language. A second of a hold must fit into its second: at most 0.8 s, a test measures every file. The sounds of the plan are fetched before anybody presses Start. When one is missing there is a soft tone and the text on the screen, and the count goes on.

One more language needs its texts in `src/text/` and `lines.ts`, its columns in `shared/library/`, a file in `scripts/voice/`, and somebody who speaks it.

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
npm run draw      # the pictures of the exercises, after changing a pose
npm run build && npm run check:size && npm run e2e   # the whole app in a phone-sized browser
```

GitHub runs all of it on every push.

Several worktrees can run side by side. Each needs its own install, its own ports (`runserver 8020`, `API=http://127.0.0.1:8020 npm run dev -- --port 5180`) and its own `E2E_PORT` for `npm run e2e`; the test server takes the next number. Do not run Playwright's own browser download on the cloud computer: the tests find the Chromium that is there. For the iPhone's engine, in `web/`: `../scripts/get-webkit.sh`, then `E2E_WEBKIT=~/.cache/webkit/pw_run.sh npm run e2e -- --project=iphone`.

## Rules

- Test and code in the same commit. For a bug, the failing test first. Never skip or weaken a test.
- Run your checks before you say "done", and say what failed.
- No new package without the lead. No second way of doing something that has one. No dead code.
- Files stay below about 300 lines.
- Colours, text sizes and corners only from `web/src/index.css`, for the dark and the light look. Text at least 16 px, small labels 14, touch areas 48.
- Look at every screen you change on 354 x 498 (a small phone with the bars of its browser), 360 x 640, 390 x 844 and 1366 x 768, in both languages. Malayalam is longer.
- The first page, Home and a session fill the screen exactly (`player` in `index.css`): no button has to be scrolled to, nothing lies on the coach, and nothing changes its size while the coach counts. `e2e/session-layout.spec.ts` and `home-layout.spec.ts` measure it on many screens, from a folded phone to a large monitor.
- What `web/src/text/privacy.ts` says has to be true. When something new is kept or sent, change it in the same commit.
- The warning of an exercise (`careful`) is on the screen before its first hold, on every size. The coach reads only the description aloud.
- Screen texts live in `src/text/`, spoken lines in `src/voice/lines.ts`. Simple English, for people of any country.
- Every address answers 404 for a row that is not the user's. Test it with a second user.
- Server problems: `raise Refused(status, code, detail)`; codes are in `server/config/problems.py`.

## Traps

- The first address in `X-Forwarded-For` is made up by the visitor. Never count by it.
- The English voice leaves out what it does not know, without a word: digits, or "elbows". `scripts/voice/english.py` spells numbers, teaches it plurals and stops at any other new word.
- iPhones play sound only if a tap starts it directly, with nothing awaited before.
- Shaky hands tap twice. `app.tsx` throws away the second tap at the same place, except on a button with `data-quick`, and a question takes no answer for a second.
- Going back takes a moment, on a slow phone up to a second, and until then the old page is still there. Lead on with `useLeave`, `useBack` or `useGoHome`: with `navigate(-1)` two parts of a page once went back, and somebody stood outside the app.
- A screen opens with what the tables answered last (`useAnswer`). So leave a screen only when a change has arrived there, or the next one shows the old things for a moment.
- An app stays open for days. In a component ask `useToday()`, not `today()`.
- A narrow window is not a phone. Something hidden that sticks out makes the page wider only with `isMobile: true`.
- A phone that opens the app on the home network has no https. There `navigator.locks`, `wakeLock`, the service worker and `crypto.randomUUID` are missing (`src/id.ts` helps).
- `web/src/figure/` also runs in Node, for `npm run draw`. Its files import each other with `.ts` at the end, and nothing from React except in `*.tsx`.
- All screens load at once, on purpose. After an update the host no longer has the old files, so a part that is loaded later would be missing.
- Never run Vercel's build tool here, only `scripts/with-postgres.sh scripts/check-vercel.sh`, which uses a copy.
- WebKit, the iPhone's engine, is not on the cloud computer. Get it with `scripts/get-webkit.sh` and look at every changed screen in it too: once it hid the coach, and in Chromium all was well.
- In a box with a shape (`aspect-ratio`) and a limit (`max-height`), WebKit gives `height: 100%` the height without the limit. Use `absolute inset-0`.
- Playwright does not see where a server's redirect leads: a test of the way to Google would really be there. `e2e/google.spec.ts` stays here.
- WebKit on Linux plays sounds with GStreamer, which can lock up for ever. No iPhone has that: `e2e/helpers.ts` keeps MP3s away from it.
