# Sound-family behavior

Product direction supplied by Leigh on 2026-12-22: Leigh finds/provides the SFX. Dogs need randomized strings of barks; hammering needs discrete repeated strikes; orbital sanders and drills primarily need sustained loops, with start/end clips where useful. Sample-driven playback is the default. Synthesis and generated/purchased recordings are outside the current request.

## Shared contract

Each engine has a stable ID, label, playback kind, required/optional clip slots, and parameters. Trigger mode chooses *when* a session starts; engine logic chooses *how* it sounds. The same engine supports manual, timer, and listening policies independently of sound selection.

| Engine ID | Playback model | Minimum supplied asset | Optional assets |
| --- | --- | --- | --- |
| `yappyDog` | Random, nonoverlapping one-shots with short gaps | Existing dog bank | Future alternate dog packs |
| `hammer` | Random groups of 2–7 strikes with rests | `hammer/hammerStrike1_1.mp3` | Remaining 30 selected strikes |
| `orbitalSander` | Optional start → running loop → optional end | `orbital-sander/loop.mp3` | `start.mp3`, `end.mp3` |
| `vibratingDrill` | Random phrases of ten vibrating drill variations | `drillVibrate/vibratingDrill01.mp3` | `vibratingDrill02.mp3`–`vibratingDrill10.mp3` |
| `drill` | Random phrases of complete drill and wall recordings | `drill/drill_1.mp3` | Remaining nine clips |

All paths are below `resources/sounds/`. See [SFX_ASSET_PIPELINE.md](SFX_ASSET_PIPELINE.md) for exact filenames.

The initial player starts promptly, tracks all of its audio objects, avoids immediate repeats where alternatives exist, and cancels its own scheduled work on Stop. Optional files may be absent. Required-file failure must be visible and must not cause an endless retry cycle. The initial player's event-based transitions need listening review and are not guaranteed seamless.

## Dog phrases

Current scaffold: choose a bark from the available bank, wait for it to finish, then add a randomized bounded gap. Avoid selecting the same clip twice in succession when another remains. Respect session cancellation at every stage. This replaces the inherited fixed one-second overlap.

Future algorithm: a finite phrase contains a bounded number of barks, followed by a longer phrase rest. Use a seeded shuffled bag or weighted choice with immediate-repeat exclusion. Keep phrase-duration and density limits independent. Optional variation in gain or playback rate must be small, explicit, disabled by default, and accepted by listening review; excessive rate changes can undermine realism.

Acceptance: identical seed/config produces identical event choices; events stay inside configured bounds; no unintended voice overlap; no callback after cancellation can start another bark. Do not promise one-bark clips: existing dog MP3s may contain several audible events and need auditioning.

## Hammer strikes

The player draws from 31 selected strikes without repeating a recording until the bank is exhausted. It avoids immediate repeats when the bank refills. The 11 cuts with abrupt decays or late transients are excluded from the catalog. Each phrase contains 2–7 strikes. The tempo varies between 1.5 and 3 strikes per second, with small changes between strikes and a slower beat at phrase boundaries. The player measures spacing from playback start and waits for the remaining interval after the clip ends. Each strike uses 82–100% playback volume. Browser delays or a long clip can make the actual rate slower.

Missing optional files are skipped for the current session. The first supplied strike is required. Stop cancels the active voice and pending gap. Clip selection, phrase lengths, timing and volume use the injected random source for repeatable tests.

Listening review remains pending, particularly for quieter selections and the resulting cadence.

## Orbital sander

Start clip is optional. A running loop should sustain for most of a session with little sequencing randomness. Natural completion stops the loop and may play an end clip. Hard Stop cancels immediately. An engine with only a loop must remain useful.

Future parameters: work duration, rest duration, optional idle/loaded loops, transition window. Add idle/load variation only after Leigh supplies matching assets and a listening comparison demonstrates value. Do not chop continuous running audio into dog-like one-second events.

Acceptance: sustained playback repeats until completion/cancel, no duplicated loop voices, absent start/end clips fall back predictably, and repeated start/stop creates no lingering audio.

## Drill

The player uses `drill_1.mp3` through `drill_5.mp3` and `drillWall_1.mp3` through `drillWall_5.mp3`. Each recording contains its own start and finish. The wall clips include the vibration layer.

The player draws each clip once before refilling its random selection. It groups 1–3 clips with gaps of 250–500 or 500–800 ms, followed by rests of 800–1800 ms. Playback volume varies between 82% and 100%. A normal session ending lets the current clip finish. Stop cancels playback immediately.

The first dry clip is required. Missing alternatives are skipped for the current session. Listening review remains pending.

## Proposed tuning and measurements

Choose initial gap ranges in the catalog and expose them in future presets after auditioning. No supplied assets yet establish a realistic tool speed or perceptual loudness target. Candidate engineering targets for a later release are Stop-to-silence within 100 ms, bounded history/voice counts over a 30-minute run, and output without clipping. These are proposed acceptance budgets, not measured achievements; revise them against target-device evidence.
