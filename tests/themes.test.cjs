const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const expectedIds = ['friendly', 'fire', 'earth', 'forest', 'ice', 'light', 'dark', 'terminal'];
const css = fs.readFileSync(path.resolve(__dirname, '..', 'themes.css'), 'utf8');

async function loadThemes(globals = {}) {
    const module = new vm.SourceTextModule(fs.readFileSync(path.resolve(__dirname, '..', 'themes.js'), 'utf8'), { context: vm.createContext(globals) });
    await module.link(() => { throw new Error('Unexpected import'); });
    await module.evaluate();
    return module.namespace;
}

function palette(themeId) {
    const block = css.match(new RegExp(`:root\\[data-theme="${themeId}"\\]\\s*\\{([^}]+)\\}`));
    assert.ok(block, `Missing ${themeId} CSS palette`);
    const tokens = Object.fromEntries(Array.from(block[1].matchAll(/--([a-z-]+):\s*([^;]+);/g), match => [match[1], match[2].trim()]));
    return { tokens, scheme: block[1].match(/color-scheme:\s*(light|dark);/)?.[1] };
}

function luminance(hex) {
    const components = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255)
        .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return components[0] * 0.2126 + components[1] * 0.7152 + components[2] * 0.0722;
}

function contrast(a, b) {
    const first = luminance(a), second = luminance(b);
    return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

test('all eight requested themes are available with immutable identities and labels', async () => {
    const { THEMES } = await loadThemes();
    assert.deepEqual(Object.keys(THEMES), expectedIds);
    assert.ok(Object.isFrozen(THEMES));
    for (const id of expectedIds) {
        assert.equal(THEMES[id].id, id);
        assert.equal(THEMES[id].label, id[0].toUpperCase() + id.slice(1));
        assert.ok(Object.isFrozen(THEMES[id]));
    }
});

test('themes can be applied to an explicit root and invalid IDs recover to Dark', async () => {
    const { applyTheme } = await loadThemes();
    const root = { dataset: { phase: 'playing' } };
    for (const id of expectedIds) {
        assert.equal(applyTheme(id, root), id);
        assert.equal(root.dataset.theme, id);
        assert.equal(root.dataset.phase, 'playing');
    }
    for (const invalid of ['unknown', '__proto__', 'constructor', undefined, null]) {
        assert.equal(applyTheme(invalid, root), 'friendly');
        assert.equal(root.dataset.theme, 'friendly');
    }
});

test('the default root is resolved lazily and module loading needs no document', async () => {
    const { applyTheme } = await loadThemes();
    assert.equal(applyTheme('fire'), 'fire');
    const root = { dataset: {} };
    const browser = await loadThemes({ document: { documentElement: root } });
    assert.equal(browser.applyTheme('ice'), 'ice');
    assert.equal(root.dataset.theme, 'ice');
    assert.equal(browser.applyTheme('missing'), 'friendly');
    assert.equal(root.dataset.theme, 'friendly');
});

test('every palette supplies the full shared token contract and an explicit scheme', () => {
    const required = ['page-bg', 'panel-bg', 'control-bg', 'control-hover', 'text', 'muted', 'border', 'control-border', 'accent', 'accent-text', 'accent-hover', 'badge-bg', 'badge-text', 'playing-bg', 'playing-text', 'error-bg', 'error-text', 'danger', 'focus', 'font'];
    for (const id of expectedIds) {
        const { tokens, scheme } = palette(id);
        assert.deepEqual(Object.keys(tokens).sort(), [...required].sort());
        assert.equal(scheme, ['ice', 'light', 'friendly'].includes(id) ? 'light' : 'dark');
    }
    assert.match(css, /:root,\s*:root\[data-theme="dark"\]/);
    assert.match(palette('terminal').tokens.font, /monospace/);
    assert.equal(new Set(expectedIds.map(id => palette(id).tokens['page-bg'])).size, 8);
});

test('palette text and status combinations meet WCAG normal-text contrast', () => {
    const textPairs = [
        ['text', 'page-bg'], ['text', 'panel-bg'], ['text', 'control-bg'], ['text', 'control-hover'],
        ['muted', 'panel-bg'], ['accent-text', 'accent'], ['accent-text', 'accent-hover'],
        ['badge-text', 'badge-bg'], ['playing-text', 'playing-bg'], ['error-text', 'error-bg'], ['danger', 'panel-bg']
    ];
    for (const id of expectedIds) {
        const { tokens } = palette(id);
        for (const [foreground, background] of textPairs) {
            const ratio = contrast(tokens[foreground], tokens[background]);
            assert.ok(ratio >= 4.5, `${id}: ${foreground}/${background} contrast ${ratio.toFixed(2)} is below 4.5`);
        }
        for (const [foreground, background] of [['focus', 'page-bg'], ['focus', 'panel-bg'], ['control-border', 'control-bg']]) {
            const ratio = contrast(tokens[foreground], tokens[background]);
            assert.ok(ratio >= 3, `${id}: ${foreground}/${background} contrast ${ratio.toFixed(2)} is below 3`);
        }
    }
});
