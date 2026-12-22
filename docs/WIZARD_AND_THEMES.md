# Startup wizard and themes

The startup wizard appears on each fresh app load. It has four short screens and a **Skip to main screen** shortcut on every screen. No sound, countdown, or microphone starts while the wizard is open. Theme previews apply immediately.

## Flow

1. **Choose a sound:** select a sound and choose Listen + timer, Listen only, or Timer, in that order. Listen + timer is the default. Changing the engine loads its recommendations until the user has edited timing values.
2. **Set the rhythm:** edit session bounds, cooldown bounds, and input threshold. Values must be finite, in range, and ordered. Back preserves edits. Use recommended settings restores the selected engine's recommendations.
3. **Make it yours:** choose a theme and review the summary.
4. **Set the overall run:** enter the total duration in seconds, initially 3600. Optionally enable rotation, set its minimum and maximum interval in seconds, and choose at least two eligible sounds. Yappy dog starts unchecked and is included only when explicitly selected. Continue opens the main screen and activates the selected mode.

Finishing applies the complete valid configuration before revealing the main screen and activating the selected mode. The shortcut uses valid entries already made. If timing entries are invalid, it uses the last valid settings and displays a notice; the shortcut remains available.

The overall countdown includes cooldowns, listening and playback. It begins when Start or Play now begins a new run, including time spent waiting for microphone permission. Adding or reducing time changes the current run deadline. Reductions that reach zero stop immediately and are shown in red. Expiry stops playback and capture immediately. Rotation chooses a different checked sound at a random interval within the selected bounds. Manual sound changes do not reset the overall deadline.

Reopening **Setup wizard** first stops playback, timers, and microphone work, then fills the wizard with the current active configuration/theme. Values are currently kept in memory; refreshing starts a fresh wizard. Versioned persistence remains a separate task.

## Initial activation

| Mode | Wizard completion / main Start action |
| --- | --- |
| Timer | Begin the first cooldown countdown immediately; first sound plays at expiry |
| Listen only | Prepare microphone input, then wait armed for activity; no initial sound |
| Listen + timer | Prepare microphone input, then listen during the first cooldown; existing activity/mood policy decides reactions |

**Play now** remains a separate immediate sound action. **Stop** cancels active and pending work. Microphone denial produces a recoverable main-screen status. Startup does not increment the sound-session count. The sensitive 0–100 input scale remains active.

## Recommended starting values

| Sound | Session seconds | Cooldown seconds | Input threshold |
| --- | --- | --- | --- |
| Yappy dog | 5–6 | 60–120 | 10 |
| Hammer | 8–15 | 30–60 | 10 |
| Drill | 12–25 | 45–90 | 10 |
| Orbital sander | 20–40 | 60–120 | 10 |

These are editable starting points, not listening-validated presets for recordings that have not been supplied. Thresholds matter in listening modes. Clips retain the [existing filename contract](SFX_ASSET_PIPELINE.md).

## Themes and layout

Fire, Earth, Forest, Ice, Light, Dark, and Terminal are available in the wizard and main screen. Palettes change background, panels, controls, text, states, and focus together. Ice and Light use light surfaces; Terminal uses a monospace font and green palette. Theme changes preserve the running session/settings.

Terminal is the default theme on a fresh load.

The compact 95%-width layout remains. Desktop timing fields share a row; setup shows one screen at a time. Narrow screens scroll naturally rather than clipping controls.

## Implementation and verification

- `setup.js`: recommendations, fresh draft state, and validated selections.
- `themes.js` / `themes.css`: theme IDs/application and palette tokens.
- `ui.js` / `index.html` / `styles.css`: navigation, validation, live preview, configuration handoff, and layout.
- `game.js`: `start(): Promise<boolean>` activates the mode without an initial sound; `play()` remains immediate.
- Serving/staging includes all new runtime files.

Tests cover startup/cancellation races, fresh recommendations, validation, theme identity/application/contrast, and actual UI event handlers with a fake DOM/controller boundary. Browser checks and integrated results are in [VERIFICATION_BASELINE.md](VERIFICATION_BASELINE.md).
