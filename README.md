# Physio Jessie

[![Checks](https://github.com/Irshaduu/physio-coach/actions/workflows/checks.yml/badge.svg)](https://github.com/Irshaduu/physio-coach/actions/workflows/checks.yml)

**Your home exercise guide. Jessie takes you through each physiotherapy exercise, counts out loud, and tells you when to rest.**

**Open it: [physio-jessie.vercel.app](https://physio-jessie.vercel.app)**, or look at it [with ten days of sample progress](https://physio-jessie.vercel.app/demo). It is free.

<img src="docs/hero.webp" width="1000" alt="Physio Jessie on a laptop, with a map of the body, ready sets and exercises for the knee, and on a phone during a session: the coach lifts a leg on a wide stage with a light for each second, below it Hold, a large 3, and 3 of 10, first side">

100 exercises for ten parts of the body, or your own. In English, Malayalam and Indonesian. It works on a phone and on a laptop, without internet and without signing up.

| 1. Choose | 2. Press Start | 3. See how far you are | Talk to Jessie |
|---|---|---|---|
| <img src="docs/choose.webp" width="190" alt="Exercises for the lower back: ready sets, and a card for each exercise with a drawing of the coach"> | <img src="docs/session.webp" width="190" alt="A session: the coach lifts a leg while the voice counts to five, and lowers it again"> | <img src="docs/progress.webp" width="190" alt="Progress: days in a row, a chart of the last days, a calendar"> | <img src="docs/jessie.webp" width="190" alt="A talk with Jessie. How was my week? Really good: 6 of the last 7 days, 80% on average on those, up from 43% the week before. Are you a real person? No, I'm Jessie, an AI: no knees of my own, but I've been counting yours for 10 days in a row"> |

## Why

After a knee operation I had to do nine exercises, each with twenty holds of ten seconds. Counting them in my head, in pain, was harder than the exercises. So I built something that counts for me.

The first version knew only my nine exercises. This one is for everybody: 100 exercises from the neck to the feet, ready sets for a gentle start, and people can add their own with a photo.

## What it does

- **A coach who shows it.** She or he moves with the voice: into the position at "Hold", and back at "Relax". Turn the picture with a finger to see it from the side.
- **Hands-free.** One tap, then no touch until the end. The screen stays on, and the colour of the light says from across the room what to do.
- **One button.** Start, Pause and Continue are the same button at the same place. In a pause you can add an exercise, take one out or change its numbers, and the session goes on with the new plan.
- **One side, then the other.** The coach says when to change, and mirrors the picture.
- **Simple words.** Short steps, where you should feel it, and what to be careful about, in English that people of any country understand, in Malayalam and in Indonesian. The language can be changed at any time, also in a pause.
- **Jessie is here.** A tap on her picture, and you can talk with her in your own words, in three languages, Malayalam also in Latin letters. She knows your plan and how your week was, gives the reason and not the rule, and says when it is time for a doctor. She is an AI, and tells you so.
- **Without internet.** Everything is on the phone first, also the answers to what people ask most. What you did is sent when the phone is online again, exactly once.
- **Like an app.** One small button puts it on the home screen of an iPhone, an Android phone or a laptop. New versions come by themselves, and never during a session.
- **Without an account.** Nobody has to sign up. With Google or a username your plan and your progress are on all your phones, and you can do that later, too.
- **Private.** No email, no tracking, no ads. Photos are seen by their owner only, and the place and time are taken out of them. What you write to Jessie goes to an AI company only after you have said OK, and without your name.

It is not medical advice. Stop if you feel sharp pain. The texts follow public pages of the NHS, OrthoInfo (AAOS), MedlinePlus, the CSP, the CDC and Arthritis UK, and each one was compared with them. A physiotherapist has not checked them yet, and somebody who grew up with Indonesian still has to read the Indonesian ones.

## How it is built

```mermaid
flowchart LR
  subgraph Phone["Phone or laptop: React, TypeScript"]
    S[Screens] <--> D[(Tables on the phone)]
    C[Coach] --> S
    C --> V[Voice]
    L[100 exercises: texts and poses] --> S
    L --> C
    D --> Q[Sender]
  end
  subgraph Server["Server: Django, Python"]
    A[API] <--> P[(PostgreSQL)]
  end
  Q -->|when online, safe to repeat| A
  A -->|everything of mine| D
  S -->|a question, after an OK| A
  A <-->|without a name| J["Jessie's AI"]
```

Five decisions, and why:

1. **The phone comes first, the server second.** Screens read and write the phone's own tables, so no tap waits for the internet. The phone also makes the IDs. If an answer is lost and something is sent twice, nothing is stored twice.
2. **A session is one flat list of steps**, made before it starts: say this, count that, one second each. Pause, skip, going back, changing sides and finding the place again after the app was closed are all just positions in that list. A ten-second hold takes ten seconds, to within 50 milliseconds, whatever the voice does.
3. **The coach is code, not film.** Photos of 100 exercises would need a model, a studio and many megabytes. Here a pose is a handful of joints. A small figure in three dimensions, written for this app without a library, turns it into a drawing and moves from one pose to the next. The figure and the poses of all 100 exercises are less than 30 KB of compressed code. The pictures in the lists come from the same poses, and a test fails if one is out of date, if a hand misses its place, or if a foot goes through the floor.
4. **The voice is recorded, not made on the phone.** The voices of phones sound different everywhere, stop in the middle of a word, and many have no Malayalam. So every sentence is a small sound file, always from the same person, and the sounds of your plan are on the phone before you press Start. English is spoken by [Kokoro](https://github.com/hexgrad/kokoro), an open model, Malayalam and Indonesian by a voice of [ElevenLabs](https://elevenlabs.io). Those sounds belong to this app; please do not use them for anything else. A counted second is never longer than 0.8 seconds, and a test measures each one. Should a sound be missing, there is a soft tone and the text, and the count goes on.
5. **Jessie is an AI, but never alone.** People tell her what is wrong with their body, and a wrong answer would be worse than none. So the AI (Claude, by Anthropic) looks for a danger first, and when there is one, the app shows its own checked text and not a word of the AI. Otherwise it fills in a small form: the app counts, the AI only talks about it, and an exercise that we do not have is left out. Without internet, or without an answer, the phone has ready ones. Who she is stands on [one readable page](server/jessie/briefing.md). In [320 messages](server/jessie/tests/messages), written without knowing that page, she saw all 71 dangers, where the app's own rules found 43, and raised no false alarm. A talk with four questions costs about four cents, and a limit for each day keeps it small.

The code of the first load is under 240 KB, a quarter of it the 100 exercises. The app and its server run at Vercel, the database at Neon, both in Singapore, and all of it but the AI is made for free plans: nothing is asked while nothing waits, and a whole session is a single request.

| Folder | What is in it |
|---|---|
| `web/` | The app: React 19, TypeScript, Vite, Tailwind CSS, Dexie |
| `web/src/figure/` | The coach: joints, skeleton, outline, and the poses of every exercise |
| `server/` | The API: Django 6 with Django Ninja, PostgreSQL |
| `server/jessie/` | Jessie's AI: who she is, what is checked before the phone shows it, the test messages |
| `web/src/text/` | One folder for each language: the screens, everything the coach says, the exercises |
| `shared/library/` | The 100 exercises in English, read by the app and the server |
| `e2e/` | Tests of the whole app in a real browser: lost answers, a server that is down, two phones, two tabs |

Every push runs the server's tests on SQLite and PostgreSQL, and the whole app in Chromium and in WebKit, the iPhone's engine, with an accessibility check of every screen in the dark and the light look.

## Try it on your computer

You need [Node](https://nodejs.org) 22.22 or newer and [uv](https://docs.astral.sh/uv/getting-started/installation/). Then, on Windows, macOS or Linux:

```bash
git clone https://github.com/Irshaduu/physio-coach.git
cd physio-coach
node scripts/start.mjs
```

Open http://localhost:4173, or http://localhost:4173/demo for an account with ten days of sample progress.

To change something, read [AGENTS.md](AGENTS.md): it has the rules, the commands and the traps, for people and for coding agents. [.env.example](.env.example) lists what the server needs on a host.
