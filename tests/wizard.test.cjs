const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const plain = value => JSON.parse(JSON.stringify(value));
const flush = () => new Promise(setImmediate);
const timingFields = ['minSessionSec', 'maxSessionSec', 'minWaitSec', 'maxWaitSec', 'threshold'];

// This deliberately models only the DOM operations used by the real UI module.
// Browser rendering, focus visibility, media permissions and native behavior are
// covered separately; no real sound or microphone APIs exist in this harness.
function createDocument() {
    const byId = new Map(), all = [], listeners = new Map();
    const document = {
        hidden: false,
        activeElement: null,
        getElementById: id => byId.get(id) || null,
        addEventListener(type, callback) {
            if (!listeners.has(type)) listeners.set(type, []);
            listeners.get(type).push(callback);
        },
        dispatch(type) { for (const callback of listeners.get(type) || []) callback({ type }); },
        querySelectorAll(selector) {
            if (selector === '[data-i18n]') return all.filter(node => node.dataset.i18n);
            if (selector === '[data-i18n-aria]') return all.filter(node => node.dataset.i18nAria);
            assert.equal(selector, 'input[name="setupTheme"]', 'Expand the fake only for an actual UI need.');
            return all.filter(node => node.tagName === 'INPUT' && node.name === 'setupTheme');
        }
    };
    class Element {
        constructor(tagName) {
            this.tagName = tagName.toUpperCase();
            this.children = [];
            this.parentElement = null;
            this.attributes = new Map();
            this.listeners = new Map();
            this.dataset = {};
            this.hidden = false;
            this.disabled = false;
            this.checked = false;
            this.textContent = '';
            this.name = '';
            this.type = '';
            this._value = '';
            const classes = new Set();
            this.classList = {
                add: name => classes.add(name),
                remove: name => classes.delete(name),
                toggle(name, force) {
                    const present = force === undefined ? !classes.has(name) : force;
                    if (present) classes.add(name); else classes.delete(name);
                    return present;
                },
                contains: name => classes.has(name)
            };
            all.push(this);
        }
        set id(value) {
            if (this._id) byId.delete(this._id);
            this._id = String(value);
            byId.set(this._id, this);
        }
        get id() { return this._id || ''; }
        set value(value) { this._value = String(value); }
        get value() { return this._value; }
        setAttribute(name, value) {
            this.attributes.set(name, String(value));
            if (name === 'id') this.id = value;
            else if (['name', 'type', 'value'].includes(name)) this[name] = value;
            else if (name === 'hidden' || name === 'disabled' || name === 'checked') this[name] = true;
            else if (name.startsWith('data-')) this.dataset[name.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(value);
        }
        getAttribute(name) { return this.attributes.get(name) ?? null; }
        removeAttribute(name) { this.attributes.delete(name); }
        appendChild(child) {
            child.parentElement = this;
            this.children.push(child);
            if (this.tagName === 'SELECT' && this.children.length === 1) this.value = child.value;
            return child;
        }
        addEventListener(type, callback) {
            if (!this.listeners.has(type)) this.listeners.set(type, []);
            this.listeners.get(type).push(callback);
        }
        dispatch(type) {
            const event = { type, target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
            for (const callback of this.listeners.get(type) || []) callback(event);
            return event;
        }
        click() {
            if (this.disabled) return;
            const event = this.dispatch('click');
            if (this.tagName === 'BUTTON' && this.type === 'submit' && !event.defaultPrevented) {
                let form = this.parentElement;
                while (form && form.tagName !== 'FORM') form = form.parentElement;
                if (form) form.dispatch('submit');
            }
        }
        focus() { document.activeElement = this; }
    }
    document.createElement = tagName => new Element(tagName);
    const voidTags = new Set(['AREA', 'BASE', 'BR', 'COL', 'EMBED', 'HR', 'IMG', 'INPUT', 'LINK', 'META', 'PARAM', 'SOURCE', 'TRACK', 'WBR']);
    const stack = [];
    for (const match of fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<(\/?)([a-z][\w-]*)\b([^>]*)>/gi)) {
        const [, closing, tag, attrs] = match;
        if (closing) {
            while (stack.length) if (stack.pop().tagName === tag.toUpperCase()) break;
            continue;
        }
        const node = new Element(tag);
        for (const attr of attrs.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) node.setAttribute(attr[1], attr[2] ?? attr[3] ?? attr[4] ?? '');
        if (stack.length) stack.at(-1).appendChild(node);
        if (node.tagName === 'HTML') document.documentElement = node;
        if (node.tagName === 'BODY') document.body = node;
        if (!voidTags.has(node.tagName)) stack.push(node);
    }
    return document;
}

async function harness() {
    const document = createDocument(), calls = [], modules = new Map();
    const context = vm.createContext({ console, document, window: { addEventListener() {} } });
    let state, onChange;
    const snapshot = () => plain(state);
    const publish = () => onChange(snapshot());
    const game = new vm.SyntheticModule(['createSessionController'], function () {
        this.setExport('createSessionController', callbacks => {
            onChange = callbacks.onChange;
            state = {
                engineId: 'hammer', mode: 'combined', phase: 'idle',
                runPlan: { durationSec: 3600, rotationEnabled: false, minRotationSec: 60, maxRotationSec: 300, engineIds: ['hammer', 'drill', 'vibratingDrill', 'orbitalSander', 'yappyDog'] }, runRemainingSec: null,
                settings: { minSessionSec: 8, maxSessionSec: 15, minWaitSec: 30, maxWaitSec: 60, threshold: 25 },
                remainingSec: null, level: 0, average: 0, mood: 0, history: [], sessions: 0,
                status: 'Ready.', audioStatus: '', error: null, running: false
            };
            return {
                getState: snapshot,
                stop() { calls.push({ action: 'stop' }); state.running = false; state.phase = 'idle'; publish(); },
                selectEngine(engineId) { calls.push({ action: 'selectEngine', engineId }); state.engineId = engineId; publish(); return true; },
                setMode(mode) { calls.push({ action: 'setMode', mode }); state.mode = mode; publish(); return true; },
                configure(candidate) {
                    const result = modules.get(path.join(root, 'constantsAndGlobalVars.js')).namespace.validateSettings(candidate);
                    calls.push({ action: 'configure', settings: plain(candidate), valid: result.valid });
                    if (result.valid) state.settings = plain(result.value);
                    publish();
                    return result;
                },
                configureRun(plan) { calls.push({ action: 'configureRun', plan: plain(plan) }); state.runPlan = plain(plan); publish(); return { valid: true }; },
                adjustRun(seconds) { calls.push({ action: 'adjustRun', seconds }); return true; },
                start() {
                    calls.push({ action: 'start', state: snapshot(), theme: document.documentElement.dataset.theme,
                        mainVisible: !document.getElementById('mainScreen').hidden, wizardHidden: document.getElementById('setupWizard').hidden });
                    state.running = true;
                    state.phase = state.mode === 'listen' ? 'armed' : 'cooldown';
                    state.remainingSec = state.mode === 'listen' ? null : state.settings.minWaitSec;
                    publish();
                    return Promise.resolve(true);
                },
                play() { calls.push({ action: 'play' }); state.running = true; state.phase = 'playing'; publish(); return true; }
            };
        });
    }, { context, identifier: 'game-stub' });
    await game.link(() => { throw Error('Unexpected synthetic dependency'); });
    await game.evaluate();
    function load(filename) {
        if (!modules.has(filename)) modules.set(filename, new vm.SourceTextModule(fs.readFileSync(filename, 'utf8'), { context, identifier: filename }));
        return modules.get(filename);
    }
    const ui = load(path.join(root, 'ui.js'));
    await ui.link((specifier, referrer) => specifier === './game.js' ? game : load(path.resolve(path.dirname(referrer.identifier), specifier)));
    await ui.evaluate();
    const el = id => {
        const node = document.getElementById(id);
        assert.ok(node, `Expected an actual document node: ${id}`);
        return node;
    };
    return {
        document, calls, el, state: snapshot,
        async click(id) { el(id).click(); await flush(); },
        async next() { el('setupNext').click(); await flush(); },
        async change(id, value) { const node = el(id); node.value = value; node.dispatch('change'); await flush(); },
        edit(key, value, setup = true) { const node = el(setup ? `setup-${key}` : key); node.value = value; node.dispatch('input'); },
        async chooseTheme(id) {
            for (const radio of document.querySelectorAll('input[name="setupTheme"]')) radio.checked = false;
            el(`setup-theme-${id}`).checked = true;
            el(`setup-theme-${id}`).dispatch('change');
            await flush();
        },
        starts: () => calls.filter(call => call.action === 'start'),
        plays: () => calls.filter(call => call.action === 'play'),
        setRemaining(seconds) { state.runRemainingSec = seconds; publish(); }
    };
}

test('startup shows setup and makes no controller request before an explicit finish or shortcut', async () => {
    const h = await harness();
    assert.equal(h.el('setupWizard').hidden, false);
    assert.equal(h.el('mainScreen').hidden, true);
    assert.equal(h.el('mainUtilities').hidden, true);
    assert.equal(h.el('setupStep0').hidden, false);
    assert.equal(h.el('setupStep1').hidden, true);
    assert.equal(h.el('setupBack').disabled, true);
    assert.match(h.el('setupStepText').textContent, /1 of 4/);
    assert.equal(h.el('setupSound').children.length, 5);
    assert.equal(h.document.querySelectorAll('input[name="setupTheme"]').length, 8);
    assert.equal(h.document.documentElement.dataset.theme, 'friendly');
    assert.equal(h.el('rotate-yappyDog').checked, false);
    for (const id of ['hammer', 'drill', 'vibratingDrill', 'orbitalSander']) assert.equal(h.el(`rotate-${id}`).checked, true);
    assert.equal(h.calls.length, 0);
});

test('run screen validates rotation and applies duration before starting', async () => {
    const h = await harness();
    await h.next(); await h.next(); await h.next();
    assert.equal(h.el('setupStep3').hidden, false);
    assert.equal(h.el('runDuration').value, '3600');
    h.el('runDuration').value = '120';
    h.el('rotationEnabled').checked = true; h.el('rotationEnabled').dispatch('change');
    assert.equal(h.el('rotationFields').disabled, false);
    h.el('minRotation').value = '30'; h.el('maxRotation').value = '10';
    await h.next();
    assert.equal(h.starts().length, 0);
    assert.equal(h.el('minRotation').getAttribute('aria-invalid'), 'true');
    h.el('maxRotation').value = '60';
    for (const id of ['hammer', 'drill', 'vibratingDrill', 'orbitalSander', 'yappyDog']) h.el(`rotate-${id}`).checked = id === 'hammer';
    await h.next();
    assert.match(h.el('rotationSoundsError').textContent, /at least two/);
    h.el('rotate-drill').checked = true;
    await h.next();
    assert.equal(h.starts().length, 1);
    assert.deepEqual(h.state().runPlan, { durationSec: 120, rotationEnabled: true, minRotationSec: 30, maxRotationSec: 60, engineIds: ['hammer', 'drill'] });
    assert.equal(h.el('runCountdown').textContent, '00:02:00');
});

test('run buttons adjust time and reductions turn red when they stop the run', async () => {
    const h = await harness();
    await h.click('skipSetup');
    h.setRemaining(601);
    assert.equal(h.el('reduceTen').classList.contains('stops-run'), false);
    assert.equal(h.el('reduceHour').classList.contains('stops-run'), true);
    h.setRemaining(599);
    assert.equal(h.el('reduceTen').classList.contains('stops-run'), true);
    for (const id of ['addTen', 'addHour', 'reduceTen', 'reduceHour']) await h.click(id);
    assert.deepEqual(h.calls.filter(call => call.action === 'adjustRun').map(call => call.seconds), [600, 3600, -600, -3600]);
});

test('Yappy dog enters rotation only when explicitly selected and stays selected on reopening setup', async () => {
    const h = await harness();
    await h.next(); await h.next(); await h.next();
    assert.equal(h.el('rotate-yappyDog').checked, false);
    h.el('rotationEnabled').checked = true; h.el('rotationEnabled').dispatch('change');
    h.el('rotate-yappyDog').checked = true;
    await h.next();
    assert.ok(h.state().runPlan.engineIds.includes('yappyDog'));
    await h.click('openSetup');
    assert.equal(h.el('rotate-yappyDog').checked, true);
});

test('four steps apply custom sound, mode, timing and previewed theme before activating the main screen', async () => {
    const h = await harness();
    await h.change('setupSound', 'drill');
    await h.change('setupMode', 'combined');
    await h.next();
    assert.equal(h.el('setupStep1').hidden, false);
    assert.equal(h.el('setup-minSessionSec').value, '12');
    for (const [key, value] of Object.entries({ minSessionSec: 10, maxSessionSec: 20, minWaitSec: 4, maxWaitSec: 8, threshold: 17 })) h.edit(key, value);
    await h.next();
    assert.equal(h.el('setupStep2').hidden, false);
    await h.chooseTheme('forest');
    assert.equal(h.document.documentElement.dataset.theme, 'forest');
    assert.equal(h.starts().length, 0, 'A theme preview must not activate input or timers.');
    await h.next();
    assert.equal(h.el('setupStep3').hidden, false);
    assert.equal(h.starts().length, 0);
    await h.next();
    const [start] = h.starts();
    assert.equal(h.starts().length, 1);
    assert.equal(start.state.engineId, 'drill');
    assert.equal(start.state.mode, 'combined');
    assert.deepEqual(start.state.settings, { minSessionSec: 10, maxSessionSec: 20, minWaitSec: 4, maxWaitSec: 8, threshold: 17 });
    assert.equal(start.theme, 'forest');
    assert.equal(start.mainVisible, true);
    assert.equal(start.wizardHidden, true);
    assert.equal(h.document.activeElement, h.el('engineTitle'));
    assert.equal(h.el('minWaitSec').value, '4');
    assert.equal(h.el('settingsStatus').textContent, 'Your setup settings are active.');
    assert.equal(h.plays().length, 0, 'Wizard completion starts the selected mode, not a manual sound.');
});

test('Back preserves edited timing and changing the sound does not replace custom values', async () => {
    const h = await harness();
    await h.next();
    h.edit('minSessionSec', 11); h.edit('maxSessionSec', 30);
    await h.click('setupBack');
    await h.change('setupSound', 'hammer');
    await h.next();
    assert.equal(h.el('setup-minSessionSec').value, '11');
    assert.equal(h.el('setup-maxSessionSec').value, '30');
    await h.next();
    await h.chooseTheme('fire');
    await h.click('setupBack');
    assert.equal(h.el('setup-minSessionSec').value, '11');
    assert.equal(h.document.documentElement.dataset.theme, 'fire');
    assert.equal(h.starts().length, 0);
});

test('the first-screen shortcut activates each selected mode with recommended settings', async () => {
    for (const mode of ['timer', 'listen', 'combined']) {
        const h = await harness();
        await h.change('setupSound', 'orbitalSander');
        await h.change('setupMode', mode);
        await h.click('skipSetup');
        assert.equal(h.starts().length, 1);
        assert.equal(h.starts()[0].state.mode, mode);
        assert.equal(h.starts()[0].state.engineId, 'orbitalSander');
        assert.equal(h.state().phase, mode === 'listen' ? 'armed' : 'cooldown');
        assert.equal(h.state().settings.minSessionSec, 20);
        assert.equal(h.el('mainScreen').hidden, false);
    }
});

test('the timing-screen shortcut applies valid values entered so far', async () => {
    const h = await harness();
    await h.next();
    h.edit('minWaitSec', 7); h.edit('maxWaitSec', 10); h.edit('threshold', 23);
    await h.click('skipSetup');
    assert.equal(h.starts().length, 1);
    assert.equal(h.state().settings.minWaitSec, 7);
    assert.equal(h.state().settings.maxWaitSec, 10);
    assert.equal(h.state().settings.threshold, 23);
    assert.equal(h.el('setupNotice').hidden, true);
});

test('the final-screen shortcut keeps the selected theme and previously validated settings', async () => {
    const h = await harness();
    await h.next();
    h.edit('threshold', 27);
    await h.next();
    await h.chooseTheme('ice');
    await h.click('skipSetup');
    assert.equal(h.starts()[0].theme, 'ice');
    assert.equal(h.state().settings.threshold, 27);
    assert.equal(h.el('themeSelect').value, 'ice');
});

test('invalid timing blocks Next with feedback and Skip recovers using last valid settings', async () => {
    const h = await harness();
    await h.next();
    h.edit('minSessionSec', '');
    await h.next();
    assert.equal(h.el('setupStep1').hidden, false);
    assert.equal(h.el('setup-minSessionSec').getAttribute('aria-invalid'), 'true');
    assert.match(h.el('setup-minSessionSecError').textContent, /number/);
    assert.equal(h.document.activeElement, h.el('setup-minSessionSec'));
    assert.equal(h.calls.length, 0);
    await h.click('skipSetup');
    assert.equal(h.starts().length, 1);
    assert.equal(h.state().settings.minSessionSec, 8);
    assert.equal(h.state().settings.maxSessionSec, 15);
    assert.equal(h.el('setupNotice').hidden, false);
    assert.match(h.el('setupNotice').textContent, /Invalid entries/);
});

test('recommended settings recover an invalid range and follow the selected sound', async () => {
    const h = await harness();
    await h.change('setupSound', 'drill');
    await h.next();
    h.edit('minSessionSec', 100); h.edit('maxSessionSec', 1);
    await h.next();
    assert.equal(h.el('setupStep1').hidden, false);
    await h.click('useRecommended');
    assert.equal(h.el('setup-minSessionSec').value, '12');
    assert.equal(h.el('setup-maxSessionSec').value, '25');
    assert.equal(h.el('setupStatus').textContent, '');
    assert.equal(h.el('setup-minSessionSec').getAttribute('aria-invalid'), 'false');
    await h.next();
    assert.equal(h.el('setupStep2').hidden, false);
});

test('main-screen theme changes preserve an active mode without restarting it', async () => {
    const h = await harness();
    await h.click('skipSetup');
    const before = h.calls.length;
    await h.change('themeSelect', 'terminal');
    assert.equal(h.document.documentElement.dataset.theme, 'terminal');
    assert.equal(h.calls.length, before);
    assert.equal(h.state().running, true);
});

test('reopening setup stops the current mode and restores active choices, timing and theme', async () => {
    const h = await harness();
    await h.click('skipSetup');
    await h.change('soundEngine', 'hammer');
    await h.change('triggerMode', 'listen');
    h.edit('minWaitSec', 8, false); h.edit('maxWaitSec', 12, false); h.edit('threshold', 19, false);
    h.el('settingsForm').dispatch('submit');
    await h.change('themeSelect', 'earth');
    const starts = h.starts().length;
    await h.click('openSetup');
    assert.equal(h.calls.at(-1).action, 'stop');
    assert.equal(h.state().running, false);
    assert.equal(h.el('setupWizard').hidden, false);
    assert.equal(h.el('mainScreen').hidden, true);
    assert.equal(h.el('setupSound').value, 'hammer');
    assert.equal(h.el('setupMode').value, 'listen');
    assert.equal(h.el('setup-minWaitSec').value, '8');
    assert.equal(h.el('setup-maxWaitSec').value, '12');
    assert.equal(h.el('setup-threshold').value, '19');
    assert.equal(h.el('setup-theme-earth').checked, true);
    assert.equal(h.starts().length, starts);
});

test('duplicate finish events cannot activate a second run', async () => {
    const h = await harness();
    await h.next(); await h.next(); await h.next();
    h.el('setupForm').dispatch('submit');
    const calls = h.calls.length;
    h.el('setupForm').dispatch('submit');
    await flush();
    assert.equal(h.starts().length, 1);
    assert.equal(h.calls.length, calls);
});

test('main Start activates the selected mode while Play now remains an immediate manual action', async () => {
    const h = await harness();
    await h.click('skipSetup');
    await h.click('stopButton');
    await h.change('triggerMode', 'listen');
    await h.click('startButton');
    assert.equal(h.starts().length, 2);
    assert.equal(h.state().phase, 'armed');
    assert.equal(h.plays().length, 0);
    await h.click('playButton');
    assert.equal(h.plays().length, 1);
    assert.equal(h.state().phase, 'playing');
});

test('page hiding routes through Stop and never restarts on visibility alone', async () => {
    const h = await harness();
    await h.click('skipSetup');
    const starts = h.starts().length;
    h.document.hidden = true;
    h.document.dispatch('visibilitychange');
    assert.equal(h.state().running, false);
    h.document.hidden = false;
    h.document.dispatch('visibilitychange');
    assert.equal(h.starts().length, starts);
});


test('Cartoon sound cards share setup and live selections without starting playback', async () => {
    const h = await harness();
    await h.chooseTheme('friendly');
    const setup = h.el('setupCartoonSounds').children;
    assert.equal(setup.length, 5);
    const drill = setup.find(button => button.children[1].textContent === 'Drill');
    drill.click(); await flush();
    assert.equal(h.el('setupSound').value, 'drill');
    assert.equal(drill.getAttribute('aria-pressed'), 'true');
    assert.equal(h.starts().length, 0);
    await h.click('skipSetup');
    assert.equal(h.state().engineId, 'drill');
    const main = h.el('mainCartoonSounds').children;
    main.find(button => button.children[1].textContent === 'Hammer').click(); await flush();
    assert.equal(h.state().engineId, 'hammer');
    assert.equal(main.find(button => button.children[1].textContent === 'Hammer').getAttribute('aria-pressed'), 'true');
    const starts = h.starts().length;
    await h.change('themeSelect', 'forest');
    await h.change('themeSelect', 'friendly');
    assert.equal(h.starts().length, starts);
    assert.equal(h.state().running, true);
});

test('language changes synchronize setup and dashboard without starting or stopping a run', async () => {
    const h = await harness();
    await h.change('setupLanguage', 'es');
    assert.equal(h.document.documentElement.lang, 'es');
    assert.equal(h.el('setupTitle').textContent, 'Elige un sonido');
    assert.equal(h.el('languageSelect').value, 'es');
    assert.equal(h.starts().length, 0);
    await h.click('skipSetup');
    const calls = h.calls.length;
    await h.change('languageSelect', 'fr');
    assert.equal(h.document.documentElement.lang, 'fr');
    assert.equal(h.el('setupLanguage').value, 'fr');
    assert.equal(h.state().running, true);
    assert.equal(h.calls.length, calls);
});
