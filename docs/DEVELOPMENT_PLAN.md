# Development plan

Updated 2026-12-22. This plan incorporates the live in-app sound selector requested by Leigh. Engine selection is not a one-time entry menu. Leigh supplies the recordings; engineering supplies sequencing, playback, and validation.

## Product outcome

A user can start the app, choose Yappy dog/Hammer/Drill/Orbital sander, change that choice during use, and independently choose timing/listening behavior. Dog and hammer use discrete samples; tools sustain loops with optional start/end clips. Explicit Stop always cancels, and missing future recordings remain recoverable.

## Delivery sequence

| Phase | Scope and owner | Completion evidence | Dependency |
| --- | --- | --- | --- |
| 0: Understand | Orchestrator + independent audio/QA review; feature map, weaknesses, media inventory, baseline | Source-backed audit and dated verification record | Complete |
| 1: Restructure | UI/controller developer + audio developer + input developer; integrated selector, reusable player, cancellable capture, validated settings, safe local start/build | Unit tests, local browser checks, missing-file checks; documents accurately describe actual behavior | Implemented in this session; see status for verification |
| 2: Supply and audition packs | Leigh supplies SFX; audio developer prepares metadata; tester records listening results | Required clips decode; hammer strikes distinct; start/loop/end transitions accepted per engine | Exact filenames in asset guide; real assets still pending |
| 3: Refine algorithms | Sequencing developer + independent tester; seeded dog phrases, hammer work/rest phrases, presets | Reproducible sequences, bounded density/duration, repetition comparisons | Stable player and accepted clips |
| 4: Improve transport | Audio developer; decoded-buffer cache, audio-clock scheduling, master gain, loop points/crossfades | Offline render checks and real listening on target browsers; explicit stop/performance budgets | Only after supplied clips expose requirements |
| 5: Finish product behaviors | UI/controller developer; versioned settings/presets, complete locale strategy, richer visual history, accessibility checks | Schema round trips, keyboard/screen reader checks, narrow-screen validation | Stable engine IDs/configuration |
| 6: Package and verify | Platform developer + independent device tester; durable Android project and version-matched native setup | Clean reproducible build, physical device permission/playback/interruption/offline results | Web baseline and chosen platform |

These are ordered work packages, not calendar estimates. Parallelize independent asset preparation, pure algorithm work, and UI work only after their contracts are stable. Do not release untested native packages on the strength of mocked unit tests.

## First implementation behavior

- Startup now offers the [three-step wizard](WIZARD_AND_THEMES.md): editable recommendations, Skip at every step, live theme preview, and automatic mode activation. Themes remain switchable on the main screen.
- The sound selector remains available throughout use. Switching while playing hard-cancels the old sound and starts a new session with the selected sound. Switching during cooldown/armed waiting preserves that wait and uses the new sound next time.
- Timing/listening settings survive an engine switch in memory. They are not persisted across reloads yet.
- Play begins one session immediately. Timer mode repeats after cooldown. Listen + timer also considers activity/mood at cooldown completion. Listen only waits for input between sessions.
- Mic capture is off during playback and input-only permission is requested when listening starts. No accelerometer permission is requested by the new app.
- Stop invalidates pending input work, cancels timers, and silences player voices. Hiding/leaving the page also stops; returning does not auto-resume.
- Session count now includes manual starts and engine-switch restarts. Input is a relative RMS scale of 0–100; old dB-labelled thresholds do not transfer numerically.
- Natural tool completion may play an end recording. The initial HTML media transport provides ordinary looping, not sample-accurate joins.

## Decisions before later phases

| Question | Default until changed | Who decides |
| --- | --- | --- |
| Which SFX and optional variants? | Exact initial filename contract; optional clips may be absent | Leigh |
| Product branding beyond Sorry Neighbour!? | Neutral working title | Leigh |
| Tool loaded/idle variants? | Defer until appropriate recordings are supplied | Leigh + audio developer |
| Required target browsers/devices? | Local browser baseline first; Android next candidate | Leigh |
| Keep old multi-language material? | English UI initially; legacy dictionaries disconnected | Leigh before localization work |
| Persistence/export? | Versioned settings/presets later; inherited save/load retired from runtime | Leigh + controller developer |

## Task and release gates

Use [TASK_BRIEF.md](templates/TASK_BRIEF.md) before a substantive task. A developer supplies a bounded diff and relevant tests; a tester assesses the user outcome independently. The orchestrator resolves findings, runs integrated checks, and updates status/backlog. A task is complete only when its acceptance criteria pass or its explicit limitation is recorded and accepted within the task's scope.
