// Input levels use RMS * 500, clamped to 0–100.
// This relative scale is not physical sound-pressure decibels.
// Browser APIs are resolved only after an explicit start().
export function createInputMonitor({
    getUserMedia = constraints => {
        const devices = globalThis.navigator?.mediaDevices;
        if (!devices?.getUserMedia) throw new Error('Microphone input is unavailable in this browser.');
        return devices.getUserMedia(constraints);
    },
    createAudioContext = () => {
        const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Context) throw new Error('Audio analysis is unavailable in this browser.');
        return new Context();
    },
    schedule = (callback, delay) => setTimeout(callback, delay),
    cancel = timer => clearTimeout(timer),
    onLevel = () => {},
    onStatus = () => {},
    sampleIntervalMs = 100
} = {}) {
    const interval = Number.isFinite(sampleIntervalMs) && sampleIntervalMs > 0 ? sampleIntervalMs : 100;
    let generation = 0;
    let active = false;
    let preparing = false;
    let currentRun = null;
    let pendingStart = null;

    function status(type, message) {
        // A consumer's status handler must not strand owned capture resources.
        try { onStatus({ type, message }); } catch { /* Capture remains cancellable. */ }
    }

    const isCurrent = run => currentRun === run && generation === run.generation;

    function release(run) {
        if (!run) return;
        if (run.timer !== null) {
            try { cancel(run.timer); } catch { /* Continue releasing other resources. */ }
            run.timer = null;
        }
        for (const name of ['source', 'analyser']) {
            const node = run[name];
            run[name] = null;
            try { node?.disconnect(); } catch { /* The node may already be disconnected. */ }
        }
        const stream = run.stream;
        run.stream = null;
        try {
            for (const track of stream?.getTracks() || []) {
                try { track.stop(); } catch { /* Stop all remaining tracks as well. */ }
            }
        } catch { /* An unavailable stream must not prevent context cleanup. */ }
        const context = run.context;
        run.context = null;
        if (context && context.state !== 'closed') {
            try { Promise.resolve(context.close()).catch(() => {}); } catch { /* Already unavailable. */ }
        }
        run.samples = null;
    }

    function fail(run, error) {
        if (!isCurrent(run)) {
            release(run);
            return;
        }
        generation += 1;
        active = false;
        preparing = false;
        currentRun = null;
        release(run);
        const denied = error?.name === 'NotAllowedError' || error?.name === 'SecurityError';
        const missing = error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError';
        status('error', denied
            ? 'Microphone permission was denied. Enable access and try listening again.'
            : missing
                ? 'No microphone was found. Connect an input device and try again.'
                : `Cannot listen: ${error?.message || 'microphone input is unavailable.'}`);
    }

    function queueSample(run) {
        if (!isCurrent(run) || !active) return;
        run.timer = schedule(() => {
            if (!isCurrent(run) || !active) return;
            run.timer = null;
            try {
                run.analyser.getFloatTimeDomainData(run.samples);
                let sumSquares = 0;
                for (const sample of run.samples) {
                    if (Number.isFinite(sample)) sumSquares += sample * sample;
                }
                const level = Math.min(100, Math.max(0, Math.sqrt(sumSquares / run.samples.length) * 500));
                onLevel(level);
                queueSample(run);
            } catch (error) {
                fail(run, error);
            }
        }, interval);
    }

    function start() {
        if (active) return Promise.resolve(true);
        if (pendingStart) return pendingStart;
        const run = {
            generation: ++generation,
            stream: null, context: null, source: null, analyser: null, samples: null, timer: null
        };
        currentRun = run;
        preparing = true;
        status('preparing', 'Preparing microphone input…');

        const task = (async () => {
            try {
                if (!isCurrent(run)) return false;
                run.stream = await getUserMedia({ audio: true });
                if (!isCurrent(run)) { release(run); return false; }
                run.context = await createAudioContext();
                if (!isCurrent(run)) { release(run); return false; }
                run.source = run.context.createMediaStreamSource(run.stream);
                run.analyser = run.context.createAnalyser();
                run.analyser.fftSize = 2048;
                run.samples = new Float32Array(run.analyser.fftSize);
                // Analysis only: do not route microphone input to the speakers.
                run.source.connect(run.analyser);
                if (run.context.state === 'suspended') await run.context.resume();
                if (!isCurrent(run)) { release(run); return false; }
                preparing = false;
                active = true;
                status('listening', 'Listening to relative input level.');
                if (!isCurrent(run)) { release(run); return false; }
                queueSample(run);
                return true;
            } catch (error) {
                fail(run, error);
                return false;
            }
        })();
        pendingStart = task;
        task.then(() => { if (pendingStart === task) pendingStart = null; });
        return task;
    }

    function stop() {
        const changed = currentRun !== null || active || preparing;
        const run = currentRun;
        generation += 1;
        currentRun = null;
        pendingStart = null;
        active = false;
        preparing = false;
        release(run);
        if (changed) status('stopped', 'Microphone input stopped.');
    }

    return { start, stop, getState: () => ({ active, preparing }) };
}
