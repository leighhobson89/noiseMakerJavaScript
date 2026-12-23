const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

test('web translations cover every supported language and preserve values', async () => {
    const context = vm.createContext({});
    const load = name => new vm.SourceTextModule(fs.readFileSync(path.join(__dirname, '..', name), 'utf8'), { context });
    const module = load('webI18n.js');
    await module.link(() => load('translations.js'));
    await module.evaluate();
    const { tr, translateMessage, validLanguage, LANGUAGES } = module.namespace;
    assert.equal(validLanguage('unknown'), 'en');
    for (const language of LANGUAGES) {
        assert.ok(tr('Language', language));
        assert.ok(tr('Step {n} of {total}', language, { n: 2, total: 4 }).includes('2'));
        assert.ok(translateMessage('Enter a number from 0.1 to 3600.', language).includes('3600'));
        assert.ok(!translateMessage('Playing Hammer.', language).includes('{'));
        if (language !== 'en') assert.notEqual(tr('Choose a sound', language), 'Choose a sound');
    }
});
