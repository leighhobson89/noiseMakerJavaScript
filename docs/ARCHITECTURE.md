# Architecture and migration direction

Status: implemented module boundaries with further transport/preset work proposed. The HTML media player is an initial adapter, not completion of the audio roadmap.

## Inherited structure

At the audit baseline, UI and game modules imported one another, a getter/setter module owned mutable globals and DOM references, and session/input/rendering responsibilities crossed those boundaries. See the historical analysis for details.

## Current structure

`index.html` loads `ui.js`, which binds accessible DOM controls and the startup wizard to `createSessionController` in `game.js`. `setup.js` owns recommendations/selection validation; `themes.js` and `themes.css` own palette selection/tokens. `constantsAndGlobalVars.js` contains pure defaults/validation/mood helpers. `soundCatalog.js` owns filenames; `soundPlayer.js` owns playback; `inputMonitor.js` owns capture/analysis. No active module imports the UI. Sound selection stays available on the main screen after finishing or skipping setup.

`server.js` serves local runtime assets using built-in Node APIs. `build.js` copies an explicit runtime allow-list and resources into `www/`. Legacy localization/persistence and the checked-in Capacitor bundle remain outside the active graph/staging.

## Target boundaries

```mermaid
flowchart LR
    UI[Controls and DOM status] --> C[Session controller]
    MIC[Input capture and level detector] --> P[Trigger policies]
    CLOCK[Clock and seeded randomness] --> P
    P --> C
    C --> E[Sound family sequencer]
    REG[Asset and preset registry] --> E
    E --> T[Audio transport and voice ownership]
    T --> OUT[Master gain and output]
    C --> UI
    STORE[Versioned settings store] --> C
    PLATFORM[Browser and native lifecycle adapter] --> C
```

| Boundary | Owns | Does not own |
| --- | --- | --- |
| Session controller | Explicit state, current engine/policy, cancellation generation, start/end/cooldown | DOM painting or FFT math |
| Trigger policy | Manual, timer, listening, combined decisions | Clip playback or dog-specific images |
| Sequencer | Which bark/hit comes next; tool start/run/end phases | Permissions or page layout |
| Audio transport | Every active voice, timers, buffering, gain, end/error events | Mood or cooldown decisions |
| Input detector | Stream ownership, measurement units, time-based windows, level events | Playback decisions or UI mutation |
| Registry/presets | Stable IDs, validated parameters, required/optional asset metadata | Runtime Audio objects or live timer handles |
| UI/platform | Accessible controls, status, visibility/interruption events | Hidden policy state |

## State and cancellation contract

The controller uses `idle`, `playing`, `cooldown`, `preparing`, `armed`, and `error` states. `start()` enters the selected mode's initial timer/listening wait without audio; wizard completion and main Start use this path. `play()` immediately enters `playing`; natural completion enters cooldown or prepares capture before `armed`/combined cooldown. Engine selection during playback cancels/restarts the sound; selecting during waiting preserves the wait and updates the next sound.

Every asynchronous request captures a generation token. Stop, a playing-engine switch, or disposal invalidates the relevant run. A selection change during input preparation preserves that shared input request. When a late permission request resolves after cancellation, its tracks are stopped. Late media callbacks cannot start voices or alter a newer session's UI. Timer callbacks make the same check.

Hard Stop silences all voices and cancels pending events/capture. Normal completion may render a release clip; a new Play cancels any prior release. The controller calculates mood and reaction decisions. Capture may prepare during a tool release, but input decisions are ignored while player voices remain active. Acoustic decay/device behavior still needs real-world testing.

## Transport evolution

The first implementation uses `HTMLAudioElement` one-shots and native looping. It provides stable filenames and exercises the four sound families without another package. It does not promise gapless start/loop/end transitions.

The later transport should use a shared playback AudioContext, reusable decoded buffers, a registry of all active sources, and a master gain. Schedule against audio time, with a bounded lookahead mechanism independent of rendering. Create a new source for each play while reusing its decoded buffer, as described by [MDN's AudioBufferSourceNode reference](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode). Investigate AudioWorklet only if measured requirements exceed standard nodes.

Resume/unlock output from an explicit user action and surface suspended/failed playback. [MDN's Web Audio guidance](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices) explains user-gesture startup and user controls. These references guide future implementation; browser/device verification remains necessary.

## Microphone model

Input is off until a listening mode is explicitly activated at setup completion, main Start, or between sound sessions. The monitor samples time-domain RMS×500 on a nominal 100ms timer, clamped to 0–100; the controller retains at most 50 samples. The gain was reduced by 50% from RMS×1000. RMS 0.02 now displays 10 and RMS 0.2 or higher displays 100. Thresholds use the displayed scale. Browser timers are not a real-time guarantee. If introducing RMS dBFS, define the digital reference and silence floor; do not call it physical SPL. The inherited frequency-byte average was a different metric: [the analyser API returns bytes on a 0–255 scale](https://developer.mozilla.org/en-US/docs/Web/API/AnalyserNode/getByteFrequencyData).

Listening policy should later include hysteresis, minimum activity duration, and a refractory period. The new controller retains mood/probabilistic decisions but uses new input units and time windows, so it is not numerically identical to the old detector. Test future policies with numeric traces. Device-disconnection events and post-release acoustic feedback also need further work.

## Persistence and platform scope

Persist validated settings/presets with a schema version and stable engine IDs. Do not persist Audio nodes, streams, absolute timer deadlines, or DOM state. Handle malformed/unknown versions explicitly. Replace or remove inherited `saveLoadGame.js` once the chosen approach exists.

Web staging has been repaired. Keep native project configuration durable and sync built assets into it; [Capacitor's workflow](https://capacitorjs.com/docs/basics/workflow) separates web build from native sync. Check version-specific guidance for the declared Capacitor 6 line before changes. Android is the first native validation candidate because configuration is present; iOS/Electron are deferred until a concrete target is selected.
