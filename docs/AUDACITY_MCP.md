# Audacity MCP setup

The free, MIT-licensed [Gizmos Audacity MCP](https://github.com/gizmos-quest/gizmos-audacity-mcp) is installed locally at version 0.1.0. It controls Audacity through its official [mod-script-pipe](https://manual.audacityteam.org/man/scripting.html). This is a community server. It exposes import, selection, trim, split, fades, effects, measurement and export tools.

## Local setup

Codex's user configuration registers the stdio server as `audacity`, using `/opt/homebrew/bin/node` and the absolute path to `.tools/audacity-mcp/node_modules/@gizmos-quest/audacity-mcp/dist/main.js` in this checkout. Restart or open a new Codex session to discover the tools. The server needs access to the same local user session as Audacity.

The package's macOS process detection counts crashpad as a second Audacity instance and its version probe launches the bundle. The local [compatibility patch](../utilities/patch-audacity-mcp.cjs) restricts matching to the editor executable and reads the version from the bundle plist. It checks the package version and expected source before changing the installed copy. Reapply after reinstalling.

```sh
npm ci --prefix .tools/audacity-mcp --ignore-scripts
node utilities/patch-audacity-mcp.cjs
node .tools/audacity-mcp/node_modules/@gizmos-quest/audacity-mcp/dist/main.js doctor
```

Register after moving the checkout with `codex mcp add audacity -- /opt/homebrew/bin/node /absolute/path/to/.tools/audacity-mcp/node_modules/@gizmos-quest/audacity-mcp/dist/main.js` (remove the old registration first).

## Verification and limits

On this Mac, the patched doctor passed version, module, same-user, pipe and English command checks against Audacity 3.7.9. A real MCP handshake listed 45 tools, and `audacity_status` returned running with no tracks. No audio was edited. Update notices remain enabled, which can block scripting. The optional ffmpeg/ffprobe check failed; WAV editing does not require it. macOS window management is not qualified by the upstream project.

Use one controller per pipe. Save a new project backup before destructive edits and retain original recordings. The scripting module allows local applications to control Audacity and access files. Keep it enabled only while needed. Set a longer Codex MCP tool timeout for long effects if needed; upstream recommends 900 seconds.
