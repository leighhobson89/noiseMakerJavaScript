import { DEFAULT_SETTINGS, validateSettings, calculateMood } from './constantsAndGlobalVars.js';
import { SOUND_ENGINES } from './soundCatalog.js';
import { createSoundPlayer } from './soundPlayer.js';
import { createInputMonitor } from './inputMonitor.js';
import { createRunPlan, validateRunPlan, MAX_RUN_SECONDS } from './runPlan.js';

export function createSessionController({
    playerFactory = createSoundPlayer, inputFactory = createInputMonitor,
    now = () => performance.now(),
    schedule = (callback, delay) => setTimeout(callback, delay),
    cancel = timer => clearTimeout(timer), scheduleRun = schedule, cancelRun = cancel,
    random = Math.random, onChange = () => {}
} = {}) {
    let generation = 0, timer = null, disposed = false, running = false, pendingStartup = null;
    let runTimer = null, runGeneration = 0, runDeadline = null, rotationDeadline = null;
    const state = {
        engineId: 'hammer', mode: 'combined', phase: 'idle', settings: { ...DEFAULT_SETTINGS },
        remainingSec: null, runRemainingSec: null, runPlan: createRunPlan(), level: 0, average: 0, mood: 0, history: [], sessions: 0,
        status: 'Ready. Choose a sound and press Play.', audioStatus: '', error: null
    };
    const snapshot = () => ({ ...state, settings: { ...state.settings }, runPlan: { ...state.runPlan, engineIds: [...state.runPlan.engineIds] }, history: [...state.history], running });
    const publish = () => { if (!disposed) onChange(snapshot()); };
    const unitRandom = () => { const n = random(); return Number.isFinite(n) ? Math.max(0, Math.min(1 - Number.EPSILON, n)) : 0; };
    const duration = (min, max) => min + unitRandom() * (max - min);
    const live = token => !disposed && running && token === generation && (runDeadline === null || now() < runDeadline);

    const player = playerFactory({ random, onStatus(event) {
        state.audioStatus = event.message;
        if (event.type === 'error') halt(event.message);
        else publish();
    } });
    const input = inputFactory({ onLevel(level) {
        if (!running || !['armed', 'cooldown'].includes(state.phase) || state.mode === 'timer') return;
        if (player.getState().activeVoices > 0) return;
        state.level = Math.max(0, Math.min(100, Number.isFinite(level) ? level : 0));
        state.history.push(state.level);
        if (state.history.length > 50) state.history.shift();
        let sum = 0, weights = 0;
        state.history.forEach((value, index) => {
            const weight = index >= state.history.length - 10 ? 2 : 1;
            sum += value * weight; weights += weight;
        });
        const recent = sum / weights;
        state.average = state.history.length === 1 ? recent : (state.average * 2 + recent) / 3;
        state.mood = calculateMood(state.average, state.settings.threshold);
        if (state.level > state.settings.threshold && (state.mood === 2 || state.level > state.settings.threshold * 3)) beginSession();
        else publish();
    }, onStatus(event) {
        if (event.type === 'error') halt(event.message);
    } });

    function clearTimer() { if (timer !== null) cancel(timer); timer = null; }

    function clearRun() {
        runGeneration += 1;
        if (runTimer !== null) cancelRun(runTimer);
        runTimer = null; runDeadline = null; rotationDeadline = null;
    }

    function nextRotation() {
        const { minRotationSec, maxRotationSec } = state.runPlan;
        return now() + (minRotationSec + Math.floor(unitRandom() * (maxRotationSec - minRotationSec + 1))) * 1000;
    }

    function updateRun(token) {
        if (disposed || !running || token !== runGeneration || runDeadline === null) return;
        runTimer = null;
        const remaining = runDeadline - now();
        state.runRemainingSec = Math.max(0, Math.ceil(remaining / 1000));
        if (remaining <= 0) { halt(null, 'Run time completed.'); return; }
        if (rotationDeadline !== null && now() >= rotationDeadline) {
            const choices = state.runPlan.engineIds.filter(id => id !== state.engineId);
            rotationDeadline = nextRotation();
            if (choices.length) selectEngine(choices[Math.floor(unitRandom() * choices.length)]);
        }
        if (!running || token !== runGeneration) return;
        publish();
        if (running && token === runGeneration) {
            const delay = Math.min(1000, runDeadline - now(), rotationDeadline === null ? Infinity : rotationDeadline - now());
            runTimer = scheduleRun(() => updateRun(token), Math.max(1, delay));
        }
    }

    function startRunClock() {
        clearRun();
        const token = runGeneration;
        runDeadline = now() + state.runPlan.durationSec * 1000;
        rotationDeadline = state.runPlan.rotationEnabled ? nextRotation() : null;
        state.runRemainingSec = state.runPlan.durationSec;
        updateRun(token);
    }

    function adjustRun(seconds) {
        if (!running || runDeadline === null || !Number.isSafeInteger(seconds)) return false;
        if (runDeadline <= now()) { halt(null, 'Run time completed.'); return false; }
        const remaining = runDeadline - now() + seconds * 1000;
        if (remaining > MAX_RUN_SECONDS * 1000) return false;
        if (runTimer !== null) cancelRun(runTimer);
        runTimer = null;
        runDeadline = now() + Math.max(0, remaining);
        updateRun(runGeneration);
        return true;
    }

    function nextGeneration() {
        generation += 1;
        if (pendingStartup) {
            const cancelled = pendingStartup;
            pendingStartup = null;
            cancelled.resolve(false);
        }
        return generation;
    }

    function halt(error = null, message = null) {
        nextGeneration(); running = false; clearTimer(); clearRun();
        input.stop(); player.stop();
        state.phase = error ? 'error' : 'idle'; state.remainingSec = null; state.runRemainingSec = message ? 0 : null; state.level = 0;
        state.error = error; state.status = error || message || 'Stopped. Press Play to start again.';
        publish();
    }

    function countdown(seconds, token, complete) {
        const deadline = now() + seconds * 1000;
        const tick = () => {
            if (!live(token)) return;
            const remaining = Math.max(0, deadline - now());
            state.remainingSec = Math.ceil(remaining / 1000);
            if (remaining === 0) { timer = null; complete(); return; }
            publish();
            if (live(token)) timer = schedule(tick, Math.min(250, remaining));
        };
        tick();
    }

    function cooldown(token) {
        if (!live(token)) return;
        state.phase = state.mode === 'listen' ? 'armed' : 'cooldown'; state.remainingSec = null;
        state.status = state.mode === 'listen' ? 'Listening for activity.' : state.mode === 'combined' ? 'Listening during cooldown.' : 'Waiting for the next session.';
        if (state.mode === 'listen') { publish(); return; }
        countdown(duration(state.settings.minWaitSec, state.settings.maxWaitSec), token, () => {
            if (state.mode === 'timer' || state.mood === 2 || (state.mood === 1 && unitRandom() < state.average / state.settings.threshold)) beginSession();
            else cooldown(token);
        });
    }

    async function waitForNext(token) {
        if (!live(token)) return false;
        state.remainingSec = null;
        if (state.mode !== 'timer') {
            state.phase = 'preparing'; state.status = 'Preparing microphone…'; publish();
            if (!live(token)) return false;
            let ready;
            try {
                ready = await input.start();
            } catch (error) {
                if (live(token)) halt(`Cannot prepare microphone: ${error?.message || 'input is unavailable.'}`);
                return false;
            }
            if (!live(token)) return false;
            if (!ready) { halt(state.error || 'Microphone unavailable. Choose Timer mode to continue without it.'); return false; }
        }
        cooldown(token);
        return live(token) && ['armed', 'cooldown'].includes(state.phase);
    }

    function start() {
        if (disposed) return Promise.resolve(false);
        const token = nextGeneration();
        running = false;
        clearTimer(); input.stop(); player.stop();
        if (disposed || token !== generation) return Promise.resolve(false);
        running = true;
        state.error = null; state.audioStatus = ''; state.remainingSec = null;
        state.level = 0; state.average = 0; state.mood = 0; state.history = [];
        startRunClock();
        if (!live(token)) return Promise.resolve(false);
        const result = new Promise(resolve => { pendingStartup = { token, resolve }; });
        const complete = ready => {
            if (pendingStartup?.token !== token) return;
            const pending = pendingStartup;
            pendingStartup = null;
            pending.resolve(Boolean(ready && live(token)));
        };
        void waitForNext(token).then(complete, error => {
            if (live(token)) halt(error?.message || 'Cannot start the selected mode.');
            complete(false);
        });
        return result;
    }

    function beginSession() {
        if (disposed) return false;
        const newRun = !running;
        running = true;
        const token = nextGeneration();
        clearTimer(); input.stop();
        if (newRun) startRunClock();
        if (!live(token)) return false;
        state.phase = 'playing'; state.error = null; state.sessions += 1;
        state.status = `Playing ${SOUND_ENGINES[state.engineId].label.toLowerCase()}.`; state.remainingSec = null;
        player.start(state.engineId);
        if (!live(token)) return false;
        countdown(duration(state.settings.minSessionSec, state.settings.maxSessionSec), token, () => {
            player.stop({ graceful: true });
            if (live(token)) void waitForNext(token);
        });
        return true;
    }

    function selectEngine(engineId) {
        if (disposed || !Object.prototype.hasOwnProperty.call(SOUND_ENGINES, engineId)) return false;
        if (engineId === state.engineId) return true;
        player.stop(); state.engineId = engineId; state.audioStatus = ''; state.error = null;
        if (running && state.phase === 'playing') beginSession();
        else {
            if (!running) { state.phase = 'idle'; state.status = `${SOUND_ENGINES[engineId].label} selected. Press Play to start.`; }
            publish();
        }
        return true;
    }

    function setMode(mode) {
        if (disposed || !['timer', 'listen', 'combined'].includes(mode)) return false;
        if (mode === state.mode) return true;
        state.mode = mode; state.error = null;
        state.history = []; state.level = 0; state.average = 0; state.mood = 0;
        if (running && state.phase !== 'playing') {
            const token = nextGeneration();
            clearTimer(); input.stop(); void waitForNext(token);
        } else publish();
        return true;
    }

    function configure(candidate) {
        const result = validateSettings(candidate);
        if (!disposed && result.valid) { state.settings = { ...result.value }; publish(); }
        return result;
    }

    function configureRun(candidate) {
        const result = validateRunPlan(candidate);
        if (running || disposed) return { ...result, valid: false, errors: { ...result.errors, run: 'Stop the run before changing its plan.' } };
        if (result.valid) {
            state.runPlan = { ...result.value, engineIds: [...result.value.engineIds] };
            state.runRemainingSec = null;
            publish();
        }
        return result;
    }

    function dispose() {
        if (disposed) return;
        halt(); disposed = true; player.dispose();
    }

    return { start, play: beginSession, stop: () => halt(), selectEngine, setMode, configure, configureRun, adjustRun, dispose, getState: snapshot };
}
