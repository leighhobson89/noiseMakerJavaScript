const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const { build, RUNTIME_FILES } = require('../build.js');

test('repeatable staging includes runtime assets and preserves Android while excluding docs/tests', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'noise-build-'));
    try {
        for (const file of RUNTIME_FILES) await fs.writeFile(path.join(root, file), file);
        for (const dir of ['resources/sounds', 'android', 'docs', 'tests']) await fs.mkdir(path.join(root, dir), { recursive: true });
        await fs.writeFile(path.join(root, 'resources/sounds/dog1.mp3'), 'fixture, not real audio');
        await fs.writeFile(path.join(root, 'android/keep.txt'), 'native customizations');
        await build(root);
        await fs.writeFile(path.join(root, 'www/stale.txt'), 'stale');
        await build(root);
        assert.equal(await fs.readFile(path.join(root, 'android/keep.txt'), 'utf8'), 'native customizations');
        assert.equal(await fs.readFile(path.join(root, 'www/resources/sounds/dog1.mp3'), 'utf8'), 'fixture, not real audio');
        for (const excluded of ['docs', 'tests', 'android', 'stale.txt']) await assert.rejects(fs.stat(path.join(root, 'www', excluded)), { code: 'ENOENT' });
    } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('missing runtime assets fail the build and CLI exits nonzero', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'noise-build-failure-'));
    try {
        await assert.rejects(build(root), { code: 'ENOENT' });
        await fs.copyFile(path.join(__dirname, '../build.js'), path.join(root, 'build.js'));
        const result = spawnSync(process.execPath, [path.join(root, 'build.js')], { encoding: 'utf8' });
        assert.equal(result.status, 1);
        assert.match(result.stderr, /Build failed/);
    } finally { await fs.rm(root, { recursive: true, force: true }); }
});
