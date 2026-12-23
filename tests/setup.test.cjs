const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

async function loadSetup() {
    const context = vm.createContext({});
    const modules = new Map();
    function load(filename) {
        if (!modules.has(filename)) modules.set(filename, new vm.SourceTextModule(fs.readFileSync(filename, 'utf8'), { context, identifier: filename }));
        return modules.get(filename);
    }
    const module = load(path.resolve(__dirname, '..', 'setup.js'));
    await module.link((specifier, referrer) => load(path.resolve(path.dirname(referrer.identifier), specifier)));
    await module.evaluate();
    return module.namespace;
}

test('setup has four ordered steps and a fresh initial draft', async () => {
    const setup = await loadSetup();
    assert.deepEqual(Array.from(setup.SETUP_STEPS, step => step.id), ['sound', 'rhythm', 'appearance', 'run']);
    assert.ok(Object.isFrozen(setup.SETUP_STEPS));
    for (const step of setup.SETUP_STEPS) {
        assert.ok(Object.isFrozen(step));
        assert.ok(step.title && step.description);
    }
    const first = setup.createSetupDraft(), second = setup.createSetupDraft();
    assert.equal(first.step, 0);
    assert.equal(first.engineId, 'hammer');
    assert.equal(first.mode, 'combined');
    assert.equal(first.themeId, 'friendly');
    assert.equal(first.runPlan.engineIds.includes('yappyDog'), false);
    assert.equal(first.runPlan.engineIds.length, 4);
    assert.notEqual(first, second);
    assert.notEqual(first.settings, second.settings);
    first.settings.threshold = 88;
    first.step = 2;
    assert.equal(second.settings.threshold, 25);
    assert.equal(second.step, 0);
});

test('each engine receives valid independent timing recommendations', async () => {
    const setup = await loadSetup();
    const recommendations = {
        yappyDog: [5, 6, 60, 120], hammer: [8, 15, 30, 60],
        drill: [12, 25, 45, 90], vibratingDrill: [12, 25, 45, 90], orbitalSander: [20, 40, 60, 120]
    };
    for (const [engineId, expected] of Object.entries(recommendations)) {
        const settings = setup.getRecommendedSettings(engineId);
        assert.deepEqual([settings.minSessionSec, settings.maxSessionSec, settings.minWaitSec, settings.maxWaitSec], expected);
        assert.equal(settings.threshold, 25);
        assert.equal(setup.validateSetupSelection({ engineId, mode: 'timer', themeId: 'dark', settings }).valid, true);
        settings.minSessionSec = 300;
        assert.equal(setup.getRecommendedSettings(engineId).minSessionSec, expected[0]);
    }
    for (const invalid of ['missing', '__proto__', 'constructor', undefined, null]) {
        const fallback = setup.getRecommendedSettings(invalid);
        assert.equal(fallback.minSessionSec, 8);
        assert.equal(fallback.maxSessionSec, 15);
        assert.equal(fallback.minWaitSec, 30);
        assert.equal(fallback.maxWaitSec, 60);
    }
});

test('setup validates every trigger/theme and normalizes numeric settings without aliasing', async () => {
    const setup = await loadSetup();
    for (const mode of ['timer', 'listen', 'combined']) {
        for (const themeId of ['fire', 'earth', 'forest', 'ice', 'light', 'dark', 'terminal', 'friendly']) {
            const selection = setup.createSetupDraft();
            selection.mode = mode;
            selection.themeId = themeId;
            selection.settings.minSessionSec = ' 5.5 ';
            const result = setup.validateSetupSelection(selection);
            assert.equal(result.valid, true);
            assert.equal(Object.keys(result.errors).length, 0);
            assert.equal(result.settings.minSessionSec, 5.5);
            assert.notEqual(result.settings, selection.settings);
            result.settings.threshold = 99;
            assert.equal(selection.settings.threshold, 25);
        }
    }
});

test('invalid registry selections and settings report actionable errors together', async () => {
    const setup = await loadSetup();
    const selection = setup.createSetupDraft();
    selection.engineId = '__proto__'; selection.mode = 'automatic'; selection.themeId = 'constructor';
    selection.settings.minSessionSec = '';
    selection.settings.minWaitSec = 90; selection.settings.maxWaitSec = 30;
    selection.settings.threshold = Infinity;
    const result = setup.validateSetupSelection(selection);
    assert.equal(result.valid, false);
    for (const key of ['engineId', 'mode', 'themeId', 'minSessionSec', 'minWaitSec', 'maxWaitSec', 'threshold']) assert.ok(result.errors[key]);
    assert.equal(selection.settings.minSessionSec, '');
    for (const empty of [undefined, null, {}]) {
        const invalid = setup.validateSetupSelection(empty);
        assert.equal(invalid.valid, false);
        assert.ok(invalid.errors.engineId && invalid.errors.mode && invalid.errors.themeId && invalid.errors.threshold);
    }
});
