const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const flush = () => new Promise(setImmediate);

async function harness({ random = () => 0, playResult } = {}) {
    const context = vm.createContext({ console });
    const catalog = new vm.SourceTextModule(fs.readFileSync(path.join(root, 'soundCatalog.js'), 'utf8'), { context });
    const module = new vm.SourceTextModule(fs.readFileSync(path.join(root, 'soundPlayer.js'), 'utf8'), { context });
    await catalog.link(() => { throw new Error('Unexpected catalog import'); });
    await catalog.evaluate();
    await module.link(specifier => {
        assert.equal(specifier, './soundCatalog.js');
        return catalog;
    });
    await module.evaluate();
    const audios = [], statuses = [], timers = new Map();
    let nextTimer = 0;
    let clock = 0;
    const player = module.namespace.createSoundPlayer({
        random,
        now: () => clock,
        onStatus: status => statuses.push(status),
        schedule: (callback, delay) => {
            const id = ++nextTimer;
            timers.set(id, { callback, delay });
            return id;
        },
        cancel: id => timers.delete(id),
        createAudio: url => {
            const audio = {
                url, paused: true, currentTime: 0, loop: false, onended: null, onerror: null,
                play() { this.paused = false; return playResult ? playResult(this) : Promise.resolve(); },
                pause() { this.paused = true; },
                removeAttribute(name) { assert.equal(name, 'src'); this.removed = true; },
                load() { this.loaded = true; },
                end(elapsedMs = 0) { clock += elapsedMs; this.onended?.(); },
                fail() { this.error = { code: 4 }; this.onerror?.({ type: 'error' }); }
            };
            audios.push(audio);
            return audio;
        }
    });
    return {
        player, audios, statuses, timers, catalog: catalog.namespace.SOUND_ENGINES,
        fireTimer() {
            const [id, timer] = timers.entries().next().value;
            timers.delete(id);
            clock += timer.delay;
            timer.callback();
            return timer;
        }
    };
}

test('catalog declares supplied placeholder files and existing dog files', async () => {
    const { catalog } = await harness();
    assert.equal(catalog.yappyDog.clips.length, 8);
    assert.equal(catalog.yappyDog.clips[0].url, './resources/sounds/dog1.mp3');
    assert.equal(catalog.orbitalSander.loop.url, './resources/sounds/orbital-sander/loop.mp3');
    assert.equal(catalog.drill.clips.length, 10);
    assert.equal(catalog.drill.clips[0].url, './resources/sounds/drill/drill_1.mp3');
    assert.equal(catalog.drill.clips[9].url, './resources/sounds/drill/drillWall_5.mp3');
    assert.equal(catalog.drill.clips[0].optional, false);
    assert.equal(catalog.vibratingDrill.clips.length, 10);
    assert.equal(catalog.vibratingDrill.clips[0].url, './resources/sounds/drillVibrate/vibratingDrill01.mp3');
    assert.equal(catalog.vibratingDrill.clips[9].url, './resources/sounds/drillVibrate/vibratingDrill10.mp3');
    assert.equal(catalog.hammer.clips.length, 31);
    assert.equal(catalog.hammer.clips[0].url, './resources/sounds/hammer/hammerStrike1_1.mp3');
    assert.equal(catalog.hammer.clips[30].url, './resources/sounds/hammer/hammerStrike2_35.mp3');
    assert.equal(catalog.hammer.clips[0].optional, false);
    assert.equal(catalog.hammer.clips[3].optional, true);
    assert.ok(Object.isFrozen(catalog));
});

test('dog sequences wait for ended, use bounded gaps, and avoid immediate repeats', async () => {
    const { player, audios, timers, fireTimer } = await harness();
    assert.equal(player.start('yappyDog'), true);
    assert.equal(audios.length, 1);
    assert.equal(timers.size, 0);
    await flush();
    assert.equal(audios.length, 1);
    audios[0].end();
    assert.equal(audios[0].paused, true);
    assert.equal(audios[0].onended, null);
    assert.equal(timers.size, 1);
    assert.equal([...timers.values()][0].delay, 150);
    assert.equal(player.getState().activeVoices, 0);
    fireTimer();
    assert.equal(audios.length, 2);
    assert.notEqual(audios[1].url, audios[0].url);
    assert.equal(player.getState().activeVoices, 1);
});

test('random boundary values stay within sample and gap bounds', async () => {
    const { player, audios, timers, fireTimer } = await harness({ random: () => 1 });
    player.start('yappyDog');
    assert.match(audios[0].url, /dog8\.mp3$/);
    audios[0].end();
    assert.equal([...timers.values()][0].delay, 650);
    fireTimer();
    assert.match(audios[1].url, /dog7\.mp3$/);
});

test('sander plays the standard then variations and finishes the current clip on natural stop', async () => {
    const { player, audios, catalog } = await harness();
    assert.equal(catalog.orbitalSander.clips.length, 5);
    player.start('orbitalSander');
    assert.match(audios[0].url, /orbital-sander\/loop\.mp3$/);
    for (let i = 0; i < 4; i++) audios[i].end();
    assert.equal(new Set(audios.map(audio => audio.url)).size, 5);
    assert.match(audios[1].url, /sanderVariation01\.mp3$/);
    player.stop({ graceful: true });
    assert.equal(audios[4].paused, false);
    audios[4].end();
    assert.equal(player.getState().phase, 'idle');
    assert.equal(player.getState().activeVoices, 0);
    assert.equal(audios.length, 5);
});

test('missing sander variations are skipped and the standard remains available', async () => {
    const { player, audios, statuses, timers } = await harness();
    player.start('orbitalSander');
    audios[0].end();
    for (let i = 1; i <= 4; i++) audios[i].fail();
    assert.match(audios[5].url, /orbital-sander\/loop\.mp3$/);
    assert.equal(statuses.filter(status => status.type === 'warning').length, 4);
    assert.equal(statuses.filter(status => status.type === 'error').length, 0);
    assert.equal(timers.size, 0);
});

test('hard Stop cancels a finishing sander clip and ignores its late end', async () => {
    const { player, audios } = await harness();
    player.start('orbitalSander');
    const lateEnd = audios[0].onended;
    player.stop({ graceful: true });
    player.stop();
    lateEnd();
    assert.equal(audios.length, 1);
    assert.equal(audios[0].paused, true);
    assert.equal(player.getState().phase, 'idle');
    assert.equal(player.getState().activeVoices, 0);
});

test('missing required sander standard reports its filename once and does not retry', async () => {
    const { player, audios, statuses, timers } = await harness();
    player.start('orbitalSander');
    const repeatedError = audios[0].onerror;
    audios[0].fail();
    repeatedError({ type: 'error' });
    await flush();
    const errors = statuses.filter(status => status.type === 'error');
    assert.equal(errors.length, 1);
    assert.match(errors[0].message, /required sound.*orbital-sander\/loop\.mp3/);
    assert.equal(player.getState().phase, 'idle');
    assert.equal(audios.length, 1);
    assert.equal(timers.size, 0);
});

test('missing required hammer strike stops the phrase', async () => {
    const { player, audios, statuses, timers } = await harness();
    player.start('hammer');
    assert.match(audios[0].url, /hammerStrike1_1\.mp3$/);
    audios[0].fail();
    assert.equal(player.getState().phase, 'idle');
    assert.equal(statuses.filter(status => status.type === 'error').length, 1);
    assert.equal(timers.size, 0);
    assert.equal(audios.length, 1);
});

test('missing hammer variants are skipped once and required strike continues', async () => {
    const { player, audios, statuses, timers, fireTimer } = await harness();
    player.start('hammer');
    audios[0].end();
    const delay = [...timers.values()][0].delay;
    assert.ok(delay >= 334 && delay <= 666);
    fireTimer();
    for (let i = 1; i <= 30; i++) audios[i].fail();
    assert.match(audios[31].url, /hammerStrike1_1\.mp3$/);
    assert.equal(statuses.filter(status => status.type === 'warning').length, 30);
    assert.equal(player.getState().activeVoices, 1);
    audios[31].end();
    fireTimer();
    assert.match(audios[32].url, /hammerStrike1_1\.mp3$/);
    assert.equal(statuses.filter(status => status.type === 'warning').length, 30);
});

test('hammer draws the full bank without repeats and inserts phrase rests', async () => {
    const { player, audios, timers, fireTimer } = await harness();
    player.start('hammer');
    const seen = new Set();
    for (let i = 0; i < 31; i++) {
        assert.equal(player.getState().activeVoices, 1);
        seen.add(audios[i].url);
        assert.ok(audios[i].volume >= 0.82 && audios[i].volume <= 1);
        audios[i].end();
        const delay = [...timers.values()][0].delay;
        assert.ok(delay >= 334 && delay <= 666);
        fireTimer();
    }
    assert.equal(seen.size, 31);
    assert.notEqual(audios[31].url, audios[30].url);
    player.stop();
    assert.equal(timers.size, 0);
});

test('hammer tempo uses start to start spacing and respects rate bounds', async () => {
    for (const random of [() => 0, () => 0.999]) {
        const { player, audios, timers, fireTimer } = await harness({ random });
        player.start('hammer');
        for (let i = 0; i < 12; i++) {
            audios[i].end(150);
            const delay = [...timers.values()][0].delay;
            assert.ok(delay + 150 >= 334 && delay + 150 <= 666);
            fireTimer();
        }
        player.stop();
    }
});

test('drill sequences all five dry and five wall clips with rests and finishes the current clip', async () => {
    const { player, audios, timers, fireTimer } = await harness();
    player.start('drill');
    const seen = new Set();
    for (let i = 0; i < 10; i++) {
        seen.add(audios[i].url);
        audios[i].end();
        assert.equal([...timers.values()][0].delay, 800);
        fireTimer();
    }
    assert.equal(seen.size, 10);
    player.stop({ graceful: true });
    assert.equal(player.getState().activeVoices, 1);
    audios[10].end();
    assert.equal(player.getState().phase, 'idle');
    assert.equal(timers.size, 0);
    assert.equal(audios.length, 11);
});

test('hard Stop immediately cancels a drill clip after graceful completion was requested', async () => {
    const { player, audios, timers } = await harness();
    player.start('drill');
    player.stop({ graceful: true });
    const lateEnd = audios[0].onended;
    player.stop();
    lateEnd();
    assert.equal(audios[0].paused, true);
    assert.equal(player.getState().activeVoices, 0);
    assert.equal(timers.size, 0);
});

test('vibrating drill rotates all ten variations and finishes its current clip', async () => {
    const { player, audios, timers, fireTimer } = await harness();
    player.start('vibratingDrill');
    const seen = new Set();
    for (let i = 0; i < 10; i++) {
        seen.add(audios[i].url);
        audios[i].end();
        fireTimer();
    }
    assert.equal(seen.size, 10);
    player.stop({ graceful: true });
    audios[10].end();
    assert.equal(player.getState().phase, 'idle');
    assert.equal(timers.size, 0);
});

test('hard Stop cancels voices and pending callbacks without playing tool end', async () => {
    const { player, audios, timers, statuses } = await harness();
    player.start('orbitalSander');
    const lateEnd = audios[0].onended;
    player.stop();
    const statusCount = statuses.length;
    lateEnd();
    await flush();
    assert.equal(audios.length, 1);
    assert.equal(audios[0].paused, true);
    assert.equal(audios[0].onended, null);
    assert.equal(audios[0].onerror, null);
    assert.equal(audios[0].removed, true);
    assert.equal(statuses.length, statusCount);
    assert.equal(player.getState().activeVoices, 0);
    player.start('yappyDog');
    audios[1].end();
    const lateTimer = [...timers.values()][0].callback;
    player.stop();
    lateTimer();
    assert.equal(timers.size, 0);
    assert.equal(audios.length, 2);
});

test('late play rejection after Stop is consumed and cannot report a stale error', async () => {
    let rejectPlay;
    const pending = new Promise((resolve, reject) => { rejectPlay = reject; });
    const { player, statuses } = await harness({ playResult: () => pending });
    player.start('yappyDog');
    player.stop();
    const statusCount = statuses.length;
    rejectPlay(new Error('late media failure'));
    await flush();
    assert.equal(statuses.length, statusCount);
    assert.equal(player.getState().phase, 'idle');
});

test('play rejection and media error for the same optional variation recover only once', async () => {
    let rejectPlay;
    const pending = new Promise((resolve, reject) => { rejectPlay = reject; });
    const { player, audios, statuses } = await harness({
        playResult: audio => /sanderVariation01\.mp3$/.test(audio.url) ? pending : Promise.resolve()
    });
    player.start('orbitalSander');
    audios[0].end();
    audios[1].fail();
    rejectPlay(new Error('same missing clip'));
    await flush();
    assert.equal(audios.length, 3);
    assert.equal(statuses.filter(status => status.type === 'warning').length, 1);
    assert.equal(player.getState().phase, 'sequence');
});

test('autoplay rejection reports an action and does not cycle through optional clips', async () => {
    const error = Object.assign(new Error('blocked'), { name: 'NotAllowedError' });
    const { player, audios, statuses } = await harness({ playResult: () => Promise.reject(error) });
    player.start('orbitalSander');
    await flush();
    assert.equal(audios.length, 1);
    assert.equal(statuses.filter(status => status.type === 'error').length, 1);
    assert.match(statuses[0].message, /Tap the play button/);
    assert.equal(player.getState().phase, 'idle');
});

test('starting another engine invalidates old events and dispose prevents later starts', async () => {
    const { player, audios, timers } = await harness();
    player.start('orbitalSander');
    const lateStartEnd = audios[0].onended;
    player.start('hammer');
    lateStartEnd();
    assert.equal(audios.length, 2);
    assert.equal(audios[0].paused, true);
    audios[1].end();
    assert.equal(timers.size, 1);
    player.dispose();
    assert.equal(timers.size, 0);
    assert.equal(player.getState().phase, 'disposed');
    assert.equal(player.getState().activeVoices, 0);
    assert.equal(player.start('yappyDog'), false);
    player.stop({ graceful: true });
    assert.equal(audios.length, 2);
});

test('unknown engine IDs fail visibly and do not use prototype properties', async () => {
    const { player, audios, statuses } = await harness();
    assert.equal(player.start('toString'), false);
    assert.equal(audios.length, 0);
    assert.match(statuses[0].message, /Unknown sound/);
});
