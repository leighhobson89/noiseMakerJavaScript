# Test and review strategy

Tests should protect behavior and resource ownership. Mocked media tests do not prove sound quality, browser codec support, permission UX, or physical-device performance.

## Automated layers

| Layer | Important scenarios | Evidence |
| --- | --- | --- |
| Configuration | Empty/non-finite/negative/large/inverted values; atomic update; output isolation | Node tests |
| Sound player | Random selection/gap bounds, nonoverlap, required/optional file failures, start/run/end ordering, hard/graceful stop, stale events/promises | Fake audio elements/timers exercising actual player |
| Input monitor | Pending permission/context/resume cancellation, denied/missing APIs, fixed interval, level scaling, analysis failure, cleanup/restart | Fake tracks/nodes/context and controlled promises |
| Session controller | Modes, timer expiry, live switching, settings retention, preserved wait, capture failures, stopped gate, bounded history, disposal | Injected clock/player/input/randomness |
| Build | Runtime allow-list, repeatability, native sentinel preserved, omitted docs/tests, nonzero failure | Temporary directory fixtures |

Run `npm test`. The suite uses Node's test runner and VM ES-module loading; the experimental warning is from that loading mechanism. No browser, real microphone, or third-party test dependencies are required. Run `npm run build` to stage the actual app after tests. See the verification record for actual counts/results.

## Browser acceptance

1. Start using `npm start`, open `http://127.0.0.1:8765`. The three-step wizard appears without audio or a permission request. Verify editable recommendations, Back, invalid-field messages, seven theme previews, and Skip on every step. Finish/Skip applies the configuration before showing the main screen and starting the chosen mode.
2. Timer startup must show its initial countdown without playing a sample; Listen startup must request/arm input; combined startup prepares input and starts its listening countdown. Verify Stop during pending input. Main Play now must remain a separate immediate sound action. Change all four engines and verify retained settings.
3. With supplied files, Play dog/hammer, switch during playback, and press Stop. No old voice/event may resume. Repeat rapidly.
4. Without tool files, choose a tool and Play. Required-file error is visible and the app returns to a recoverable state. Switching to a valid pack works again. Optional start/end/variants may be absent.
5. Use a short fixed session/cooldown to observe transitions, update settings, and switch during wait. The existing countdown keeps its duration; the next session uses new settings/engine.
6. Check invalid fields, labels, keyboard navigation, visible focus, status announcements, 390px portrait and desktop layouts. At the current 1280×720 device size, the app should occupy 95% width and fit Timer and Listen without vertical scrolling. Narrow screens should scroll naturally instead of clipping controls. Honor reduced motion.
7. For Listen only/Listen + timer, explicitly approve microphone permission in a manual session. Check denial and removal. Stop during a pending permission request, then grant it: no late capture may remain active.
8. Hide the page or navigate away during playback/input. Returning should stay stopped until Play.

Do not automatically accept new microphone permission for a user without the appropriate authorization. A tester can use controlled fake capture for automation, but must label it accordingly.

## Listening and render checks

Leigh supplies the real SFX, then a human listening pass checks recognition, joins, repetition, attack/tail, balance, clipping, and prompt stopping. Record clip pack version, browser/OS/device/output route, relevant settings, duration, and pass/fail observations.

For the future Web Audio transport, add offline rendered tests for scheduling/gain/loop ranges and bounded output. Follow with actual listening. No fabricated recordings should be used as a substitute for accepting Leigh's pack.

## Stability and platform checks

Run a 30-minute cycle and record bounded history/voices/timers, memory trend, and observed Stop latency. Candidate Stop target is ≤100ms but remains unmeasured. Exercise suspend/resume, audio-route change, mobile backgrounding, headphones, permission revocation, and offline cold start.

Android verification requires an installed version-compatible toolchain, durable native project, real runtime permissions, and a physical-device result. Electron/iOS require their own build/runtime evidence. Do not mark them supported merely because browser tests pass.
