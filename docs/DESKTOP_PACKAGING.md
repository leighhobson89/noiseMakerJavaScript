# macOS desktop app

The Electron app serves the staged web assets on an ephemeral loopback port. The renderer runs with sandboxing and context isolation enabled, with Node integration disabled. Navigation and permission requests are restricted to the app origin. Microphone access is requested when a listening mode starts.

## Build

1. Install dependencies with `npm ci`.
2. Run `npm run desktop:package` on macOS. The output is under `desktop-release/Sorry Neighbour!-darwin-<arch>/Sorry Neighbour!.app`.
3. Copy the app bundle to the Desktop or Applications folder.

`npm run desktop:dev` builds the web assets and opens the development window. Packaging refuses to overwrite an existing output. Move the previous generated output aside before rebuilding.

The packager downloads the matching Electron ZIP if needed. Set `ELECTRON_ZIP_DIR` to a directory containing the matching official ZIP for an offline build.

The local build uses an ad-hoc signature with hardened runtime disabled. It is intended for this Mac. Public distribution needs a Developer ID signature, hardened runtime, notarization and separate testing. Rebuild and recopy the app after source changes.

## Verification

The Apple Silicon bundle was signed and passed `codesign --verify --deep --strict`. The packaged server returned the main page, JavaScript and sander MP3 successfully. The Desktop window displayed the startup wizard. Microphone capture and audio playback still require physical-device testing.
