# Application analysis

Audit date: 2026-12-22. Baseline commit: `ae876786859b7e342ca46eda9ba28dada4fba725`.

This document records the inherited application at that commit. File/line references below refer to that baseline, before the placeholder-engine work in this session. Use `git show ae87678:game.js` to inspect it. Current changes and unresolved findings are tracked in [PROJECT_STATUS.md](PROJECT_STATUS.md) and [BACKLOG.md](BACKLOG.md).

## What exists

The application is a small static HTML/CSS/JavaScript sound prototype called “Yap! Yap! Yap!”. It uses browser audio playback and microphone APIs, a canvas for status/graphs, and a checked-in Capacitor runtime. There is no application backend in the tracked files. `package.json` declares Express but its `server.js` entry point is absent.

| Capability | Baseline behavior | Evidence |
| --- | --- | --- |
| Sound menu | Four labels: Yappy Dog, Big Dog, Bang Bang, ¡Callate Joder! | `index.html:13–25`, `localization.json` |
| Sample selection | All four choices select the same eight dog clips, independently and uniformly | `constantsAndGlobalVars.js:19–60`, `game.js:600–612` |
| Manual playback | Yap starts a randomized session, first clip after one second; manual sessions do not increment reaction count | `ui.js:29–35`, `game.js:503–531` |
| Timer behavior | Sessions default to 5–6 seconds; after a session a cooldown defaults to 60–120 seconds | `constantsAndGlobalVars.js:70–74`, `game.js:514,555–597` |
| Listening | Input level can immediately trigger an angry reaction or a very high-level reaction; other activity boosts a mood statistic | `game.js:227–246` |
| Mood | Rolling weighted history is smoothed, then classified at 0.5 and 0.9 of the threshold | `game.js:361–404` |
| Cooldown decision | Angry reacts; elevated mood reacts probabilistically using average/threshold; quiet listening waits again; timer mode reacts | `game.js:569–595` |
| Only Mic | Suppresses cooldown-triggered playback while immediate threshold reactions remain possible | `game.js:227–235,570–595`, `ui.js:78–90` |
| Feedback | Canvas status, input history/threshold lines, reaction count, dog GIF, mood and trend images | `ui.js:155–250`, `game.js:250–279,295–358,407–500` |
| Settings | Four editable time bounds and a microphone threshold; values are read each animation frame | `game.js:128–198,287` |
| Localization | Five language dictionaries; only menu labels are wired; no language selector | `localization.js`, `localization.json`, `ui.js:123–140` |
| Motion | Permission checks and acceleration logging; no effect on sound | `game.js:771–825` |
| Persistence | Legacy, disconnected code; not a usable feature | `saveLoadGame.js:1`, missing exports and popup elements |
| Packaging | Android configuration/build scaffolding and a Python utility expecting a separate Electron project | `capacitor.config.json`, `build.js`, `utilities/create_electron_build.py` |

Selecting a sound enters the main screen but does not itself start a cooldown. The first manual session leads into the recurring timer cycle. Startup awaits a microphone request even when Listen Mode is off, then checks motion before starting the render loop (`game.js:95–103`). An unanswered permission request can hold up initialization.

## Strengths to preserve

1. The app already demonstrates the core interaction: a sound family responds manually, on a timer, or to input. These policies can serve several engines.
2. Timing is configurable instead of embedded into the UI. Randomized session and cooldown ranges create useful variation.
3. Mood uses smoothing and recent history rather than a single noisy reading. Its current units and time basis need repair, but the concept is reusable.
4. Existing dog clips provide a working regression pack. Eight distinct referenced files exist and are small enough for straightforward caching.
5. State, UI, localization, and session code already occupy different modules. Those are useful extraction boundaries even though responsibilities remain coupled.
6. Microphone cleanup stops tracks and closes its AudioContext. Cancellation can build on this existing resource ownership.
7. Native buttons and labels associated with numeric fields provide an accessibility starting point.
8. A lockfile and GPL v3 license text are present. No conclusion about the provenance of individual recordings follows from that license file.

These are implementation strengths. Realism, pleasantness, seamless loops, and audio balance were not established by listening tests.

## Weaknesses and their consequences

| ID | Priority | Finding and evidence | Consequence |
| --- | --- | --- | --- |
| F01 | P0 | Stop clears intervals only (`ui.js:39–44`, `game.js:623–635`) | Audio and capture can remain active; listening can trigger again because there is no armed/stopped gate. |
| F02 | P0 | Capture initialization assigns resources after an uncancellable await (`game.js:691–717`) | Stop before permission/capture resolution can be followed by a newly live stream. Reproduced under mocks. |
| F03 | P0 | Build removes `android/` (`build.js:26–28`) | Native configuration/customizations can be lost during an ordinary web build. |
| F04 | P1 | New `Audio` each second overwrites the only tracked voice (`game.js:519–531,600–620`) | Clips overlap and older voices cannot be stopped through that reference. |
| F05 | P1 | Time validation checks ordering but accepts blank/negative values (`game.js:135–191`) | `NaN` or invalid timing enters scheduler state. Reproduced. |
| F06 | P1 | `npm start` points at absent `server.js` (`package.json:4–6`) | Documented package entry point cannot start the app. Executed and failed. |
| F07 | P1 | Media playback rejection is ignored (`game.js:612`) | Missing files, unsupported media, or playback restrictions have no useful recovery/status. |
| F08 | P1 | Nominal session end awaits microphone preparation before stopping audio (`game.js:523–528,535–543,707`) | Session duration does not bound playback completion; tools would sustain too long. |
| F09 | P1 | Input is the mean of encoded FFT-bin bytes (`game.js:720–742`), labeled dB | Thresholds are relative app values, not calibrated sound pressure or time-domain dBFS. |
| F10 | P1 | Build copies by broad substring exclusion and catches errors without failing (`build.js:7–21,38–64`) | Docs, tests, build tooling, and unrelated output may ship; failed builds can look successful. |
| F11 | P2 | `dBValues` never trims; samples/history advance by animation frames (`game.js:250–273,730–737`) | Memory grows and timing varies with display refresh/background behavior. |
| F12 | P2 | Drawing changes temperament (`ui.js:229–239`) | Decisions depend on rendering, making headless tests and future interfaces unreliable. |
| F13 | P2 | Session/wait initialization has no general idempotency guard; resize/motion listeners accumulate if reentered | Rapid/repeated actions can create duplicate work. Exercise actual UI paths before claiming every case reproduces. |
| F14 | P2 | Manual-session flag is set but not reset (`game.js:508–510`) | Later automatic playback may retain manual/calibration labels. |
| F15 | P2 | Missing language/key guards and incomplete dictionaries (`localization.js:26–28`) | Unsupported language or failed fetch throws; non-English engine labels fall back to raw keys. Reproduced. |
| F16 | P2 | Translation interpolation uses `eval`; labels use `innerHTML` (`localization.js:42–45`, `ui.js:124–128`) | Unnecessary content execution/trust boundary. Existing JSON has no such expressions; no exploit was demonstrated. |
| F17 | P2 | Duplicate `innerContainer` ID; fixed sidebars/buttons; canvas-only status | Responsive layout, focus, and screen-reader behavior need direct checks. Small-screen overlap remains a risk, not a measured result. |
| F18 | P2 | No tracked tests, lint script, or CI quality gate at baseline | Parsing alone cannot protect lifecycle behavior or sound quality. |
| F19 | P2 | Save/load imports missing exports; required UI absent | Treat as inherited dead code, not a partially verified persistence feature. |
| F20 | P2 | Native identity is `com.example.app`; native projects are absent; Electron sibling is absent | Browser operation does not establish working distributable packages. |

Priorities describe implementation order: P0 risks user control or development data; P1 blocks reliable sound behavior; P2 improves correctness, usability, and maintainability. They are not a vulnerability severity rating.

## Runtime and dependency evidence

On this Mac, the English menu and main controls rendered through a temporary localhost server. After choosing Yappy Dog, logs stopped at the awaited microphone request. No capture permission was accepted, no actual output was auditioned, and the tab/server were closed. This confirms entry rendering, not a complete timer/listening session.

`npm ls --depth=0` found seven missing declared packages in the existing installation. This is an environment limitation; it does not prove lockfile inconsistency. The media plugin's major version 7 is not alone a compatibility defect: its locked peer dependency permits Capacitor core 6.

## Media inventory

| Files | Size/duration observed | Use at baseline |
| --- | --- | --- |
| `dog1.mp3`–`dog8.mp3` | Approximately 25–48 KB each; 1.097–2.064 s by `afinfo` | All four menu choices |
| `dog9.mp3` | 45,608 bytes; 2.038 s | Unreferenced |
| `ambience1.mp3` | 7,644,960 bytes; 191.088 s | Unreferenced |
| GIF, mood/trend images, icon | Present in `resources/` | UI/packaging artwork |

No per-asset source/permission ledger is present. Do not infer quality, semantic content, or rights from a filename. See [SFX_ASSET_PIPELINE.md](SFX_ASSET_PIPELINE.md) for the new contract.

## Evidence limits

The audit covered every tracked root JavaScript module, HTML/CSS, JSON configuration, build scripts, desktop utility, and the asset list. Source inspection and deterministic mocked checks establish code behavior within those boundaries. Physical Android/iOS builds, Electron execution, real microphone analysis, autoplay across browsers, offline startup, prolonged performance, and listening review remain unverified. See [VERIFICATION_BASELINE.md](VERIFICATION_BASELINE.md).
