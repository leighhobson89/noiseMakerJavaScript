## Product name

The product is now called Sorry Neighbour! across the web, Android and iOS projects. Existing installed app identifiers remain stable for upgrades.

## Web localization

Added English, Spanish, German, French and Portuguese selection to setup and the dashboard. Language preferences persist in local storage when available. Web build and 109 Node tests passed. Chrome displayed the setup translations in all five languages. Browser-provided error details and native speaker review remain open. See [web localization](WEB_LOCALIZATION.md).

## Cartoon appearance

Added an optional Cartoon theme to the web and Android apps. It uses a mascot banner, illustrated sound selectors and rounded controls. Theme switching preserves the current run. Android 1.1 is signed and packaged in the Android output folder. Web build and 107 Node tests passed. Chrome rendered the artwork, and the Android emulator launched the release and displayed the theme and sound cards. Physical devices remain unverified.

# Project status

The approved cartoon artwork is now the web favicon and Android launcher icon. See [icon assets](APP_ICONS.md). Web tests and build and the Android debug build and unit tests passed.

Updated: 2026-12-22. Working tree changes are not committed or published.

## Current delivery

The inherited dog-sound prototype has been analyzed and the main app restructured around a live four-engine selector. Documentation records the original baseline separately from the new implementation. Leigh supplies future SFX using the filename contract.

Implemented in this session:

- Integrated sound selector, responsive main screen, DOM status/validation, and independent trigger mode selection.
- Three-step startup wizard with Skip at every step, editable engine recommendations, validation, Back, review, and mode activation on completion.
- Fire, Earth, Forest, Ice, Light, Dark, and Terminal themes with wizard preview and main-screen switching.
- Compact layout using 95% of screen width; current 1280×720 viewport fits Timer and Listen controls without vertical scrolling.
- Separate sound catalog/player, session controller, fixed-time input monitor, and pure settings/mood helpers.
- Random nonoverlapping dog/hammer one-shots; optional start → tool loop → optional end; stable future file paths; missing-media recovery.
- Cancellation of player voices/timers and pending/live capture; explicit stopped state; stop on hidden/page exit.
- Atomic finite/range validation; relative RMS input scale and bounded history; no startup microphone/motion request.
- Built-in localhost server and repeatable runtime-only build that preserves native directories and reports failures.
- Automated player/input/controller/build verification and a role-based multi-agent workflow.

## Verification

`npm test`: 89 passed, 0 failed. `npm run build` and `git diff --check` passed. Browser checks cover the wizard, recommendation/validation flow, custom settings and timer activation, all seven theme previews, main-screen theme handoff, and layout. All desktop wizard steps and main Timer/Listen layouts fit at 1280×720; 390px views have no horizontal overflow. Historical and current evidence is in [VERIFICATION_BASELINE.md](VERIFICATION_BASELINE.md). Real microphone approval/device behavior, actual tool recordings, listening quality, native packaging, and long-run performance remain unverified.

## Remaining work

Leigh's hammer/drill/sander recordings are pending. The initial HTML media transport does not guarantee seamless loop joins. Dog phrase grouping, Web Audio transitions/master gain, detector tuning, settings persistence, localization, richer graphs, CI, and physical native validation remain in the backlog.

The new session counter includes manual starts. Input now uses RMS×500 capped at 100, reducing the previous RMS×1000 gain by 50% (before clipping). Thresholds use that displayed scale; the original dB-labelled number should not be reused. Engine switches during playback restart the session; during cooldown they preserve the wait. These are deliberate changes, not exact old algorithm parity.

Microphone sensitivity was reduced by 50% in the relative input scale. Physical-device calibration remains unverified.

The free Gizmos Audacity MCP is installed and registered with Codex. The macOS compatibility patch and lockfile are included. Live status returned 45 tools and a running Audacity 3.7.9 with no tracks. See [Audacity MCP setup](AUDACITY_MCP.md). No recordings were edited.

## Hammer exports

Audacity MCP exported seven selections from hammer.wav and 35 from hammer2.wav as named MP3s. Both source hashes matched their originals. Quiet transients and audible cut boundaries need listening review. The runtime catalog uses 31 selected exports in random strike phrases with varied gaps, rests and volume. Listening review remains pending.

## Drill exports

Five drill events and five drill wall mixes were exported to the drill folder. Wall mixes use one second of drill before the vibration layer, a 1.5× RMS vibration target during contact, and a drill-only ending. Listening review remains pending. See [SFX preparation](SFX_ASSET_PIPELINE.md).

The drill player now sequences all ten dry and wall clips in groups of 1–3, with varied gaps and rests. Natural session completion lets the current clip finish. Explicit Stop cancels it immediately. Automated checks passed 92 tests and listening review remains pending.

All 52 drill and hammer exports were checked for abrupt endings. Eleven hammer clips received short fades. Final decoded tails are silent. Listening review remains pending.

Hammer playback now varies its strike tempo between 1.5 and 3 hits per second using start-to-start timing. The recordings retain their natural pitch.

The hammer playlist excludes 11 cuts with abrupt decays or late transients. The default input threshold is now 25 in the wizard and main settings.

The startup wizard and main app now default to Hammer. Sound options appear as Hammer, Drill, Orbital sander, and Yappy dog.

Vibrating Drill is available in the sound selector and wizard. Audacity produced two source excerpts and ten variations using speed, gain and fades. All variations decode successfully. Listening review remains pending.

Listen + timer is now the default trigger mode. Wizard and main-screen options appear in the order Listen + timer, Listen only, Timer. All 95 automated tests, the web build and `git diff --check` passed. Microphone permission is still requested only when the mode is activated.

## Orbital sander runs

Audacity exported the standard run and four 4, 6, 9 and 12 second variations from the supplied recording. The variations share one-second opening and closing sections with matching fades. The original is unchanged. The player starts with the standard and cycles through the complete runs, skipping missing variations. Natural completion lets the current run finish; Stop cancels immediately.

All 95 automated tests and the web build passed. Audacity re-imported all five MP3s. Waveform checks found consistent levels across variations and quiet edges. Listening review of the joins remains pending. See [SFX preparation](SFX_ASSET_PIPELINE.md) for the asset contract.

## Overall run duration and sound rotation

The fourth setup screen sets the overall duration in seconds, defaulting to 3600. Optional rotation selects a different checked sound at a random interval between the configured bounds. The main screen shows the run countdown and four adjustment buttons. Reductions that reach zero stop immediately and turn red.

The run clock includes playback, cooldown and permission waiting. Expiry cancels voices, timers and microphone capture. Manual sound changes retain the deadline. All 104 automated tests, the web build and `git diff --check` pass. Controller and simulated UI tests cover expiry, adjustments, rotation, invalid settings and pending capture cancellation. Browser layout and physical microphone behavior remain unverified for this feature.

Fresh setup now defaults to Terminal. Yappy dog is excluded from the default rotation selection and can be explicitly enabled.

## macOS desktop packaging

Electron and Electron Packager are installed. The Apple Silicon app is packaged under `desktop-release/` and copied to `/Users/leigh/Desktop/Noise Generator.app`. The corrected ad-hoc signature verifies, packaged HTTP asset checks pass, and the Desktop window displays the wizard. Microphone capture and playback remain untested on physical devices. See [desktop packaging](DESKTOP_PACKAGING.md).

## Next task

Review the researched SFX candidates, then supply and audition one minimal tool pack. Use its actual recordings to decide the next audio transport improvement. No candidate audio has been downloaded or licensed for the project.


## Blender Granada asset revision (2026-12-23)

Blender MCP is installed and registered; its live scene query and Python
execution were exercised. A floating sphere scene and PNG are saved under
`Blender Projects/blenderTest/`.

Ten Ford Granada Mk3/Scorpio reference PNGs (eight exterior, two interior)
and source/license metadata are under
`Blender Projects/resources/images/granadaScorpio/`. Original Ford brochures
and extracted saloon drawings were added in its `schema/` subfolder.

The light blue four-door Ghia 24V model was rebuilt after Leigh's likeness
review, using Ford's 1991 dimensional drawings and the supplied styling
screenshot. The previous blend/script are archived. Revised body, roof,
axles, headlamps, three-tier rear clusters, 16-inch five-spoke/five-lug
wheels, RS bumpers/skirts and attached spoiler are saved under
`Blender Projects/fordGranada/`.

Actual evidence: Blender background builds, evaluated geometry measurements
and five Cycles renders. Measured dimensions are approximately 4743.7 x
1760 x 1440 mm; wheelbase 2761 mm; tracks 1477/1500 mm; mirrors 1963 mm.
The length is within 1 mm of the selected factory target. Lens dimensions
are drawing estimates, not certified physical-part measurements.
Independent review identified and guided fixes for earlier surface defects.
See that folder's README, dimensions.json and VERIFICATION_REPORT.md.

Blender reports a USD cache-line warning, material API deprecation warning
and a sandbox thumbnail-cache write error; model and image outputs save.
No sound application tests/builds ran for this asset work.
Next step: Leigh reviews the updated exterior from the five rendered views.


### Granada contour refinement

Leigh requested a further side-drawing review to address the boxy surfaces.
Revision 3 adds curved door/shoulder sections, arch bulges, a rounder roof
crown, bowed glazing, a curved C-pillar transition, circular bumper sweeps
with welded returns, rising rear quarter undersides, rounded sills and
broader curved spoiler supports. Independent rendered-view review passed
the major contour defects. Minor lamp-wrap texture and seam stylization
remains. Final evaluated dimensions are 4743.71 x 1760 x 1440 mm with a
2761 mm wheelbase. Five current Cycles views and the saved model are under
`Blender Projects/fordGranada/`. The earlier scripts/model are archived.
