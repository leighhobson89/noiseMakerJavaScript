# Local workspace memory

Last verified: 2026-12-22.

- Delivery workspace: `/Users/leigh/noiseGenerator`. Documentation belongs in its `docs/` folder; project-wide agent instructions are in root `AGENTS.md`.
- Baseline source commit for the inherited audit: `ae876786859b7e342ca46eda9ba28dada4fba725`.
- This session began with a clean Git status. No separate documentation repository was initialized; the documentation lives alongside the application as requested.
- Node observed: `v26.0.0`; npm: `11.12.1`; macOS `afinfo` was available. The local installation initially lacked seven declared packages. No dependency installation or upgrade was performed.
- Built-in Node APIs now provide local serving/build staging. `npm start` serves the app on `127.0.0.1:8765`; `PORT` can select another local port. Server access is limited to runtime assets.
- `npm test` runs dependency-free Node tests. `npm run build` now stages an allow-listed app into ignored `www/` and does not touch `android/`.
- The old build's destructive behavior is recorded in the baseline audit. It has been replaced; do not reinstate Android deletion or put `cap add` into every build.
- Native setup remains unverified. `build:android` now expects an existing configured native project and installed Capacitor dependencies; create/setup that project once as a deliberate platform task, then sync it.
- The inherited `utilities/create_electron_build.py` still deletes sibling build output and depends on CWD/sibling files. It was not executed. Do not use it as a routine validation command.
- `localization.js`, `localization.json`, `saveLoadGame.js`, and checked-in `capacitor.js` remain legacy material outside the active app graph. They are excluded from web staging. Git retains the original application for reference.
- Do not treat `www/`, local node_modules, or a successful source parse as proof of a clean dependency install or native release.
- User decisions: supply own SFX; use discrete dog/hammer playback and sustained tools; keep engine choice integrated into the main app and switchable during use; use orchestrator/developer/tester collaboration.
- Startup now shows a three-step skippable wizard. Finish/Skip activates Timer/Listen/Combined with selected settings; main Start activates the mode and Play now remains immediate. Themes are previewable in setup and switchable in the main header. Fresh loads currently reset setup/theme rather than restoring saved preferences.

- Audacity MCP is registered in Codex user config. Reinstall and patch instructions are in [AUDACITY_MCP.md](AUDACITY_MCP.md).
