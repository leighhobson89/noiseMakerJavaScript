const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const flush = () => new Promise(setImmediate);
const deferred = () => {
    let resolve;
    const promise = new Promise(yes => { resolve = yes; });
    return { promise, resolve };
};

async function harness(options = {}) {
    const context = vm.createContext({ console });
    const modules = new Map();
    function load(filename) {
        if (!modules.has(filename)) modules.set(filename, new vm.SourceTextModule(fs.readFileSync(filename, 'utf8'), { context, identifier: filename }));
        return modules.get(filename);
    }
    const module = load(path.join(root, 'game.js'));
    await module.link((specifier, referrer) => load(path.resolve(path.dirname(referrer.identifier), specifier)));
    await module.evaluate();
    let clock = 0, nextTimer = 0, inputGeneration = 0;
    let playerStatus, inputLevel, inputStatus;
    const timers = new Map(), runTimers = new Map(), changes = [], playerCalls = [], inputCalls = [];
    const player = {
        voices: 0,
        start(engineId) {
            playerCalls.push({ action: 'start', engineId });
            this.voices = 1;
            if (options.playerStartError) {
                playerStatus({ type: 'error', message: options.playerStartError });
                return false;
            }
            return true;
        },
        stop(stopOptions) {
            playerCalls.push({ action: 'stop', graceful: stopOptions?.graceful === true });
            this.voices = stopOptions?.graceful && options.releaseActive ? 1 : 0;
        },
        dispose() { playerCalls.push({ action: 'dispose' }); this.voices = 0; },
        getState() { return { activeVoices: this.voices }; }
    };
    const input = {
        active: false,
        preparing: false,
        start() {
            const token = ++inputGeneration;
            inputCalls.push('start');
            this.preparing = true;
            const result = options.inputStart ? options.inputStart(inputCalls.filter(call => call === 'start').length) : true;
            return Promise.resolve(result).then(ready => {
                if (token === inputGeneration) { this.active = ready; this.preparing = false; }
                return ready;
            });
        },
        stop() { inputCalls.push('stop'); inputGeneration += 1; this.active = false; this.preparing = false; }
    };
    const controller = module.namespace.createSessionController({
        now: () => clock,
        random: options.random || (() => 0),
        schedule: (callback, delay) => {
            const id = ++nextTimer;
            timers.set(id, { callback, delay, deadline: clock + delay });
            return id;
        },
        cancel: id => timers.delete(id),
        scheduleRun: (callback, delay) => {
            const id = ++nextTimer;
            runTimers.set(id, { callback, delay, deadline: clock + delay });
            return id;
        },
        cancelRun: id => runTimers.delete(id),
        onChange: state => { changes.push(state); options.onChange?.(state); },
        playerFactory: callbacks => { playerStatus = callbacks.onStatus; return player; },
        inputFactory: callbacks => { inputLevel = callbacks.onLevel; inputStatus = callbacks.onStatus; return input; }
    });
    if (!options.useAppDefault) controller.setMode('timer');
    const settingsModule = modules.get(path.join(root, 'constantsAndGlobalVars.js')).namespace;
    const configure = overrides => controller.configure({ ...settingsModule.DEFAULT_SETTINGS, minSessionSec: 1, maxSessionSec: 1, minWaitSec: 2, maxWaitSec: 2, ...overrides });
    assert.equal(configure().valid, true);
    return {
        controller, player, input, timers, runTimers, changes, playerCalls, inputCalls, configure,
        settings: settingsModule,
        level: value => inputLevel(value),
        inputError: message => inputStatus({ type: 'error', message }),
        playerError: message => playerStatus({ type: 'error', message }),
        advance(milliseconds) {
            const target = clock + milliseconds;
            let steps = 0;
            while (timers.size || runTimers.size) {
                const [id, next] = [...timers, ...runTimers].sort((a, b) => a[1].deadline - b[1].deadline)[0];
                if (next.deadline > target) break;
                assert.ok(++steps < 10000, 'Timer scheduling must not spin');
                clock = Math.max(clock, next.deadline);
                timers.delete(id); runTimers.delete(id);
                next.callback();
            }
            clock = target;
        },
        jump(milliseconds) { clock += milliseconds; },
        fireNext() {
            const [id, timer] = [...timers].sort((a, b) => a[1].deadline - b[1].deadline)[0];
            timers.delete(id);
            timer.callback();
        }
    };
}

test('the app defaults to Listen + timer without starting capture or playback', async () => {
    const h = await harness({ useAppDefault: true });
    assert.equal(h.controller.getState().mode, 'combined');
    assert.equal(h.controller.getState().running, false);
    assert.equal(h.inputCalls.length, 0);
    assert.equal(h.playerCalls.length, 0);
});

const runPlan = overrides => ({
    durationSec: 3600, rotationEnabled: false, minRotationSec: 60, maxRotationSec: 300,
    engineIds: ['hammer', 'drill', 'vibratingDrill', 'orbitalSander', 'yappyDog'], ...overrides
});

test('overall run expires across cycles and releases all resources', async () => {
    const h = await harness();
    assert.equal(h.controller.configureRun(runPlan({ durationSec: 5 })).valid, true);
    await h.controller.start();
    h.advance(4000);
    assert.equal(h.controller.getState().runRemainingSec, 1);
    assert.equal(h.controller.getState().running, true);
    h.advance(1000);
    assert.equal(h.controller.getState().runRemainingSec, 0);
    assert.equal(h.controller.getState().running, false);
    assert.equal(h.controller.getState().status, 'Run time completed.');
    assert.equal(h.timers.size + h.runTimers.size, 0);
    assert.equal(h.player.voices, 0);
    assert.equal(h.input.active, false);
});

test('adjustments change the deadline and zero or negative time stops immediately', async () => {
    const h = await harness();
    h.controller.configureRun(runPlan({ durationSec: 10 }));
    await h.controller.start();
    h.advance(2000);
    assert.equal(h.controller.adjustRun(600), true);
    assert.equal(h.controller.getState().runRemainingSec, 608);
    assert.equal(h.controller.adjustRun(-600), true);
    assert.equal(h.controller.getState().runRemainingSec, 8);
    assert.equal(h.controller.adjustRun(-9), true);
    assert.equal(h.controller.getState().runRemainingSec, 0);
    assert.equal(h.controller.getState().running, false);
    assert.equal(h.runTimers.size, 0);
    assert.equal(h.controller.adjustRun(600), false);
});

test('rotation uses only checked sounds, preserves the overall deadline and avoids repeats', async () => {
    const h = await harness();
    h.controller.configureRun(runPlan({ durationSec: 7, rotationEnabled: true, minRotationSec: 2, maxRotationSec: 2, engineIds: ['drill', 'orbitalSander'] }));
    await h.controller.start();
    h.advance(2000);
    assert.equal(h.controller.getState().engineId, 'drill');
    h.advance(2000);
    assert.equal(h.controller.getState().engineId, 'orbitalSander');
    h.advance(2000);
    assert.equal(h.controller.getState().engineId, 'drill');
    assert.equal(h.controller.getState().runRemainingSec, 1);
    h.advance(1000);
    assert.equal(h.controller.getState().running, false);
    assert.equal(h.runTimers.size + h.timers.size, 0);
});

test('run deadline survives manual play and sound changes and expires during pending input', async () => {
    const capture = deferred();
    const h = await harness({ inputStart: () => capture.promise });
    h.controller.configureRun(runPlan({ durationSec: 3 }));
    h.controller.setMode('listen');
    const startup = h.controller.start();
    h.advance(3000);
    assert.equal(await startup, false);
    capture.resolve(true); await flush();
    assert.equal(h.input.active, false);
    assert.equal(h.controller.getState().running, false);
    h.controller.play();
    h.advance(1000);
    h.controller.selectEngine('drill');
    h.controller.play();
    h.advance(2000);
    assert.equal(h.controller.getState().runRemainingSec, 0);
    assert.equal(h.controller.getState().running, false);
});

test('invalid plans are atomic and active plans cannot be changed', async () => {
    const h = await harness();
    const before = h.controller.getState().runPlan;
    assert.equal(h.controller.configureRun(runPlan({ durationSec: '', rotationEnabled: true, engineIds: ['hammer'] })).valid, false);
    assert.deepEqual(h.controller.getState().runPlan, before);
    await h.controller.start();
    assert.equal(h.controller.configureRun(runPlan({ durationSec: 5 })).valid, false);
    h.controller.stop();
    assert.equal(h.runTimers.size, 0);
});

test('rotation during playback switches voices without restarting the overall clock', async () => {
    const h = await harness({ random: () => 0.999 });
    h.configure({ minSessionSec: 20, maxSessionSec: 20 });
    h.controller.configureRun(runPlan({ durationSec: 9, rotationEnabled: true, minRotationSec: 2, maxRotationSec: 4, engineIds: ['hammer', 'drill'] }));
    h.controller.play();
    h.advance(3000);
    assert.equal(h.controller.getState().engineId, 'hammer');
    h.advance(1000);
    assert.equal(h.controller.getState().engineId, 'drill');
    assert.equal(h.controller.getState().runRemainingSec, 5);
    assert.equal(h.playerCalls.filter(call => call.action === 'start').at(-1).engineId, 'drill');
    h.advance(5000);
    assert.equal(h.controller.getState().running, false);
    assert.equal(h.timers.size + h.runTimers.size, 0);
});

test('an overdue run cannot be extended by a late adjustment', async () => {
    const h = await harness();
    h.controller.configureRun(runPlan({ durationSec: 2 }));
    await h.controller.start();
    h.jump(3000);
    assert.equal(h.controller.adjustRun(600), false);
    assert.equal(h.controller.getState().running, false);
    assert.equal(h.runTimers.size, 0);
});

test('construction stays idle and timer playback ends gracefully before cooldown', async () => {
    const h = await harness();
    assert.equal(h.controller.getState().phase, 'idle');
    assert.equal(h.controller.getState().running, false);
    assert.equal(h.inputCalls.length, 0);
    assert.equal(h.playerCalls.length, 0);
    assert.equal(h.timers.size, 0);
    assert.equal(h.controller.play(), true);
    assert.equal(h.controller.getState().phase, 'playing');
    assert.equal(h.controller.getState().remainingSec, 1);
    h.advance(1000);
    assert.equal(h.controller.getState().phase, 'cooldown');
    assert.equal(h.controller.getState().remainingSec, 2);
    assert.equal(h.playerCalls.at(-1).graceful, true);
    assert.equal(h.inputCalls.filter(call => call === 'start').length, 0);
    h.advance(2000);
    assert.equal(h.controller.getState().phase, 'playing');
    assert.equal(h.controller.getState().sessions, 2);
    assert.equal(h.timers.size, 1);
});

test('countdowns use elapsed clock time when timer delivery is delayed', async () => {
    const h = await harness();
    h.controller.play();
    h.jump(1500);
    h.fireNext();
    assert.equal(h.controller.getState().phase, 'cooldown');
    assert.equal(h.controller.getState().remainingSec, 2);
    assert.equal(h.playerCalls.at(-1).graceful, true);
});

test('hard Stop releases player/input and invalidates late timers and level callbacks', async () => {
    const h = await harness();
    h.controller.setMode('combined');
    h.controller.play();
    const stale = [...h.timers.values()][0].callback;
    h.controller.stop();
    const starts = h.playerCalls.filter(call => call.action === 'start').length;
    stale();
    h.level(100);
    h.advance(100000);
    assert.equal(h.controller.getState().running, false);
    assert.equal(h.controller.getState().phase, 'idle');
    assert.equal(h.controller.getState().remainingSec, null);
    assert.equal(h.player.voices, 0);
    assert.equal(h.input.active, false);
    assert.equal(h.timers.size, 0);
    assert.equal(h.playerCalls.at(-1).graceful, false);
    assert.equal(h.playerCalls.filter(call => call.action === 'start').length, starts);
});

test('settings validation rejects empty, non-finite, negative, excessive and inverted ranges atomically', async () => {
    const h = await harness();
    const before = h.controller.getState().settings;
    for (const [field, value] of [
        ['minSessionSec', ''], ['minSessionSec', '   '], ['minSessionSec', NaN],
        ['maxSessionSec', Infinity], ['minWaitSec', -1], ['minSessionSec', 0],
        ['maxSessionSec', 3601], ['maxWaitSec', 86401], ['threshold', 0], ['threshold', 101]
    ]) {
        const result = h.configure({ [field]: value });
        assert.equal(result.valid, false, `${field}=${value} must be rejected`);
        assert.ok(result.errors[field]);
        assert.equal(JSON.stringify(h.controller.getState().settings), JSON.stringify(before));
    }
    const inverted = h.configure({ minSessionSec: 5, maxSessionSec: 1 });
    assert.equal(inverted.valid, false);
    assert.ok(inverted.errors.minSessionSec);
    assert.ok(inverted.errors.maxSessionSec);
    const invertedWait = h.configure({ minWaitSec: 3, maxWaitSec: 2 });
    assert.equal(invertedWait.valid, false);
    assert.ok(invertedWait.errors.minWaitSec);
    const fractional = h.configure({ minSessionSec: '0.1', maxSessionSec: '0.25', threshold: '20' });
    assert.equal(fractional.valid, true);
    assert.equal(h.controller.getState().settings.minSessionSec, 0.1);
    assert.equal(h.controller.getState().settings.threshold, 20);
    for (const malformed of [null, undefined, [], '']) {
        assert.equal(h.controller.configure(malformed).valid, false);
    }
});

test('snapshots and validation results do not expose mutable settings or history', async () => {
    const h = await harness();
    const result = h.configure({ threshold: 100 });
    result.value.threshold = -1;
    assert.equal(h.controller.getState().settings.threshold, 100);
    const snapshot = h.controller.getState();
    snapshot.settings.minWaitSec = 500;
    snapshot.history.push(99);
    assert.equal(h.controller.getState().settings.minWaitSec, 2);
    assert.equal(h.controller.getState().history.length, 0);
    h.changes.at(-1).settings.maxWaitSec = 900;
    h.changes.at(-1).history.push(12);
    assert.equal(h.controller.getState().settings.maxWaitSec, 2);
    assert.equal(h.controller.getState().history.length, 0);
});

test('listen mode arms after a session and only an input reaction starts another session', async () => {
    const h = await harness();
    h.configure({ threshold: 20 });
    h.controller.setMode('listen');
    h.controller.play();
    h.advance(1000);
    await flush();
    assert.equal(h.controller.getState().phase, 'armed');
    assert.equal(h.timers.size, 0);
    assert.equal(h.input.active, true);
    h.advance(100000);
    assert.equal(h.controller.getState().sessions, 1);
    h.level(100);
    assert.equal(h.controller.getState().phase, 'playing');
    assert.equal(h.controller.getState().sessions, 2);
    assert.equal(h.input.active, false);
});

test('pending microphone completion after Stop cannot reactivate controller', async () => {
    const capture = deferred();
    const h = await harness({ inputStart: () => capture.promise });
    h.controller.setMode('listen');
    h.controller.play();
    h.advance(1000);
    assert.equal(h.controller.getState().phase, 'preparing');
    h.controller.stop();
    capture.resolve(true);
    await flush();
    assert.equal(h.controller.getState().phase, 'idle');
    assert.equal(h.controller.getState().running, false);
    assert.equal(h.input.active, false);
    assert.equal(h.timers.size, 0);
});

test('switching to Timer while preparing cancels input and ignores old failure', async () => {
    const capture = deferred();
    const h = await harness({ inputStart: () => capture.promise });
    h.controller.setMode('combined');
    h.controller.play();
    h.advance(1000);
    assert.equal(h.controller.getState().phase, 'preparing');
    h.controller.setMode('timer');
    assert.equal(h.controller.getState().phase, 'cooldown');
    assert.equal(h.input.preparing, false);
    capture.resolve(false);
    await flush();
    assert.equal(h.controller.getState().phase, 'cooldown');
    assert.equal(h.controller.getState().error, null);
    h.advance(2000);
    assert.equal(h.controller.getState().phase, 'playing');
});

test('changing mode during playback preserves its session deadline and prepares input afterward', async () => {
    const h = await harness();
    h.controller.play();
    h.advance(500);
    h.controller.setMode('combined');
    assert.equal(h.controller.getState().phase, 'playing');
    assert.equal(h.controller.getState().sessions, 1);
    assert.equal(h.inputCalls.filter(call => call === 'start').length, 0);
    h.advance(500);
    await flush();
    assert.equal(h.controller.getState().phase, 'cooldown');
    assert.equal(h.inputCalls.filter(call => call === 'start').length, 1);
    assert.equal(h.input.active, true);
});

test('live sound switching preserves settings and the existing cooldown deadline', async () => {
    const h = await harness();
    h.configure({ threshold: 42 });
    h.controller.play();
    h.advance(1500);
    const timerBefore = [...h.timers.keys()][0];
    const stateBefore = h.controller.getState();
    assert.equal(h.controller.selectEngine('drill'), true);
    assert.equal(h.controller.getState().engineId, 'drill');
    assert.equal(h.controller.getState().remainingSec, stateBefore.remainingSec);
    assert.equal([...h.timers.keys()][0], timerBefore);
    assert.equal(h.controller.getState().settings.threshold, 42);
    assert.equal(h.controller.getState().sessions, 1);
    h.advance(1500);
    assert.equal(h.controller.getState().phase, 'playing');
    assert.equal(h.playerCalls.at(-1).engineId, 'drill');
    assert.equal(h.controller.getState().sessions, 2);
});

test('switching sound during playback cancels the old session and starts selected engine once', async () => {
    const h = await harness();
    h.controller.play();
    const stale = [...h.timers.values()][0].callback;
    h.advance(500);
    h.controller.selectEngine('drill');
    stale();
    assert.equal(h.controller.getState().engineId, 'drill');
    assert.equal(h.controller.getState().sessions, 2);
    assert.equal(h.playerCalls.at(-1).engineId, 'drill');
    assert.equal(h.timers.size, 1);
    h.advance(500);
    assert.equal(h.controller.getState().phase, 'playing');
    h.advance(500);
    assert.equal(h.controller.getState().phase, 'cooldown');
});

test('missing sound error during start halts scheduling and is visible', async () => {
    const h = await harness({ playerStartError: 'Required sound missing: drill/loop.mp3' });
    h.controller.selectEngine('drill');
    assert.equal(h.controller.play(), false);
    assert.equal(h.controller.getState().phase, 'error');
    assert.equal(h.controller.getState().running, false);
    assert.match(h.controller.getState().error, /drill\/loop\.mp3/);
    assert.equal(h.player.voices, 0);
    assert.equal(h.timers.size, 0);
});

test('asynchronous sound error cancels session and releases all owned resources', async () => {
    const h = await harness();
    h.controller.play();
    h.playerError('Audio decoding failed.');
    assert.equal(h.controller.getState().phase, 'error');
    assert.equal(h.controller.getState().running, false);
    assert.equal(h.controller.getState().error, 'Audio decoding failed.');
    assert.equal(h.timers.size, 0);
    assert.equal(h.player.voices, 0);
    assert.equal(h.input.active, false);
});

test('microphone failure during listening halts visibly instead of retaining stale activity', async () => {
    const h = await harness();
    h.controller.setMode('listen');
    h.controller.play();
    h.advance(1000);
    await flush();
    h.inputError('Microphone disconnected.');
    assert.equal(h.controller.getState().phase, 'error');
    assert.equal(h.controller.getState().running, false);
    assert.equal(h.controller.getState().error, 'Microphone disconnected.');
    assert.equal(h.changes.at(-1).error, 'Microphone disconnected.');
    assert.equal(h.input.active, false);
    assert.equal(h.timers.size, 0);
});

test('microphone startup failure is recoverable by choosing Timer and playing again', async () => {
    const h = await harness({ inputStart: () => false });
    h.controller.setMode('listen');
    h.controller.play();
    h.advance(1000);
    await flush();
    assert.equal(h.controller.getState().phase, 'error');
    assert.match(h.controller.getState().error, /Microphone unavailable/);
    h.controller.setMode('timer');
    assert.equal(h.controller.play(), true);
    assert.equal(h.controller.getState().phase, 'playing');
    assert.equal(h.controller.getState().error, null);
});

test('history stays bounded and invalid/oversized levels are clamped', async () => {
    const h = await harness();
    h.configure({ threshold: 100 });
    h.controller.setMode('listen');
    h.controller.play();
    h.advance(1000);
    await flush();
    for (let value = 0; value < 150; value += 1) h.level(value % 80);
    assert.equal(h.controller.getState().history.length, 50);
    assert.equal(h.controller.getState().sessions, 1);
    h.level(-20);
    assert.equal(h.controller.getState().level, 0);
    h.level(NaN);
    assert.equal(h.controller.getState().level, 0);
    h.level(Infinity);
    assert.equal(h.controller.getState().level, 0);
    h.level(200);
    assert.equal(h.controller.getState().level, 100);
    assert.ok(Number.isFinite(h.controller.getState().average));
    assert.equal(h.controller.getState().history.length, 50);
});

test('input during a tool end clip is suppressed until playback voices are gone', async () => {
    const h = await harness({ releaseActive: true });
    h.configure({ threshold: 20 });
    h.controller.setMode('listen');
    h.controller.selectEngine('drill');
    h.controller.play();
    h.advance(1000);
    await flush();
    assert.equal(h.controller.getState().phase, 'armed');
    h.level(100);
    assert.equal(h.controller.getState().history.length, 0);
    assert.equal(h.controller.getState().sessions, 1);
    h.player.voices = 0;
    h.level(100);
    assert.equal(h.controller.getState().sessions, 2);
});

test('quiet combined mode renews cooldown without forcing a session', async () => {
    const h = await harness();
    h.configure({ threshold: 100 });
    h.controller.setMode('combined');
    h.controller.play();
    h.advance(1000);
    await flush();
    h.level(0);
    h.advance(2000);
    assert.equal(h.controller.getState().phase, 'cooldown');
    assert.equal(h.controller.getState().sessions, 1);
    assert.equal(h.input.active, true);
    assert.equal(h.timers.size, 1);
});

test('combined mood probability supports both a reaction and another quiet cooldown', async () => {
    for (const [random, expectedSessions] of [[0.4, 2], [0.9, 1]]) {
        const h = await harness({ random: () => random });
        h.configure({ threshold: 100 });
        h.controller.setMode('combined');
        h.controller.play();
        h.advance(1000);
        await flush();
        h.level(60);
        assert.equal(h.controller.getState().mood, 1);
        assert.equal(h.controller.getState().phase, 'cooldown');
        h.advance(2000);
        assert.equal(h.controller.getState().sessions, expectedSessions);
    }
});

test('mood boundaries are explicit and high combined mood reacts at cooldown end', async () => {
    const h = await harness();
    assert.equal(h.settings.calculateMood(49.9, 100), 0);
    assert.equal(h.settings.calculateMood(50, 100), 1);
    assert.equal(h.settings.calculateMood(89.9, 100), 1);
    assert.equal(h.settings.calculateMood(90, 100), 2);
    h.configure({ threshold: 100 });
    h.controller.setMode('combined');
    h.controller.play();
    h.advance(1000);
    await flush();
    h.level(100);
    assert.equal(h.controller.getState().mood, 2);
    assert.equal(h.controller.getState().phase, 'cooldown');
    h.advance(2000);
    assert.equal(h.controller.getState().sessions, 2);
});

test('sound selection during input preparation preserves that pending request', async () => {
    const capture = deferred();
    const h = await harness({ inputStart: () => capture.promise });
    h.controller.setMode('listen');
    h.controller.play();
    h.advance(1000);
    assert.equal(h.controller.getState().phase, 'preparing');
    h.controller.selectEngine('orbitalSander');
    assert.equal(h.inputCalls.filter(call => call === 'start').length, 1);
    capture.resolve(true);
    await flush();
    assert.equal(h.controller.getState().phase, 'armed');
    assert.equal(h.controller.getState().engineId, 'orbitalSander');
    assert.equal(h.controller.getState().sessions, 1);
});

test('invalid selections are harmless and disposal prevents new playback', async () => {
    const h = await harness();
    assert.equal(h.controller.selectEngine('toString'), false);
    assert.equal(h.controller.setMode('invalid'), false);
    assert.equal(h.controller.getState().engineId, 'hammer');
    assert.equal(h.controller.getState().mode, 'timer');
    h.controller.play();
    h.controller.dispose();
    const publications = h.changes.length;
    assert.equal(h.controller.play(), false);
    assert.equal(h.controller.selectEngine('drill'), false);
    assert.equal(h.controller.setMode('listen'), false);
    h.controller.dispose();
    h.level(100);
    h.advance(10000);
    assert.equal(h.playerCalls.at(-1).action, 'dispose');
    assert.equal(h.timers.size, 0);
    assert.equal(h.player.voices, 0);
    assert.equal(h.input.active, false);
    assert.equal(h.changes.length, publications);
});

test('wizard selections and settings stay silent until an explicit start or play', async () => {
    const h = await harness();
    h.controller.selectEngine('drill');
    h.controller.setMode('combined');
    h.configure({ threshold: 35 });
    assert.equal(h.playerCalls.filter(call => call.action === 'start').length, 0);
    assert.equal(h.inputCalls.filter(call => call === 'start').length, 0);
    assert.equal(h.timers.size, 0);
    assert.equal(h.controller.getState().running, false);
    assert.equal(h.controller.getState().sessions, 0);
});

test('mode-aware Timer start waits before the first sound and does not request input', async () => {
    const h = await harness();
    assert.equal(await h.controller.start(), true);
    assert.equal(h.controller.getState().phase, 'cooldown');
    assert.equal(h.controller.getState().remainingSec, 2);
    assert.equal(h.controller.getState().sessions, 0);
    assert.equal(h.controller.getState().running, true);
    assert.equal(h.playerCalls.filter(call => call.action === 'start').length, 0);
    assert.equal(h.inputCalls.filter(call => call === 'start').length, 0);
    h.advance(1999);
    assert.equal(h.controller.getState().sessions, 0);
    h.advance(1);
    assert.equal(h.controller.getState().sessions, 1);
    assert.equal(h.controller.getState().phase, 'playing');
});

test('mode-aware Listen start prepares and arms without an initial sound session', async () => {
    const capture = deferred();
    const h = await harness({ inputStart: () => capture.promise });
    h.controller.setMode('listen');
    const started = h.controller.start();
    assert.equal(h.controller.getState().phase, 'preparing');
    assert.equal(h.controller.getState().sessions, 0);
    assert.equal(h.playerCalls.filter(call => call.action === 'start').length, 0);
    capture.resolve(true);
    assert.equal(await started, true);
    assert.equal(h.controller.getState().phase, 'armed');
    assert.equal(h.input.active, true);
    assert.equal(h.timers.size, 0);
    h.level(100);
    assert.equal(h.controller.getState().phase, 'playing');
    assert.equal(h.controller.getState().sessions, 1);
});

test('mode-aware Combined start listens during its first cooldown before sound', async () => {
    const h = await harness();
    h.configure({ threshold: 100 });
    h.controller.setMode('combined');
    assert.equal(await h.controller.start(), true);
    assert.equal(h.controller.getState().phase, 'cooldown');
    assert.equal(h.controller.getState().remainingSec, 2);
    assert.equal(h.input.active, true);
    assert.equal(h.controller.getState().sessions, 0);
    assert.equal(h.playerCalls.filter(call => call.action === 'start').length, 0);
    h.level(100);
    assert.equal(h.controller.getState().phase, 'cooldown');
    h.advance(2000);
    assert.equal(h.controller.getState().phase, 'playing');
    assert.equal(h.controller.getState().sessions, 1);
});

test('Stop settles pending startup promptly and late permission cannot resurrect it', { timeout: 1500 }, async () => {
    const capture = deferred();
    const h = await harness({ inputStart: () => capture.promise });
    h.controller.setMode('listen');
    const started = h.controller.start();
    h.controller.stop();
    assert.equal(await started, false);
    const publications = h.changes.length;
    capture.resolve(true);
    await flush();
    assert.equal(h.controller.getState().phase, 'idle');
    assert.equal(h.controller.getState().running, false);
    assert.equal(h.input.active, false);
    assert.equal(h.changes.length, publications);
    assert.equal(h.controller.getState().sessions, 0);
    assert.equal(h.timers.size, 0);
});

test('denied startup returns false with a recoverable error and no initial sound', async () => {
    const h = await harness({ inputStart: () => false });
    h.controller.setMode('listen');
    assert.equal(await h.controller.start(), false);
    assert.equal(h.controller.getState().phase, 'error');
    assert.equal(h.controller.getState().running, false);
    assert.match(h.controller.getState().error, /Microphone unavailable/);
    assert.equal(h.controller.getState().sessions, 0);
    assert.equal(h.playerCalls.filter(call => call.action === 'start').length, 0);
    assert.equal(h.timers.size, 0);
    h.controller.setMode('timer');
    assert.equal(await h.controller.start(), true);
    assert.equal(h.controller.getState().phase, 'cooldown');
});

test('rejected input startup is consumed and releases resources', async () => {
    const h = await harness({ inputStart: () => Promise.reject(new Error('Input permission failed.')) });
    h.controller.setMode('combined');
    assert.equal(await h.controller.start(), false);
    assert.equal(h.controller.getState().phase, 'error');
    assert.match(h.controller.getState().error, /Input permission failed/);
    assert.equal(h.controller.getState().running, false);
    assert.equal(h.input.active, false);
    assert.equal(h.player.voices, 0);
    assert.equal(h.timers.size, 0);
});

test('a repeated startup cancels the first promise and ignores its late capture', { timeout: 1500 }, async () => {
    const oldCapture = deferred(), newCapture = deferred();
    const h = await harness({ inputStart: request => request === 1 ? oldCapture.promise : newCapture.promise });
    h.controller.setMode('listen');
    const first = h.controller.start();
    const second = h.controller.start();
    assert.equal(await first, false);
    newCapture.resolve(true);
    assert.equal(await second, true);
    oldCapture.resolve(true);
    await flush();
    assert.equal(h.controller.getState().phase, 'armed');
    assert.equal(h.input.active, true);
    assert.equal(h.controller.getState().sessions, 0);
    assert.equal(h.timers.size, 0);
});

test('restarting Timer replaces the old deadline and keeps only one timer', async () => {
    const h = await harness();
    assert.equal(await h.controller.start(), true);
    const oldTick = [...h.timers.values()][0].callback;
    h.advance(500);
    assert.equal(await h.controller.start(), true);
    oldTick();
    assert.equal(h.timers.size, 1);
    h.advance(1500);
    assert.equal(h.controller.getState().phase, 'cooldown');
    assert.equal(h.controller.getState().sessions, 0);
    h.advance(500);
    assert.equal(h.controller.getState().phase, 'playing');
    assert.equal(h.controller.getState().sessions, 1);
});

test('mode-aware start cancels an existing manual session without incrementing its count', async () => {
    const h = await harness();
    h.controller.play();
    const oldTick = [...h.timers.values()][0].callback;
    assert.equal(await h.controller.start(), true);
    oldTick();
    assert.equal(h.controller.getState().phase, 'cooldown');
    assert.equal(h.controller.getState().sessions, 1);
    assert.equal(h.player.voices, 0);
    assert.equal(h.playerCalls.filter(call => call.action === 'start').length, 1);
    assert.equal(h.timers.size, 1);
});

test('startup clears old input activity and errors while retaining selected sound and settings', async () => {
    const h = await harness();
    h.controller.selectEngine('drill');
    h.controller.setMode('listen');
    h.configure({ threshold: 100 });
    assert.equal(await h.controller.start(), true);
    h.level(20);
    h.level(40);
    assert.ok(h.controller.getState().average > 0);
    h.playerError('An earlier playback error.');
    assert.equal(await h.controller.start(), true);
    const state = h.controller.getState();
    assert.equal(state.engineId, 'drill');
    assert.equal(state.settings.threshold, 100);
    assert.equal(state.phase, 'armed');
    assert.equal(state.error, null);
    assert.equal(state.audioStatus, '');
    assert.equal(state.level, 0);
    assert.equal(state.average, 0);
    assert.equal(state.mood, 0);
    assert.equal(state.history.length, 0);
    assert.equal(state.sessions, 0);
});

test('dispose settles pending startup and prevents late capture or another start', { timeout: 1500 }, async () => {
    const capture = deferred();
    const h = await harness({ inputStart: () => capture.promise });
    h.controller.setMode('listen');
    const started = h.controller.start();
    h.controller.dispose();
    assert.equal(await started, false);
    const requests = h.inputCalls.filter(call => call === 'start').length;
    assert.equal(await h.controller.start(), false);
    capture.resolve(true);
    await flush();
    assert.equal(h.controller.getState().running, false);
    assert.equal(h.input.active, false);
    assert.equal(h.inputCalls.filter(call => call === 'start').length, requests);
    assert.equal(h.timers.size, 0);
});

test('mode change cancels pending startup while the newly selected mode arms independently', { timeout: 1500 }, async () => {
    const capture = deferred();
    const h = await harness({ inputStart: () => capture.promise });
    h.controller.setMode('listen');
    const started = h.controller.start();
    h.controller.setMode('timer');
    assert.equal(await started, false);
    assert.equal(h.controller.getState().phase, 'cooldown');
    capture.resolve(true);
    await flush();
    assert.equal(h.controller.getState().phase, 'cooldown');
    assert.equal(h.controller.getState().mode, 'timer');
    assert.equal(h.input.active, false);
    assert.equal(h.controller.getState().sessions, 0);
    h.advance(2000);
    assert.equal(h.controller.getState().sessions, 1);
});

test('manual Play cancels pending startup and remains an immediate sound action', { timeout: 1500 }, async () => {
    const capture = deferred();
    const h = await harness({ inputStart: () => capture.promise });
    h.controller.setMode('listen');
    const started = h.controller.start();
    assert.equal(h.controller.play(), true);
    assert.equal(await started, false);
    capture.resolve(true);
    await flush();
    assert.equal(h.controller.getState().phase, 'playing');
    assert.equal(h.controller.getState().sessions, 1);
    assert.equal(h.input.active, false);
    assert.equal(h.playerCalls.filter(call => call.action === 'start').length, 1);
});

test('cancellation from the preparing notification prevents even requesting input', async () => {
    let controller;
    const h = await harness({ onChange: state => {
        if (state.phase === 'preparing') controller.stop();
    } });
    controller = h.controller;
    controller.setMode('listen');
    assert.equal(await controller.start(), false);
    assert.equal(h.inputCalls.filter(call => call === 'start').length, 0);
    assert.equal(h.timers.size, 0);
    assert.equal(controller.getState().running, false);
});
