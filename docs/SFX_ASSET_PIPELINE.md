# SFX file contract and preparation

Owner: Leigh supplies the audio. The application supplies playback and sequencing. No missing recordings were downloaded, synthesized, or represented as working sounds.

## Drop-in filenames

Use these exact paths and lowercase filenames. Create the folders when adding the recordings. Files are runtime assets, so a packaged app must be rebuilt/synced after adding or replacing them; a development browser needs a reload.

```text
resources/sounds/
  dog1.mp3 ... dog8.mp3         existing, referenced dog bank
  dog9.mp3                    existing, currently unused
  ambience1.mp3               existing, currently unused
  hammer/
    hammerStrike1_1.mp3      required
    hammerStrike1_2.mp3 ... hammerStrike1_7.mp3
    hammerStrike2_1.mp3 ... hammerStrike2_35.mp3
  orbital-sander/
    loop.mp3                  required standard complete run
    sanderVariation01.mp3 ... sanderVariation04.mp3  optional complete runs
    start.mp3, end.mp3         reserved optional filenames from the loop contract
  drill/
    drill_1.mp3               required dry drill clip
    drill_2.mp3 ... drill_5.mp3
    drillWall_1.mp3 ... drillWall_5.mp3
```

Missing required files produce a status message. Missing optional clips are skipped. The sander plays complete runs with their own fades, starting with `loop.mp3`. Despite its filename, the current standard run is not looped at the media-element level. Hammer works with `hammerStrike1_1.mp3` alone. Other listed strikes are optional. Additional filenames need a catalog update.

MP3 is the initial filename contract because the existing pack uses it. For improved loop control, keep lossless source masters outside the runtime directory and evaluate decoded WAV/other supported runtime formats during the Web Audio migration. Changing format requires updating the catalog path. Do not rename a file extension without converting its encoding.

## Preparing a usable pack

1. Record/source material with known permission to use it. Keep an asset ledger with filename, creator/source, license/permission, original filename, and edits. The repository's GPL text does not establish rights to an unrelated recording.
2. For dog/hammer, trim leading dead air and keep enough decay to sound natural. Record whether a dog clip contains one bark or a whole phrase. Avoid accidental background speech/music.
3. For tools, supply a stable run segment. Its end and beginning should meet smoothly when repeated. Listen to many repeats rather than checking only the waveform boundary.
4. Match the perceived level and background character of start, run, and end. A shutdown clip should not contain another startup. Leave transition overlap/headroom in masters for later crossfades.
5. Remove clipping, unwanted DC offset, and abrupt edits. Keep peak headroom; do not normalize every transient to maximum merely to make it louder. Final gain targets follow listening tests.
6. Export to the exact names above. Check decoding in a target browser, optional-file fallback, natural completion, rapid Stop/Play, and loop seams. A valid filename is necessary but does not establish audible quality.

## Asset ledger template

| Runtime path | Required? | Source/creator | Permission/license evidence | Duration/channels/rate | Edits/gain notes | Listening/device result |
| --- | --- | --- | --- | --- | --- | --- |
| `drill/drill_1.mp3` | Yes | Supplied recording | Pending | Stereo MP3 | First event | Not tested |

Keep catalog metadata and this guide synchronized. Future metadata may include decoded duration, trim/loop points in seconds, crossfade duration, gain offset, pack version, and clip role. Reject invalid loop ranges (`0 ≤ start < end ≤ duration`) before playback.

## Definition of an accepted pack

All required files decode, optional files fall back, the sound family is recognizable, repeated playback has no distracting seams/clicks, gains are balanced, Stop reliably silences output, and the tested browser/device is recorded. Until Leigh supplies and reviews the recordings, tool packs remain pending even though their filenames and playback behavior are wired.

## Hammer strike exports

Audacity MCP was used to import both supplied WAVs and export individual stereo MP3 selections in chronological order. The original files remain in `resources/sounds/hammer/`.

- `hammerStrike1_1.mp3` through `hammerStrike1_7.mp3` came from `hammer.wav`.
- `hammerStrike2_1.mp3` through `hammerStrike2_35.mp3` came from `hammer2.wav`.

Selection boundaries used waveform peaks and quiet intervals. Some quieter transients in the second recording may be handling sounds. Listening review remains pending. These exports retain the requested names. The app uses 31 selected exports in random phrases. The other 11 remain available for review.

## Drill and wall exports

Audacity exported `drill_1.mp3` through `drill_5.mp3` from the five events in `drillVarious.wav`, in recording order. It also exported `drillWall_1.mp3` through `drillWall_5.mp3` in the drill folder.

Each wall mix starts with one second of drill alone, adds a different section from the center of the sander recording, and leaves the final 0.7 seconds to the drill. The vibration has a 40 ms entrance and 80 ms exit. Its gain targets 1.5 times the drill RMS during contact, approximately +3.52 dB. Both layers were attenuated together for peak headroom. This is a level estimate, not a perceived loudness measurement.

The supplied `orbitalSander.mp3` contains PCM WAV data despite its extension. Its contents were read as WAV for the vibration layers. Both original recordings remain in place. Listening review is pending. The drill engine uses these ten clips in random phrases.

## Ending review

All 42 hammer exports and 10 drill exports were decoded and checked for strong signal at their final edge. Eleven hammer clips had abrupt endings. Fades of 35–55 ms and 60 ms of silence were added to `hammerStrike2_19`, `hammerStrike2_21` and `hammerStrike2_23` through `hammerStrike2_31`. The revised MP3s decode with silence in the final 20 ms. The drill clips showed no strong signal at the file edge and were left unchanged.

Pre-edit copies of the eleven files are in `/private/tmp/noise-hammer-before-fades-20261222`. The review measured waveform levels. Listening review remains pending.

The active hammer bank excludes `hammerStrike2_19`, `hammerStrike2_21` and `hammerStrike2_23` through `hammerStrike2_31`. Catalog paths reference the remaining filenames directly.

## Vibrating Drill

The source `drillVibrate/drillVibrate.flac` contains two sections separated by a quiet gap. Audacity exported `drillVibratePart1.mp3` and `drillVibratePart2.mp3` from 0.10–5.80 s and 7.35–12.62 s. The original FLAC is retained.

The Vibrating Drill option uses `drillVibrate/vibratingDrill01.mp3` through `vibratingDrill10.mp3`. Audacity speed, gain and fade effects created the variations. Versions 09 and 10 blend the two sections. All ten exports decoded with peaks below 0 dBFS. Listening review remains pending.

## Orbital sander

The supplied `orbitalSander.mp3` is actually stereo 48 kHz PCM WAV. It remains unchanged. Audacity exported the full 20.9-second recording as `loop.mp3`, with one-second fades at both ends. Four variations use the same source opening at 6–7 seconds and closing at 8–9 seconds, with the middle repeated to produce 4, 6, 9 and 12 seconds. The same one-second fades are applied to each variation without changing pitch or gain.

Playback starts with the standard, then draws complete runs without immediate repeats. Natural session completion allows the current run to finish. Stop cancels it immediately. Missing variations are skipped. Audacity re-import and waveform checks confirmed durations, similar levels and quiet edges. Listening review of repeat joins remains pending.
