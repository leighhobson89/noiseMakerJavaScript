const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('web favicon links point to valid PNG and ICO assets', () => {
    const root = path.join(__dirname, '..');
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    for (const name of ['favicon.png', 'favicon.ico']) {
        assert.ok(html.includes('resources/images/' + name));
    }
    const png = fs.readFileSync(path.join(root, 'resources/images/favicon.png'));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), 64);
    assert.equal(png.readUInt32BE(20), 64);
    const ico = fs.readFileSync(path.join(root, 'resources/images/favicon.ico'));
    assert.equal(ico.readUInt16LE(2), 1);
    assert.equal(ico.readUInt16LE(4), 3);
});
