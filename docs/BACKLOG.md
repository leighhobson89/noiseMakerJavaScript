# Backlog

Updated 2026-12-22. Status reflects implementation, not assumed listening/device validation. IDs F01–F20 refer to the inherited findings in [CURRENT_APP_ANALYSIS.md](CURRENT_APP_ANALYSIS.md).

| ID | Priority/status | Task | Acceptance criteria / evidence |
| --- | --- | --- | --- |
| B01 | P0 Implemented | Replace pre-entry menu with live engine selection | Four named engines; switch during playback cancels old voices; during wait preserves deadline/settings; controller tests + browser checks |
| B02 | P0 Implemented | Own all playback/capture/timers and cancel pending work (F01/F02/F04/F08) | Stop/restart/late capture/source events cannot reactivate old work; tested with controlled callbacks; real hardware remains pending |
| B03 | P0 Implemented | Safe web start/build (F03/F06/F10) | Local npm start works; repeatable runtime-only staging; Android sentinel survives; CLI build failure exits nonzero |
| B04 | P1 Implemented | Validate settings atomically (F05) | Blank, non-finite, negative, out-of-range and inverted values rejected without live-state mutation |
| B05 | P1 Implemented | Placeholder sound contract and missing-file recovery (F07) | Stable required/optional paths, recoverable error, no retry spin, loop and one-shot behavior tests |
| B06 | P1 Pending Leigh | Supply hammer/sander/drill SFX | Required files supplied and ledger completed; optional start/end/variants supplied as desired |
| B07 | P1 Pending assets | Audition complete packs | Repeated loop seams, start/end transitions, clipping, levels, hard Stop accepted on named browser/device |
| B08 | P1 Implemented foundation; tuning pending | Relative measurement and bounded fixed-time input (F09/F11/F12) | RMS×500 capped at 100 (50% reduced gain), 100ms polling, ≤50 history samples, controller-owned mood; real-device/self-trigger testing pending |
| B09 | P1 Open | Dog phrase algorithm | Seeded bag/weights, phrase lengths/rests, repeat avoidance and session bounds; listening comparison |
| B10 | P1 Implemented; listening pending | Hammer work/rest algorithm | 42 strike bank, random 2–7 strike phrases, bounded gaps and rests, repeat avoidance; automated sequencing checks and listening review |
| B11 | P1 Open | Web Audio loop transport | Buffer cache, loop points, short joins/crossfades, master gain; render and device evidence, no orphan sources |
| B12 | P2 Open | Input policy tuning | Hysteresis/minimum sustained activity/refractory period, device traces, feedback suppression after release; quiet/loud/intermittent traces tested |
| B13 | P2 Open | Settings/preset persistence | Schema versions, corrupt/unknown input recovery, round trips; persist data only; replace or remove legacy save/load |
| B14 | P2 Partial | Localization strategy (F15/F16) | Safe named substitutions/text nodes, fallback keys/languages, visible UI coverage; no eval in active path |
| B15 | P2 Partial | Accessibility and visualization (F17) | DOM status/labels/responsive layout implemented; screen reader audit and richer trend history pending |
| B16 | P2 Open | Durable native packaging (F20) | Choose app identity; establish installed Capacitor toolchain and native project; physical Android tests; no delete/recreate build cycle |
| B17 | P2 Open | Desktop packaging decision | Select supported target; replace CWD-dependent sibling build utility if Electron remains desired |
| B18 | P2 Open | Dependency/legacy cleanup | Reconcile unused packages and legacy localization/saveLoad/Capacitor files deliberately; clean install validation; do not infer incompatible peers from major numbers |
| B19 | P2 Open | CI and stability | Run tests/build on clean install; long-run memory/voice counts, interruptions, real autoplay/codec validation |
| B20 | P1 Implemented | Startup wizard and mode-aware start | Three screens, skip at every step, editable recommendations, validation/back preservation, configuration applied before timer/listening starts |
| B21 | P2 Implemented | Seven switchable themes | Fire/Earth/Forest/Ice/Light/Dark/Terminal preview in wizard and selection in main app; preserve active run and compact layout |

Recommended next vertical slice: Leigh supplies a minimal drill or sander loop using the documented filename; run pack listening checks and decide whether ordinary HTML looping is acceptable before building a more sophisticated transport.
