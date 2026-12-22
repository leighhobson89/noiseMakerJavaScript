// Sound files are supplied by the app owner. Optional clips may be omitted.
const clip = (id, url, optional = false) => Object.freeze({ id, url, optional });

const sanderStandard = clip('orbitalSander-standard', './resources/sounds/orbital-sander/loop.mp3');

export const SOUND_ENGINES = Object.freeze({
    yappyDog: Object.freeze({
        id: 'yappyDog',
        label: 'Yappy dog',
        kind: 'oneShot',
        clips: Object.freeze(Array.from({ length: 8 }, (_, index) =>
            clip(`dog${index + 1}`, `./resources/sounds/dog${index + 1}.mp3`))),
        gapMs: Object.freeze({ min: 150, max: 650 })
    }),
    orbitalSander: Object.freeze({
        id: 'orbitalSander',
        label: 'Orbital sander',
        kind: 'sustain',
        loop: sanderStandard,
        clips: Object.freeze([sanderStandard, ...Array.from({ length: 4 }, (_, index) => {
            const name = `sanderVariation0${index + 1}`;
            return clip(name, `./resources/sounds/orbital-sander/${name}.mp3`, true);
        })]),
        finishClipOnStop: true
    }),
    drill: Object.freeze({
        id: 'drill',
        label: 'Drill',
        kind: 'phrase',
        clips: Object.freeze(['drill', 'drillWall'].flatMap(name =>
            Array.from({ length: 5 }, (_, index) =>
                clip(`${name}_${index + 1}`, `./resources/sounds/drill/${name}_${index + 1}.mp3`, name !== 'drill' || index !== 0)))),
        phraseLength: Object.freeze({ min: 1, max: 3 }),
        rhythms: Object.freeze([
            Object.freeze({ min: 250, max: 500 }),
            Object.freeze({ min: 500, max: 800 })
        ]),
        restMs: Object.freeze({ min: 800, max: 1800 }),
        finishClipOnStop: true
    }),
    vibratingDrill: Object.freeze({
        id: 'vibratingDrill',
        label: 'Vibrating Drill',
        kind: 'phrase',
        clips: Object.freeze(Array.from({ length: 10 }, (_, index) => {
            const name = `vibratingDrill${String(index + 1).padStart(2, '0')}`;
            return clip(name, `./resources/sounds/drillVibrate/${name}.mp3`, index !== 0);
        })),
        phraseLength: Object.freeze({ min: 1, max: 3 }),
        rhythms: Object.freeze([
            Object.freeze({ min: 250, max: 500 }),
            Object.freeze({ min: 500, max: 800 })
        ]),
        restMs: Object.freeze({ min: 800, max: 1800 }),
        finishClipOnStop: true
    }),
    hammer: Object.freeze({
        id: 'hammer',
        label: 'Hammer',
        kind: 'phrase',
        // Exclude short cuts with abrupt decays or a second transient near the end.
        clips: Object.freeze([
            ...Array.from({ length: 7 }, (_, i) => `hammerStrike1_${i + 1}`),
            ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 22, 32, 33, 34, 35]
                .map(i => `hammerStrike2_${i}`)
        ].map((name, index) => clip(name, `./resources/sounds/hammer/${name}.mp3`, index !== 0))),
        phraseLength: Object.freeze({ min: 2, max: 7 }),
        cadenceHz: Object.freeze({ min: 1.5, max: 3 })
    })
});
