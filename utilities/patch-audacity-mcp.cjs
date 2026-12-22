// Local macOS compatibility fixes for @gizmos-quest/audacity-mcp 0.1.0.
// Keep the upstream process and version guards, excluding crashpad and reading
// the bundle version without launching a second Audacity instance.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../.tools/audacity-mcp/node_modules/@gizmos-quest/audacity-mcp');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
if (pkg.version !== '0.1.0') throw new Error('Review the patch for this MCP version first.');
if (process.platform !== 'darwin') throw new Error('This patch is for macOS only.');
const file = path.join(root, 'dist/app-process.js');
let source = fs.readFileSync(file, 'utf8');
const changes = [
  [String.raw`/(?:^|\/)audacity(?:$|\.app\/)|Audacity\.app\/Contents\/MacOS\/(?:Wrapper|Audacity)$/i`,
   String.raw`/(?:^|\/)audacity$|Audacity\.app\/Contents\/MacOS\/(?:Wrapper|Audacity)$/i`],
  ["    const output = await capture(file, ['--version']);",
   "    const output = process.platform === 'darwin'\n        ? await capture('/usr/libexec/PlistBuddy', ['-c', 'Print CFBundleShortVersionString', resolve(file, '..', '..', 'Info.plist')])\n        : await capture(file, ['--version']);"]
];
for (const [before, after] of changes) {
  if (source.includes(after)) continue;
  if (source.split(before).length !== 2) throw new Error('Unexpected upstream source; patch not applied.');
  source = source.replace(before, after);
}
fs.writeFileSync(file, source);
console.log('Audacity MCP macOS checks patched.');
