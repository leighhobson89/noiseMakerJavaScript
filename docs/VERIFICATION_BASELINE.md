# Verification record

Date: 2026-12-22. Workspace: `/Users/leigh/noiseGenerator`. Node `v26.0.0`, npm `11.12.1`.

## Inherited baseline

Commit `ae876786859b7e342ca46eda9ba28dada4fba725` was inspected before application edits.

| Check | Observed result |
| --- | --- |
| Seven root JS files parsed; active module graph linked | Passed syntax/active import checks |
| Legacy persistence graph | Failed: missing `captureGameStatusForSaving` export; `restoreGameStatus` also absent |
| Four JSON files and Python utility parsed | Passed parsing |
| Eight unique registered sound paths | All existed; every menu bank used the same paths |
| `npm start` | Failed: absent `server.js` |
| `npm ls --depth=0` | Seven unmet declared packages in the existing installation |
| Evaluated field/localization probes | Blank timing became NaN; negative timing accepted; unknown/empty language data threw TypeError |
| Audio/cancellation probes | Older voices survived stop; late capture could activate after cancellation |
| Local browser entry | English menu/control screen rendered; microphone request awaited; no capture permission accepted |
| Destructive/native/desktop builds | Not run |

Historical audio reproduction: [audit/inherited-audio.cjs](audit/inherited-audio.cjs).

```sh
node --experimental-vm-modules docs/audit/inherited-audio.cjs
```

The script uses `git show` to load the original commit without changing the checkout. It reproduces two unpaused voices after stopAllTimers, only the last paused after stopSession, blank wait→NaN, accepted session duration −5, and one live track/context after cancel-before-capture-resolution. These are intentionally historical failures, not current regressions. `afinfo` supplied asset duration metadata; no baseline auditioning was performed.

## Restructured implementation

| Check | Result |
| --- | --- |
| `npm test` | 52 passed, 0 failed: 15 player, 13 input, 22 controller, 2 build tests |
| `npm run build` | Passed; explicit runtime assets staged in ignored `www/` |
| Build fixtures | Repeated staging preserved Android sentinel; docs/tests excluded; missing asset CLI exited 1 |
| `git diff --check` | Passed |
| `npm start` | Served the active app on `127.0.0.1:8765` using built-in Node server |
| Browser main screen | Four live engine choices; no entry menu or startup permission prompt |
| Browser missing SFX | Drill, hammer, sander each showed exact required filename and recoverable error |
| Browser validation | Empty minimum session blocked playback with field feedback |
| Browser playback/switch/Stop | Dog entered Playing; switch to missing hammer stopped old run and showed error; dog restart then Stop returned to Ready |
| Browser layout | Main layout inspected; at 390px viewport document width was 390px, controls stacked with no horizontal overflow |
| Browser console | No error/warning entries captured; missing media was handled in app status |
| Sensitivity follow-up | Input tests verify 10× display sensitivity: earlier 2→20, 10→100, higher input clamps at 100; silence/nonfinite handling and lifecycle tests pass |
| Compact layout follow-up | Current viewport 1280×720, app width 1216px (95%); no vertical scrolling in Timer or Listen. Timer footer ends around 475px, Listen around 546px. At 390px, page width remains 390px and content scrolls naturally. |

Browser observation established UI/media-event behavior. It did not include output analysis, subjective listening acceptance, or real microphone approval. Missing future files are expected, not usable tool packs.

## Collaboration evidence

| Role/task | Work actually performed |
| --- | --- |
| Orchestrator | Source study, scope integration, UI/controller/settings/server/build, docs, integrated commands/browser checks |
| Audio developer/reviewer | Independent audio audit; player/catalog; 15 player and 22 controller tests; reported settings-reference and input-error defects |
| Input developer / integration reviewer | Independent UI/build/persistence audit; capture module and 13 tests; independently reproduced runtime input-error defect and flagged repeated-activity wording |
| SFX research follow-up | QA/research agent opened nine primary candidate pages and checked metadata/license labels; no download or audition |

Agents received exclusive files. The orchestrator integrated their modules and corrected review findings. Two persistent agents were used across these tasks; role documents describe future collaboration rather than claiming additional active developers.

## Still unverified

- Supplied tool assets, loop seams, timbre, loudness, clipping, release behavior.
- Real capture/permission denial/revocation/device disconnection, acoustic feedback, and detector tuning.
- Long-run stability/Stop latency, all supported browsers/codecs/routes, screen-reader behavior.
- Clean dependency installation, native Android/iOS, Electron, release identity, store deployment.

No dependency upgrade, paid action, publication, or native build was performed. Candidate budgets in the design are not measured results.

## Startup wizard and theme delivery

- Full suite: **89 passed, 0 failed** (37 controller, 15 player, 13 input, 13 wizard UI, 4 setup, 5 theme, 2 build). Wizard UI tests execute actual handlers with a minimal fake DOM and synthetic controller; controller tests exercise real startup logic with controlled input/clock.
- Controller startup tests cover Timer/Listen/Combined, no initial sound/count increment, initial timer expiry, denial/rejection, Stop before capture resolution, repeated start, disposal, mode changes, and immediate Play cancellation.
- Theme tests verify all seven palettes, full token coverage, safe theme fallback, and normal-text/status/accent/focus contrast pairs. This is not a full screen-reader/device accessibility audit.
- Browser: fresh load opens quiet setup; drill recommendations appeared; empty timing blocked Next and focused the error; custom 4–9s/300s/threshold16 plus Fire applied to the main screen before a 300s initial countdown. Session count remained zero.
- Browser: all seven theme radio choices changed computed background/text/font; Terminal computed a monospace font, Ice/Light rendered light surfaces. Ice handed off to the main header Theme selector. Reopening setup retained active selections/settings.
- Desktop: at 1280×720, wizard steps ended near 474px/495px/543px in Dark; Terminal review also fit. Main Timer and combined-input layouts fit without vertical scrolling, with app width 1216px (95%).
- Narrow viewport: at 390px, main and all wizard steps had document width 390px; longer screens scroll naturally. Default viewport was restored after checks. No browser console errors/warnings were captured.
- No real microphone permission was accepted during browser validation. Immediate mic activation and cancellation were established under controlled tests; physical-device input remains a manual verification item.
- Three agents contributed in this delivery: runtime developer, setup/theme developer, and an independent wizard tester. The orchestrator integrated UI/build/docs and performed browser checks.

See [WIZARD_AND_THEMES.md](WIZARD_AND_THEMES.md) for the startup contract, recommendations, and persistence limits.

## Reduced microphone sensitivity

Input gain changed from RMS×1000 to RMS×500, retaining the 0–100 cap. Automated input tests cover the new scale and saturation. Physical microphone response remains unverified.
