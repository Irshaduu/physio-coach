# PhysioCoach

[![Checks](https://github.com/Irshaduu/physio-coach/actions/workflows/checks.yml/badge.svg)](https://github.com/Irshaduu/physio-coach/actions/workflows/checks.yml)

**It counts out loud. You just move.**

An app for people doing physiotherapy at home. Make your own workouts, press Start and put the phone down: a voice counts every hold and every rest, in English or Malayalam. It works without internet and without signing up.

| 1. Add a workout | 2. Press Start | 3. See your progress |
|---|---|---|
| <img src="docs/new.png" width="240" alt="The form for a new workout: name, how to do it, photo"> | <img src="docs/coach.png" width="240" alt="The coach counting: a large 7 in a ring, Hold, 1 of 20 times"> | <img src="docs/progress.png" width="240" alt="Progress: today's session, a chart of the last days, three numbers"> |

## Why

After a knee operation I had to do nine exercises, each with twenty holds of ten seconds. Counting them in my head, in pain, was harder than the exercises. So I built something that counts for me.

The first version knew only my nine exercises. This one is for everybody: people make their own workouts for any body part, with their own photos.

## What it does

- **Hands-free.** One tap, then no touch until the end. The screen stays on.
- **Your own workouts.** Only a name is needed. A description and a photo help.
- **English and Malayalam**, on every screen and in the voice.
- **Without internet.** Everything is on the phone first. What you did is sent when the phone is online again, exactly once.
- **Without an account.** Later you can save your progress and have it on all your phones.
- **Private.** No email, no tracking, no ads. Photos are seen by their owner only, and the place and time are taken out of them.

It is not medical advice. Stop if you feel sharp pain.

## How it is built

```mermaid
flowchart LR
  subgraph Phone["Phone: React, TypeScript"]
    S[Screens] <--> D[(Tables on the phone)]
    C[Coach] --> S
    C --> V[Voice]
    D --> Q[Sender]
  end
  subgraph Server["Server: Django, Python"]
    A[API] <--> P[(PostgreSQL)]
  end
  Q -->|when online, safe to repeat| A
  A -->|everything of mine| D
```

Three decisions, and why:

1. **The phone comes first, the server second.** Screens read and write the phone's own tables, so no tap waits for the internet. The phone also makes the IDs. If an answer is lost and something is sent twice, nothing is stored twice.
2. **A session is one flat list of steps**, made before it starts: say this, count that, one second each. Pause, skip, going back and finding the place again after the app was closed are all just positions in that list. A ten-second hold takes ten seconds, to within 50 milliseconds, whatever the voice does.
3. **The voice may fail, the workout may not.** Saved sounds, then the phone's own voice, then a tone and the text on the screen. Each has a time limit, so the count never waits for a voice that does not answer.

The code of the first load is under 150 KB. It is made for free plans: nothing is asked while nothing waits, and a whole session is a single request.

| Folder | What is in it |
|---|---|
| `web/` | The phone app: React 19, TypeScript, Vite, Tailwind CSS, Dexie |
| `server/` | The API: Django 6 with Django Ninja, PostgreSQL |
| `shared/` | The nine ready-made knee workouts, read by both |
| `e2e/` | Tests of the whole app in a real browser: lost answers, a server that is down, two phones, two tabs |

Every push runs the server's tests on SQLite and PostgreSQL, and the whole app in Chromium and in WebKit, the iPhone's engine, with an accessibility check of every screen.

## Try it on your computer

You need [Node](https://nodejs.org) 22.22 or newer and [uv](https://docs.astral.sh/uv/getting-started/installation/). Then, on Windows, macOS or Linux:

```bash
git clone https://github.com/Irshaduu/physio-coach.git
cd physio-coach
node scripts/start.mjs
```

Open http://localhost:4173, or http://localhost:4173/demo for an account with ten days of sample progress.

To change something, read [AGENTS.md](AGENTS.md): it has the rules, the commands and the traps, for people and for coding agents. [.env.example](.env.example) lists what the server needs on a host.
