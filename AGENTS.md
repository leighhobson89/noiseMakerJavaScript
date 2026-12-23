# Sorry Neighbour! engineering instructions

## Session start and finish

1. Read `docs/PROJECT_STATUS.md`, `docs/BACKLOG.md`, `docs/LOCAL_WORKSPACE_MEMORY.md`, and the relevant design documents before changing behavior.
2. Confirm the intended checkout with `pwd` and `git status --short`. Preserve user changes.
3. Work on a complete, bounded task with acceptance criteria. A roadmap entry is not an instruction to implement the whole roadmap.
4. Record meaningful changes, actual checks, unresolved failures, and the next step in `docs/PROJECT_STATUS.md`. Update affected design documents and backlog entries.

## Product boundaries

- This is a sample-driven sound application. Leigh supplies the SFX; do not buy, download, generate, or substitute recordings unless asked.
- Preserve the four sound families: dog phrases, repeated hammer strikes, orbital sander sustain, and drill start/sustain/end. Keep trigger policy independent of sound-family behavior.
- Keep placeholder filenames stable. Update `docs/SFX_ASSET_PIPELINE.md` when an asset contract changes.
- Missing future samples must produce useful status and a recoverable state. Do not fabricate working sample packs.
- Keep the startup wizard skippable at every step. Apply validated selections before activating a mode; setup/preview alone must not start audio or capture. Preserve separate mode Start and immediate Play now actions.
- Use the shared theme tokens for UI colors/fonts and preserve the compact 95%-width layout. Theme switching must preserve the active run and configuration.
- An explicit Stop cancels playback; normal completion may play a tool's end clip. Never leave an untracked voice, timer, or microphone stream running.
- Describe microphone measurements as relative input levels unless a defined measurement/calibration model has actually been implemented and validated.

## Engineering and evidence

- Prefer small browser ES modules and existing dependencies. A framework rewrite, audio synthesis engine, or AudioWorklet needs a concrete requirement and recorded decision.
- Separate pure sequencing/validation, audio transport, capture, UI, and platform adapters as development progresses. Inject randomness and time into algorithm tests.
- Validate finite values and ranges before changing live settings. Keep sample history and audio resource use bounded.
- Handle `play()` rejection, media load errors, permission denial, and cancellation while asynchronous work is pending.
- Use semantic controls, visible focus, DOM status messages, and responsive layouts. Canvas is a visualization, not the sole status interface.
- Distinguish source findings, mocked tests, browser observations, listening review, and physical-device evidence. Do not claim one proves another.
- Do not weaken a meaningful test to hide a failure. Record a known failure separately from a regression.

## Commands and build boundaries

Read `docs/LOCAL_WORKSPACE_MEMORY.md` before running build or packaging commands. `npm test` runs Node tests; `npm run build` stages only runtime assets into `www/` and preserves `android/`. Keep that preservation and the runtime allow-list covered by tests. The inherited desktop utility still deletes sibling build output; do not run it as a routine check. Native packaging needs an installed toolchain and an existing configured native project.

Use the current package scripts and relevant tests; do not claim nonexistent lint, typecheck, CI, native, or Electron checks passed. Do not install or upgrade dependencies merely to silence an environmental warning.

## Multi-agent development

The user has requested an orchestrator/developer/tester workflow for this project. Use the role instructions in `docs/agents/` when delegating a bounded task. Delegate independent tasks when useful; a small edit does not require multiple agents.

- The orchestrator owns task selection, contracts, integration, documentation, and the final report.
- Developers own explicitly assigned files and implementation tests.
- Testers independently assess acceptance criteria and report evidence and regressions. They do not silently change production code or relax tests.
- In a shared checkout, assign non-overlapping files. Reserve integration files for one writer. Use separate worktrees when concurrent changes would overlap.
- Resolve interface changes through the orchestrator before editing another agent's files. Stop and report unexpected user edits or destructive consequences.
- Follow `docs/templates/TASK_BRIEF.md` and `docs/templates/VERIFICATION_REPORT.md`. Founder product decisions belong to Leigh; continue authorized reversible work without repetitive approval requests.
