# Physio Jessie

An app for people doing physiotherapy at home. They choose from 100 exercises or make their own, press Start, and a drawn coach shows each one while Jessie, the voice of the app, counts, in English, Malayalam or Indonesian. It works on a phone and on a laptop, also without internet.

The name of the app stands in `web/src/text/names.ts`, and all screens, the page and the phone's home screen take it from there. Only this file, the README, `server/config/api.py` and the messages of the scripts write it themselves. The repository, and the tables on people's phones, keep the first name, PhysioCoach: with another one everybody would lose their plan.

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
- **First page**: Jessie says who she is and shows an exercise, and the page asks once how somebody wants to go on: with Google, without an account, or with a username. After that, and for everybody who has a plan, `/` is Home.
- **Jessie**: the voice of the app, and its helper. She has a look of her own, everywhere the same. The drawn coaches only show the exercises.
- **Jessie here**: her picture at the end of the bar, on a laptop at its foot, on every page that has the bar. A tap opens her card over the page: a greeting with four short choices and one field, or the talk. What somebody asks there is answered by an AI, after their OK. **All questions** is a page behind it, for who likes to read.
- **Ready answer**: one that we have written and checked, in `ask.ts`. The app finds it itself, without a server.
- **Guest**: everybody without an account. Becomes a real account later, and nothing is lost.

A field has the same name everywhere: `hold_seconds` in Python, JSON, on the phone and in TypeScript.

## How it works

The phone comes first. Screens read the phone's tables. A save goes there and, in the same step, into the `outbox`; the server gets it later. The phone makes the IDs, so sending twice changes nothing.

Somebody may have a phone and a laptop, and one of them does not know yet what was done on the other one. So the plan goes to the server with what was `done` here (added, changed, gone, moved), and everything else stays as it is there: `save_list` in `server/workouts/mine.py`, and the same in `web/src/db/fake-server.ts` for the tests. Of an own exercise only what is new is sent. When the app comes to the front it asks for news, at most once a minute.

For Google the browser goes to Google's page and comes back, the same way on every phone (`server/accounts/google.py`). No script of Google's runs in the app, and none of anybody else.

| Folder | What | Track |
|---|---|---|
| `server/` | Django with Django Ninja | server |
| `web/src/engine/`, `coach/`, `voice/`, `progress/` | Counting, the coach on the phone, speaking, scores | coach |
| `web/src/screens/`, `ui/`, `text/` | Screens, their parts, the words of every language | screens |
| `web/src/figure/` | The coach as a drawing, and the poses of every exercise | figure |
| `web/src/db/`, `library/` | The phone's tables and sending; the ready-made exercises | lead |
| `shared/library/`, `e2e/`, `api/`, `scripts/`, top folder | Texts of the ready-made exercises, whole-app tests, hosting, checks | lead |

Stay in your track's folders. Only the lead changes what several tracks use: `server/openapi.json`, `web/src/db/index.ts` and `schema.ts`, `web/src/engine/types.ts`, the functions in `coach/index.ts` and `progress/index.ts`, `shared/library/`.

### The ready-made exercises

`shared/library/` has one file for each part of the body, with all facts and the texts in English, and `index.json` with the parts and the sets. The server and the phone read the same files. The texts in other languages are only on the phone, in `web/src/text/<language>/library/`. The `slug` joins an exercise with its poses in `web/src/figure/scenes/`.

The coach is not a film and not a photo. A pose says where the joints are (`pose.ts`), `skeleton.ts` finds the angles, `body.ts` and `hand.ts` put balls on the bones and draw a line around them, from every side. The same scene becomes a file (`svg()`, for lists) and a moving picture (`paint()`, on a canvas). The frame of a scene is made for pictures of 4 to 3. On a stage of another shape `bestView()` shows the figure as large as it can, and never cuts a face.

A new exercise, or a change of one:

1. Texts in `shared/library/<part>.json`, and with the same slug in the `library/` of every other language. Every medical statement needs a public source (NHS, OrthoInfo, MedlinePlus, CSP). Never drop a warning to make a text shorter, in no language.
2. Poses with the same slug in `web/src/figure/scenes/<part>.ts`. Look at them, also half-way: `MIDDLE=1 node scripts/sheet.mjs knee /tmp/knee.png`, in `web/`.
3. `npm run draw` in `web/`, then `uv run scripts/make-voice.py` for the sounds in every language. It makes only those that are missing.
4. The tests compare texts, poses, pictures and sounds, and say what is missing.

### The voice

Everything the coach says is a recorded sound that comes with the app, one voice for each language, never the phone's own. The `coach.ts` of a language has the texts and the name of the voice, `scripts/make-voice.py` makes `web/public/voice/<language>/`, and a file is named after its voice and its text. Who speaks stands in `scripts/voice/`, one file for each language: English is an open model that runs here, Malayalam and Indonesian are one woman of ElevenLabs. Those two need a paid key for a month, so change their lines all at once. A second of a hold must fit into its second: at most 0.8 s, a test measures every file. The sounds of the plan are fetched before anybody presses Start. When one is missing there is a soft tone and the text on the screen, and the count goes on.

In the very first session she introduces herself. Her name stands in `web/src/text/names.ts` and nowhere else. After changing it, run `make-voice.py`: two sentences of each language have it. No sound has the name of the app.

### Jessie's card

`screens/jessie.tsx` is her button and the card, `screens/talk.tsx` what stands in it, and `screens/said.tsx` one question with its answer. Most people do not like to read, so there is one thing at a time: the greeting, or the newest answer. A ready answer about the app is one or two sentences, and the rest waits in `more` behind a button. One about the body is there at once, all of it.

How she looks: a figure made in 3D, with a human face and the white arms of a robot, so that everybody sees a digital helper. The model is not in this repository, only its pictures, in `web/public/jessie/`. `body`, `arm` and `shut` (her eyes in a blink) are layers of one picture, and `ui/jessie-picture.tsx` knows where they lie: whoever changes one makes all of them again. She also knows how she looks, from `briefing.md`: who chats with her sees the picture all the time, and once she joked that she has no face. So change it there, too. `button` is her head for the bar, and ends softly behind her name. The layers wave and blink with `transform` and `opacity`, a few times, then she is still.

The ready answers: `screens/answers.ts` looks which one has the most of the typed words, and `find-exercise.ts` finds exercises, as in the search. They are for every time when there is no AI: before the OK, without internet, and above the limit of the day.

- Warning signs (`SERIOUS`) are answered first and alone. No exercise may ever stand beside them.
- Every answer about the body needs a public source, like the exercises. What it says about the app has to be true: when a button moves, look here and in `briefing.md`.
- The `words` of an answer are what people really type: short, casual, with the words of their region. A new one can raise a false alarm somewhere else, so write a sentence into `answers.test.ts` for what it should find, and one for what it should not. Whole short words are the worst: "pee" was an alarm for everybody who began to type "pettennu" in Malayalam.
- With one wrong letter a word is still found, but never the first letter, and no short words.

### The AI

People tell Jessie what is wrong with their body, and a wrong answer would be worse than none. So the AI is never alone:

1. Before the first question leaves the phone, Jessie says what happens with it, and waits for an OK (`First` in `said.tsx`). She says it in two sentences, in her own way ("I think online"), and names no service and no company: more would sound like a contract, and not like her. The page about privacy is one tap away. It begins with what people like to hear and names no company either, but it says that an AI service helps her and how long that keeps a question, and it has the way back. That stays, however short the page becomes: people tell her about their body.
2. There are two nets for a danger. After the OK the AI looks for one first: it sees what no rule knows ("my coffee runs out of the corner of my mouth"), and it understands a joke, or a baby that "fell" asleep. Below it are the phone's own rules: before the OK, without an answer of the AI, and after four seconds, until the AI has answered.
3. `screens/ask-ai.ts` sends the question with the talk before it, the plan and about ten numbers. The app counts, the AI only talks about it. Never who somebody is.
4. `server/jessie/ai.py` asks the AI at the company that makes it. They delete a question within 30 days and train no AI with it. Here no question and no answer is stored or logged.
5. The AI fills in a small form (`Answer`): a danger that the rules have missed, a topic, exercises by their slug, and what she says. With a danger the app shows its own checked text, and nothing else. Everywhere else nothing ready-made stands beside her words: people notice at once that this is not her. So she says herself where pain ends, and when somebody should look at it. An exercise that we do not have is left out.
6. Without internet, above the limit of the day, or without an answer, there are the ready answers, and she says why.

She has a character, and that is the point of her: she gives the reason and not the rule, she means this person and not anybody, and she never says no without something that they can do now. It stands in `server/jessie/briefing.md`, with a line of hers for each situation, because an AI sounds like what it reads. But a finished line comes back word for word, every time, and in Malayalam translated word for word. So where she should be new each time, as when somebody asks who she is, the briefing only names what a joke can be made of. And one line answers one question: when three stood in one, she told all three to everybody. All of it is in simple words, so that a physiotherapist can read it, too. Each general statement about the body there has a source (`NHS: knee pain, back pain, period pain, heatwave, exercise in pregnancy`; `MedlinePlus: muscle aches, avoiding exercise injuries`). After a change of it ask her all messages in `server/jessie/tests/messages/`, and read what she says: `uv run scripts/ask-jessie.py`. That costs about two dollars, so GitHub does not do it. What she is told goes along with every question, so each word there has to earn its place. Of an exercise she hears only what she needs to choose well.

Tried, and left out on purpose: a check of every number that she says (in 600 answers it found no wrong one, and threw a good one away), Malayalam in Latin letters (who types it that way still likes to read it in its own), and more thinking before an answer (slower, and no better). A small AI with the same briefing was much cheaper, but made four times as many mistakes, and its answers could have been for anybody.

`JESSIE_AI` names the model, `ANTHROPIC_API_KEY` is the key for it, and only the host has it. Without both there is no AI: that is the switch, here and on the host. Another company needs its own way of asking in `ai.py`, and its rules (how long it keeps a question, whether an AI learns from it) in the texts about privacy and in `briefing.md`.

`DEVELOPER_NICKNAME` is a name by which friends know the developer, and also only the host has it. Who types it gets a welcome of its own. The AI hears of it only then (`_friend` in `briefing.py`), so nobody else can get it out of her, and no other question costs a word more. Never write it into this repository.

### On the home screen

`ui/home-screen.tsx` is the small button that puts the app there, and it is only where that can be done. Chrome and its relatives ask themselves, and show the pictures that the manifest names (`web/public/icons/install-*.jpg`), as in a store. An iPhone has no such question, so Jessie shows in her card how it is done (`screens/apple-steps.tsx`). There the new app starts empty, but since iOS 17.2 with the cookies of the browser: so also a guest is still signed in, and the plan comes along.

It stands beside the title of Me and after a session. On Home it takes the place of the greeting, until somebody has done three sessions: so there is never more to look at.

A shared link shows a picture, `web/public/icons/link.jpg`: for most people that is the first they see of the app. WhatsApp wants it below 300 KB and with its whole address, which only the host knows, so `vite.config.ts` writes it into the page. Telegram shows it large because of `twitter:card`, and remembers what a link once looked like: after a change, send the link to @WebpageBot there.

### The languages

`web/src/text/` has a folder for each language, all with the same files: `screens.ts`, `coach.ts` (what the coach says), `ask.ts` (what she answers to questions), `privacy.ts`, `search.ts` (other words that people type for the same thing) and `library/` (the ready-made exercises; those in English are in `shared/library/`). Only `languages.ts` names the languages. The server keeps the code of the language and nothing else.

English comes with the app and stands in where something is missing. The words of another language are a file of their own, so nobody waits for one that they do not speak. So are the ready answers with the page about privacy, also in English, and all that stands in Jessie's card (`screens/later.ts`): most people never ask. The service worker keeps them all. The first load is close to its limit (`npm run check:size`), so what only a few people need belongs there, too.

The language can be changed at any time, also in a pause. It stands in one place (`web/src/text/index.ts`), so all texts change in the same moment, and the coach goes on in it. The newest tap wins, whichever words come first. What somebody has tapped on this phone stays: when they sign out, and also when they sign in, and then the account learns it. Only who has tapped nothing gets the language of the account.

- What everybody says in English while speaking their own language stays English: Pause, Skip, Home. So does "Jessie here", in every language. Somebody who grew up with the language chooses these words, and `languages.test.ts` has the list. Explanations, warnings and everything the coach says are always in the language of the person. Google's button and all names are the same in every language.
- One more language: a folder like `id/`, its line in `languages.ts` and in `index.html`, a file in `scripts/voice/`, then `uv run scripts/make-voice.py <language>`. The compiler and the tests say what is missing. Before people use it, somebody who speaks it has to read it.

### Online

`vercel.json` and `build.sh` say how the host builds everything from this repository: the app as plain files, the server as one function. A push to `main` builds the real app. A push to any other branch builds a test copy, locked, with a database of its own. The build also changes the tables of its database, while the version before still runs: a migration must leave there what that one reads, and may take it away only with the next version. `.env.example` has the names of the settings, only the host has their values.

A new version comes by itself (`web/src/update.ts`): while another app is in front or the phone is locked, and only on the four main pages and after a session, without an open card. A running session and a form are left alone. So nobody has to know about it, and no dot calls for a tap. Who comes back to the app after an hour lets it look for one.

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
- Look at every screen you change on 354 x 498 (a small phone with the bars of its browser), 360 x 640, 390 x 844 and 1366 x 768, in every language. Malayalam is longer, and its letters are taller.
- The first page, Home and a session fill the screen exactly (`player` in `index.css`): no button has to be scrolled to, nothing lies on the coach except the card that somebody has opened, and nothing changes its size while the coach counts. `e2e/session-layout.spec.ts` and `home-layout.spec.ts` measure it on many screens, from a folded phone to a large monitor.
- Few buttons. In the bar stand the four places and Jessie, nothing else, and one name in it stands out: the open place, or Jessie while her card is open. On Home the eye finds Start; adding, moving and taking out exercises is in "My plan". The language is on the first page and in Me, on a phone also at the top of Home.
- Nothing in the app leads to this repository or names who made it. The README may.
- What the `privacy.ts` of each language says has to be true. When something new is kept or sent, change them in the same commit.
- The warning of an exercise (`careful`) is on the screen before its first hold, on every size. The coach reads only the description aloud.
- Every text lives in `src/text/<language>/`. Simple English, for people of any country, and as simple in the others.
- Every address answers 404 for a row that is not the user's. Test it with a second user.
- Server problems: `raise Refused(status, code, detail)`; codes are in `server/config/problems.py`.

## Traps

- The first address in `X-Forwarded-For` is made up by the visitor. Never count by it.
- Django's `session.modified` writes back the whole sign-in as it was when the request came. If somebody made an account in the same moment, the old password came back into it, and the phone was signed out. So only the date is renewed: `renew` in `server/accounts/people.py`.
- The English voice leaves out what it does not know, without a word: digits, or "elbows". `scripts/voice/en.py` spells numbers, teaches it plurals and stops at any other new word.
- iPhones play sound only if a tap starts it directly, with nothing awaited before.
- Shaky hands tap twice. `app.tsx` throws away the second tap at the same place, except on a button with `data-quick`, and a question takes no answer for a second.
- Going back takes a moment, on a slow phone up to a second, and until then the old page is still there. Lead on with `useLeave`, `useBack` or `useGoHome`: with `navigate(-1)` two parts of a page once went back, and somebody stood outside the app.
- Somebody who waits for the server loses patience, goes back and begins to exercise. So after every `await` that may take long ask `useIsHere()` before you lead on: the answer once took them out of a running session.
- A screen opens with what the tables answered last (`useAnswer`). So leave a screen only when a change has arrived there, or the next one shows the old things for a moment.
- Whatever the app remembers of a person while it is open has to be gone when they sign out: `onForget`. Their talk with Jessie once waited for the next one.
- An app stays open for days. In a component ask `useToday()`, not `today()`.
- A narrow window is not a phone. Something hidden that sticks out makes the page wider only with `isMobile: true`.
- A phone that opens the app on the home network has no https. There `navigator.locks`, `wakeLock`, the service worker and `crypto.randomUUID` are missing (`src/id.ts` helps).
- `web/src/figure/` also runs in Node, for `npm run draw`. Its files import each other with `.ts` at the end, and nothing from React except in `*.tsx`.
- All screens load at once, on purpose. After an update the host no longer has the old files, so a part that is loaded later would be missing. Only the words of other languages, the answers to questions and the page about privacy come later: without them the app goes on in the language that it has, or says that there is no internet.
- After it was started, Chromium looks for a new version of the app only when a page has been calm for a moment, or after half a minute. So the coach stands still while the app opens, and nothing is painted while he stays in a position. The tests run with calm pictures and do not see such a thing, except the one in `two-tabs.spec.ts`.
- Never run Vercel's build tool here, only `scripts/with-postgres.sh scripts/check-vercel.sh`, which uses a copy.
- WebKit, the iPhone's engine, is not on the cloud computer. Get it with `scripts/get-webkit.sh` and look at every changed screen in it too: once it hid the coach, and in Chromium all was well.
- A browser that translates the page puts elements of its own around the words. Then the app goes on writing into words that nobody sees any more: in a session the exercise of before stood on the screen, and the next change of the language broke the page. So `index.html` says twice that it must not be translated.
- A phone may cut an app that was asleep off from its tables. A screen then keeps what it shows and asks again (`read.ts`), and a change is tried twice (`write`). Only a page that is nothing without the answer says after five seconds that something went wrong (`useList(true)`): one that it only needs for a picture or a number goes on without. iPhones up to iOS 26 give them back only to a page that is loaded again, so the app does that itself (`openAgain` in `schema.ts`, `onLost` in `update.ts`). The WebKit of the tests is newer and does not have that: `e2e/asleep.spec.ts` imitates it.
- Two tabs talk to the server one after the other (`lock.ts`), and one that fell asleep in the middle of it holds the others up. They give up after half a minute and say so. Never take its turn away: when it wakes up, it writes its old answer over newer things.
- In a box with a shape (`aspect-ratio`) and a limit (`max-height`), WebKit gives `height: 100%` the height without the limit. Use `absolute inset-0`.
- Inside Instagram and its like, Google shows an error page instead of signing somebody in. So its button is not there (`google-button.tsx`), and the first page goes on without it.
- Playwright does not see where a server's redirect leads: a test of the way to Google would really be there. `e2e/google.spec.ts` stays here.
- WebKit on Linux plays sounds with GStreamer, which can lock up for ever. No iPhone has that: `e2e/helpers.ts` keeps MP3s away from it.
