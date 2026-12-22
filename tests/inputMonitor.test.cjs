const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const flush = () => new Promise(setImmediate);
const deferred = () => {
    let resolve, reject;
    const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
    return { promise, resolve, reject };
};

async function harness(options = {}) {
    const context = vm.createContext({ console });
    const module = new vm.SourceTextModule(fs.readFileSync(path.join(__dirname, '..', 'inputMonitor.js'), 'utf8'), { context });
    await module.link(() => { throw new Error('Unexpected import'); });
    await module.evaluate();
    const tracks = [{ stops: 0, stop() { this.stops += 1; } }, { stops: 0, stop() { this.stops += 1; } }];
    const stream = { getTracks: () => tracks };
    const timers = new Map(), levels = [], statuses = [], connections = [], buffers = [];
    let nextTimer = 0, captureCalls = 0, contextCalls = 0, sampleValue = 0.5;
    const source = { disconnects: 0, connect(node) { connections.push(node); }, disconnect() { this.disconnects += 1; } };
    const analyser = {
        fftSize: 0, disconnects: 0,
        getFloatTimeDomainData(data) { buffers.push(data); data.fill(sampleValue); },
        disconnect() { this.disconnects += 1; }
    };
    const audioContext = {
        state: options.suspended ? 'suspended' : 'running', closes: 0, resumes: 0,
        createMediaStreamSource(input) { assert.equal(input, stream); return source; },
        createAnalyser() { return analyser; },
        close() { this.closes += 1; this.state = 'closed'; return options.closeResult?.() || Promise.resolve(); },
        resume() { this.resumes += 1; return options.resumeResult?.() || Promise.resolve(); }
    };
    const monitor = module.namespace.createInputMonitor({
        getUserMedia: constraints => {
            captureCalls += 1;
            assert.equal(constraints.audio, true);
            return options.captureResult ? options.captureResult(stream) : Promise.resolve(stream);
        },
        createAudioContext: () => { contextCalls += 1; return options.contextResult ? options.contextResult(audioContext) : audioContext; },
        schedule: (callback, delay) => { const id = ++nextTimer; timers.set(id, { callback, delay }); return id; },
        cancel: id => timers.delete(id),
        onLevel: level => levels.push(level),
        onStatus: status => statuses.push(status),
        ...(options.sampleIntervalMs === undefined ? {} : { sampleIntervalMs: options.sampleIntervalMs })
    });
    return {
        monitor, tracks, stream, timers, levels, statuses, source, analyser, audioContext, connections, buffers,
        counts: () => ({ captureCalls, contextCalls }),
        setSample: value => { sampleValue = value; },
        fireTimer() { const [id, timer] = timers.entries().next().value; timers.delete(id); timer.callback(); return timer; }
    };
}

test('construction is lazy and repeated starts share one capture operation', async () => {
    const capture = deferred();
    const h = await harness({ captureResult: () => capture.promise });
    assert.equal(h.counts().captureCalls, 0);
    assert.equal(h.monitor.getState().active, false);
    assert.equal(h.monitor.getState().preparing, false);
    const first = h.monitor.start();
    assert.equal(h.monitor.start(), first);
    assert.equal(h.counts().captureCalls, 1);
    assert.equal(h.monitor.getState().preparing, true);
    capture.resolve(h.stream);
    assert.equal(await first, true);
    assert.equal(await h.monitor.start(), true);
    assert.equal(h.counts().captureCalls, 1);
    assert.equal(h.counts().contextCalls, 1);
    assert.equal(h.timers.size, 1);
    h.monitor.stop();
});

test('stop during permission request stops late tracks without creating analysis', async () => {
    const capture = deferred();
    const h = await harness({ captureResult: () => capture.promise });
    const started = h.monitor.start();
    h.monitor.stop();
    capture.resolve(h.stream);
    assert.equal(await started, false);
    assert.equal(h.monitor.getState().active, false);
    assert.equal(h.monitor.getState().preparing, false);
    assert.deepEqual(h.tracks.map(track => track.stops), [1, 1]);
    assert.equal(h.counts().contextCalls, 0);
    assert.equal(h.timers.size, 0);
    assert.equal(h.statuses.at(-1).type, 'stopped');
});

test('late capture from a cancelled run cannot disturb a newly started monitor', async () => {
    const oldCapture = deferred();
    let requests = 0;
    const h = await harness({ captureResult: stream => ++requests === 1 ? oldCapture.promise : Promise.resolve(stream) });
    const oldStart = h.monitor.start();
    h.monitor.stop();
    assert.equal(await h.monitor.start(), true);
    const oldTrack = { stops: 0, stop() { this.stops += 1; } };
    oldCapture.resolve({ getTracks: () => [oldTrack] });
    assert.equal(await oldStart, false);
    assert.equal(oldTrack.stops, 1);
    assert.equal(h.monitor.getState().active, true);
    assert.equal(h.timers.size, 1);
    assert.equal(h.statuses.at(-1).type, 'listening');
    assert.deepEqual(h.tracks.map(track => track.stops), [0, 0]);
    h.monitor.stop();
});

test('active stop cancels sampling, disconnects analysis and closes capture once', async () => {
    const h = await harness({ closeResult: () => Promise.reject(new Error('Already closing')) });
    assert.equal(await h.monitor.start(), true);
    const stale = [...h.timers.values()][0].callback;
    assert.equal(h.connections.length, 1);
    assert.equal(h.connections[0], h.analyser);
    h.monitor.stop();
    h.monitor.stop();
    stale();
    await flush();
    assert.equal(h.timers.size, 0);
    assert.equal(h.levels.length, 0);
    assert.equal(h.source.disconnects, 1);
    assert.equal(h.analyser.disconnects, 1);
    assert.equal(h.audioContext.closes, 1);
    assert.deepEqual(h.tracks.map(track => track.stops), [1, 1]);
    assert.equal(h.monitor.getState().active, false);
});

test('permission denial resolves false with a recoverable status', async () => {
    let denied = true;
    const error = Object.assign(new Error('Denied'), { name: 'NotAllowedError' });
    const h = await harness({ captureResult: stream => denied ? Promise.reject(error) : Promise.resolve(stream) });
    assert.equal(await h.monitor.start(), false);
    assert.equal(h.statuses.at(-1).type, 'error');
    assert.match(h.statuses.at(-1).message, /permission was denied/);
    assert.equal(h.monitor.getState().preparing, false);
    assert.equal(h.counts().contextCalls, 0);
    denied = false;
    assert.equal(await h.monitor.start(), true);
    h.monitor.stop();
});

test('analysis uses the reduced sensitivity, saturates at 100 and reuses one buffer', async () => {
    const h = await harness();
    assert.equal(await h.monitor.start(), true);
    assert.equal(h.levels.length, 0);
    // RMS .02 previously displayed 20; RMS .1 previously displayed 100.
    // Float32 capture introduces small rounding errors below saturation.
    for (const [sample, expected] of [[0.02, 10], [0.05, 25], [0.1, 50], [0.2, 100], [-0.02, 10], [0, 0], [NaN, 0], [Infinity, 0]]) {
        h.setSample(sample);
        assert.equal(h.fireTimer().delay, 100);
        if (expected === 0 || expected === 100) assert.equal(h.levels.at(-1), expected);
        else assert.ok(Math.abs(h.levels.at(-1) - expected) < 0.0001, `RMS ${sample} should display ${expected}`);
        assert.equal(h.timers.size, 1);
    }
    assert.equal(h.buffers[0].length, 2048);
    assert.ok(h.buffers.every(buffer => buffer === h.buffers[0]));
    h.monitor.stop();
});

test('custom sample interval is retained and invalid intervals fall back to 100ms', async () => {
    for (const [sampleIntervalMs, expected] of [[250, 250], [NaN, 100], [0, 100], [-1, 100]]) {
        const h = await harness({ sampleIntervalMs });
        await h.monitor.start();
        assert.equal([...h.timers.values()][0].delay, expected);
        h.monitor.stop();
    }
});

test('analysis failure releases capture and reports an error instead of rescheduling', async () => {
    const h = await harness();
    await h.monitor.start();
    h.analyser.getFloatTimeDomainData = () => { throw new Error('Input disconnected'); };
    h.fireTimer();
    assert.equal(h.timers.size, 0);
    assert.equal(h.monitor.getState().active, false);
    assert.equal(h.audioContext.closes, 1);
    assert.deepEqual(h.tracks.map(track => track.stops), [1, 1]);
    assert.equal(h.statuses.at(-1).type, 'error');
    assert.match(h.statuses.at(-1).message, /Input disconnected/);
});

test('successful suspended resume starts sampling only after it completes', async () => {
    const resume = deferred();
    const h = await harness({ suspended: true, resumeResult: () => resume.promise });
    const started = h.monitor.start();
    await flush();
    assert.equal(h.monitor.getState().preparing, true);
    assert.equal(h.monitor.getState().active, false);
    assert.equal(h.timers.size, 0);
    resume.resolve();
    assert.equal(await started, true);
    assert.equal(h.audioContext.resumes, 1);
    assert.equal(h.monitor.getState().active, true);
    assert.equal(h.timers.size, 1);
    h.monitor.stop();
});

test('suspended context resumes before listening and resume rejection cleans up', async () => {
    const h = await harness({ suspended: true, resumeResult: () => Promise.reject(new Error('Resume blocked')) });
    assert.equal(await h.monitor.start(), false);
    assert.equal(h.audioContext.resumes, 1);
    assert.equal(h.audioContext.closes, 1);
    assert.equal(h.source.disconnects, 1);
    assert.equal(h.analyser.disconnects, 1);
    assert.deepEqual(h.tracks.map(track => track.stops), [1, 1]);
    assert.equal(h.timers.size, 0);
    assert.equal(h.statuses.at(-1).type, 'error');
    assert.match(h.statuses.at(-1).message, /Resume blocked/);
    assert.equal(h.monitor.getState().active, false);
    assert.equal(h.monitor.getState().preparing, false);
});

test('stop during context creation closes a late context and cannot reactivate', async () => {
    const context = deferred();
    const h = await harness({ contextResult: () => context.promise });
    const started = h.monitor.start();
    await flush();
    assert.equal(h.counts().contextCalls, 1);
    h.monitor.stop();
    context.resolve(h.audioContext);
    assert.equal(await started, false);
    assert.equal(h.audioContext.closes, 1);
    assert.deepEqual(h.tracks.map(track => track.stops), [1, 1]);
    assert.equal(h.monitor.getState().active, false);
    assert.equal(h.timers.size, 0);
});

test('stop while resume is pending cancels late completion', async () => {
    const resume = deferred();
    const h = await harness({ suspended: true, resumeResult: () => resume.promise });
    const started = h.monitor.start();
    await flush();
    assert.equal(h.audioContext.resumes, 1);
    h.monitor.stop();
    resume.resolve();
    assert.equal(await started, false);
    assert.equal(h.audioContext.closes, 1);
    assert.equal(h.timers.size, 0);
    assert.equal(h.monitor.getState().active, false);
    assert.equal(h.statuses.at(-1).type, 'stopped');
});

test('missing browser APIs fail only on explicit start', async () => {
    const module = new vm.SourceTextModule(fs.readFileSync(path.join(__dirname, '..', 'inputMonitor.js'), 'utf8'), { context: vm.createContext({}) });
    await module.link(() => { throw new Error('Unexpected import'); });
    await module.evaluate();
    const statuses = [];
    const monitor = module.namespace.createInputMonitor({ onStatus: status => statuses.push(status) });
    assert.equal(statuses.length, 0);
    assert.equal(await monitor.start(), false);
    assert.equal(statuses.at(-1).type, 'error');
    assert.match(statuses.at(-1).message, /unavailable/);
    assert.equal(monitor.getState().active, false);
});
