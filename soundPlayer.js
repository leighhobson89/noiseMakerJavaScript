import { SOUND_ENGINES } from './soundCatalog.js';

// HTMLAudio is a small transport scaffold. Clip transitions are not gapless;
// precise crossfades and loop points belong in a future Web Audio transport.
export function createSoundPlayer({
    createAudio = url => new Audio(url),
    schedule = (callback, delay) => setTimeout(callback, delay),
    cancel = timer => clearTimeout(timer),
    now = () => performance.now(),
    random = Math.random,
    onStatus = () => {}
} = {}) {
    let epoch = 0;
    let engine = null;
    let phase = 'idle';
    let disposed = false;
    let lastClipId = null;
    let unavailable = new Set();
    let phraseBag = [];
    let clipsRemaining = 0;
    let phraseRhythm = null;
    let strikeRate = null;
    let finishingPhrase = false;
    const voices = new Set();
    const timers = new Set();

    const current = token => !disposed && token === epoch && engine !== null;
    const unitRandom = () => {
        const value = random();
        return Number.isFinite(value) ? Math.max(0, Math.min(1 - Number.EPSILON, value)) : 0;
    };

    function status(type, message, engineId = engine?.id ?? null, assetUrl) {
        onStatus({ type, message, engineId, ...(assetUrl ? { assetUrl } : {}) });
    }

    function removeVoice(voice) {
        voice.settled = true;
        voices.delete(voice);
        const audio = voice.audio;
        audio.onended = null;
        audio.onerror = null;
        try { audio.pause(); } catch { /* The element may not have initialized. */ }
        try { audio.currentTime = 0; } catch { /* No seekable media yet. */ }
        audio.loop = false;
        try {
            if (typeof audio.removeAttribute === 'function') audio.removeAttribute('src');
            if (typeof audio.load === 'function') audio.load();
        } catch { /* A detached element still has its handlers and voice cleared. */ }
    }

    function clearTransport() {
        epoch += 1;
        for (const timer of timers) cancel(timer);
        timers.clear();
        for (const voice of [...voices]) removeVoice(voice);
    }

    function finish(token) {
        if (!current(token)) return;
        const engineId = engine.id;
        engine = null;
        phase = 'idle';
        status('stopped', 'Stopped.', engineId);
    }

    function abort(token, clip, error) {
        if (!current(token)) return;
        const engineId = engine.id;
        const label = engine.label;
        clearTransport();
        engine = null;
        phase = 'idle';
        const blocked = error?.name === 'NotAllowedError';
        status('error', blocked
            ? `Playback was blocked. Tap the play button to start ${label.toLowerCase()}.`
            : `Cannot play ${label.toLowerCase()}: required sound is unavailable or unreadable (${clip.url}).`,
        engineId, clip.url);
    }

    function optionalFailure(token, clip, error, recover) {
        if (!current(token)) return;
        if (error?.name === 'NotAllowedError') {
            abort(token, clip, error);
            return;
        }
        unavailable.add(clip.id);
        status('warning', `Optional sound unavailable (${clip.url}); continuing without it.`, engine.id, clip.url);
        if (current(token)) recover();
    }

    function playClip(token, clip, { loop = false, volume = 1, started = () => {}, next, failed, clipPhase }) {
        if (!current(token)) return;
        phase = clipPhase;
        let audio;
        try {
            audio = createAudio(clip.url);
        } catch (error) {
            failed(error);
            return;
        }
        const voice = { audio, settled: false };
        voices.add(voice);
        audio.loop = loop;
        audio.volume = volume;
        const alive = () => current(token) && !voice.settled && voices.has(voice);
        const fail = error => {
            if (!alive()) return;
            removeVoice(voice);
            failed(error);
        };
        audio.onerror = event => fail(audio.error || event);
        audio.onended = () => {
            if (!alive()) return;
            removeVoice(voice);
            next();
        };
        try {
            Promise.resolve(audio.play()).then(() => {
                const description = { start: 'starting', loop: 'running', sequence: 'playing', end: 'finishing' }[clipPhase];
                if (alive()) {
                    started();
                    status('playing', `${engine.label}: ${description}.`, engine.id, clip.url);
                }
            }).catch(fail);
        } catch (error) {
            fail(error);
        }
    }

    function loopTool(token) {
        if (!current(token)) return;
        const clip = engine.loop;
        playClip(token, clip, {
            loop: true,
            clipPhase: 'loop',
            // An unexpected loop ending is terminal, never a tight retry loop.
            next: () => finish(token),
            failed: error => abort(token, clip, error)
        });
    }

    function playOneShot(token, first = false) {
        if (!current(token)) return;
        let candidates = engine.clips.filter(clip => !unavailable.has(clip.id));
        // Check a required clip first, before using optional hammer variants.
        if (first) candidates = candidates.filter(clip => !clip.optional);
        if (candidates.length > 1) candidates = candidates.filter(clip => clip.id !== lastClipId);
        if (candidates.length === 0) {
            abort(token, engine.clips[0]);
            return;
        }
        const clip = candidates[Math.floor(unitRandom() * candidates.length)];
        playClip(token, clip, {
            clipPhase: 'sequence',
            next: () => {
                if (!current(token)) return;
                lastClipId = clip.id;
                phase = 'gap';
                const { min, max } = engine.gapMs;
                const delay = min + Math.floor(unitRandom() * (max - min + 1));
                const timer = schedule(() => {
                    timers.delete(timer);
                    if (current(token)) playOneShot(token);
                }, delay);
                timers.add(timer);
            },
            failed: error => clip.optional
                ? optionalFailure(token, clip, error, () => playOneShot(token))
                : abort(token, clip, error)
        });
    }

    function randomInt({ min, max }) {
        return min + Math.floor(unitRandom() * (max - min + 1));
    }

    function playSustain(token, first = false) {
        if (!current(token)) return;
        if (first) phraseBag = [...engine.clips];
        let clip = first ? engine.loop : null;
        if (!clip) {
            phraseBag = phraseBag.filter(item => !unavailable.has(item.id));
            if (!phraseBag.length) phraseBag = engine.clips.filter(item => !unavailable.has(item.id));
            const choices = phraseBag.length > 1 ? phraseBag.filter(item => item.id !== lastClipId) : phraseBag;
            clip = choices[Math.floor(unitRandom() * choices.length)] || engine.loop;
        }
        phraseBag = phraseBag.filter(item => item.id !== clip.id);
        playClip(token, clip, {
            clipPhase: 'sequence',
            next: () => {
                if (!current(token)) return;
                lastClipId = clip.id;
                if (finishingPhrase) finish(token);
                else playSustain(token);
            },
            failed: error => clip.optional
                ? optionalFailure(token, clip, error, () => playSustain(token))
                : abort(token, clip, error)
        });
    }

    function playPhrase(token) {
        if (!current(token)) return;
        if (clipsRemaining === 0) {
            clipsRemaining = randomInt(engine.phraseLength);
            if (engine.cadenceHz) {
                const { min, max } = engine.cadenceHz;
                strikeRate = min + unitRandom() * (max - min);
            } else {
                phraseRhythm = engine.rhythms[Math.floor(unitRandom() * engine.rhythms.length)];
            }
        }
        phraseBag = phraseBag.filter(clip => !unavailable.has(clip.id));
        if (!phraseBag.length) phraseBag = engine.clips.filter(clip => !unavailable.has(clip.id));
        if (!phraseBag.length) {
            abort(token, engine.clips[0]);
            return;
        }
        // Draw each recording once before refilling. Avoid a repeat across refills.
        const choices = phraseBag.length > 1 ? phraseBag.filter(clip => clip.id !== lastClipId) : phraseBag;
        const clip = choices[Math.floor(unitRandom() * choices.length)];
        phraseBag = phraseBag.filter(item => item.id !== clip.id);
        let startedAt = now();
        playClip(token, clip, {
            clipPhase: 'sequence',
            volume: 0.82 + unitRandom() * 0.18,
            started: () => { startedAt = now(); },
            next: () => {
                if (!current(token)) return;
                if (finishingPhrase) { finish(token); return; }
                lastClipId = clip.id;
                clipsRemaining -= 1;
                phase = 'gap';
                let delay;
                if (engine.cadenceHz) {
                    const { min, max } = engine.cadenceHz;
                    // Vary each strike around the phrase tempo. At phrase boundaries,
                    // leave a longer beat while staying within the requested rate.
                    const rate = clipsRemaining
                        ? Math.max(min, Math.min(max, strikeRate + (unitRandom() - 0.5) * 0.3))
                        : min + unitRandom() * Math.min(0.7, max - min);
                    const period = Math.max(Math.ceil(1000 / max), Math.min(Math.floor(1000 / min), 1000 / rate));
                    delay = Math.max(0, Math.ceil(period - (now() - startedAt)));
                } else {
                    delay = randomInt(clipsRemaining ? phraseRhythm : engine.restMs);
                }
                const timer = schedule(() => {
                    timers.delete(timer);
                    if (current(token)) playPhrase(token);
                }, delay);
                timers.add(timer);
            },
            failed: error => finishingPhrase
                ? finish(token)
                : clip.optional
                    ? optionalFailure(token, clip, error, () => playPhrase(token))
                    : abort(token, clip, error)
        });
    }

    function start(engineId) {
        if (disposed) return false;
        clearTransport();
        engine = Object.prototype.hasOwnProperty.call(SOUND_ENGINES, engineId) ? SOUND_ENGINES[engineId] : null;
        phase = 'idle';
        lastClipId = null;
        unavailable = new Set();
        phraseBag = [];
        clipsRemaining = 0;
        phraseRhythm = null;
        strikeRate = null;
        finishingPhrase = false;
        if (!engine) {
            status('error', `Unknown sound: ${engineId}.`, engineId);
            return false;
        }
        const token = epoch;
        if (engine.kind === 'sustain') {
            playSustain(token, true);
        } else if (engine.kind === 'phrase') {
            playPhrase(token);
        } else if (engine.kind === 'oneShot') {
            playOneShot(token, true);
        } else {
            const clip = engine.start;
            playClip(token, clip, {
                clipPhase: 'start',
                next: () => loopTool(token),
                failed: error => optionalFailure(token, clip, error, () => loopTool(token))
            });
        }
        return true;
    }

    function stop({ graceful = false } = {}) {
        if (disposed) return;
        const previous = engine;
        const wasEnding = phase === 'end';
        if (graceful && previous?.finishClipOnStop && phase === 'sequence' && voices.size) {
            finishingPhrase = true;
            return;
        }
        clearTransport();
        engine = null;
        phase = 'idle';
        if (graceful && previous?.kind === 'loop' && !wasEnding) {
            engine = previous;
            const token = epoch;
            const clip = engine.end;
            playClip(token, clip, {
                clipPhase: 'end',
                next: () => finish(token),
                failed: error => optionalFailure(token, clip, error, () => finish(token))
            });
        } else if (previous) {
            status('stopped', 'Stopped.', previous.id);
        }
    }

    function dispose() {
        if (disposed) return;
        clearTransport();
        engine = null;
        phase = 'disposed';
        disposed = true;
    }

    return {
        start,
        stop,
        dispose,
        getState: () => ({ engineId: engine?.id ?? null, phase, activeVoices: voices.size })
    };
}
