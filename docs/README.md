# Sorry Neighbour! documentation

Workspace: `/Users/leigh/noiseGenerator`.

Created on 2026-12-22 after reviewing the application source, build paths,
sound assets, and runtime behavior. The inherited audit and current implementation
are documented separately.

The product direction is a sample-driven sound application with four sound
families: dog phrases, repeated hammer strikes, orbital sander loops, and drill
start/loop/end playback. Leigh will supply the SFX. Placeholder asset paths are
wired into the application so those files can be added later. Sound selection
is integrated into the main screen and can change during use.

## Start here

| Document | Purpose |
| --- | --- |
| [Project status](PROJECT_STATUS.md) | What exists now, verification, remaining work |
| [Original app analysis](CURRENT_APP_ANALYSIS.md) | Feature inventory, strengths, source-backed weaknesses, media inventory |
| [Development plan](DEVELOPMENT_PLAN.md) | Ordered implementation phases and acceptance gates |
| [Backlog](BACKLOG.md) | Prioritized work and current completion status |
| [Architecture](ARCHITECTURE.md) | Current module ownership and target transport/preset design |
| [Sound engine specification](SOUND_ENGINE_SPEC.md) | Dog/hammer sequencing and sustained tool behavior |
| [Startup wizard and themes](WIZARD_AND_THEMES.md) | Three-step setup, recommendations, shortcuts, automatic activation, seven palettes |
| [SFX filenames and preparation](SFX_ASSET_PIPELINE.md) | Exact drop-in files Leigh can supply |
| [Audacity MCP setup](AUDACITY_MCP.md) | Local installation, verification and macOS compatibility patch |
| [SFX links to review](SFX_SOURCES.md) | Researched recording candidates; no files acquired |
| [Verification record](VERIFICATION_BASELINE.md) | Historical probes, current checks, evidence limits |
| [Test strategy](TEST_STRATEGY.md) | Automated, browser, listening, and device checks |
| [Decisions](DECISIONS.md) | Product/engineering choices and consequences |
| [Local workspace memory](LOCAL_WORKSPACE_MEMORY.md) | Checkout, commands, environment, packaging boundaries |

## Run locally

```sh
npm start
# Open http://127.0.0.1:8765
npm test
npm run build
```

The web app/server/build and tests use built-in Node/browser APIs. Existing native dependencies still need a verified installation before native packaging. The inherited desktop utility is not a verified build path.

## Multi-agent workflow

Root [AGENTS.md](../AGENTS.md) provides project instructions. Roles: [orchestrator](agents/ORCHESTRATOR.md), [developer](agents/DEVELOPER.md), [tester](agents/TESTER.md). Use the [task brief](templates/TASK_BRIEF.md) and [verification report](templates/VERIFICATION_REPORT.md) for substantive work. The verification record lists actual agent contributions in this session.
