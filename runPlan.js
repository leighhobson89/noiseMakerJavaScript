import { SOUND_ENGINES } from './soundCatalog.js';

export const RUN_SOUND_IDS = Object.freeze(['hammer', 'drill', 'vibratingDrill', 'orbitalSander', 'yappyDog']);
export const MAX_RUN_SECONDS = 1000000000;

export function createRunPlan() {
    return { durationSec: 3600, rotationEnabled: false, minRotationSec: 60, maxRotationSec: 300, engineIds: RUN_SOUND_IDS.filter(id => id !== 'yappyDog') };
}

export function validateRunPlan(candidate = {}) {
    const errors = {};
    const value = {};
    for (const key of ['durationSec', 'minRotationSec', 'maxRotationSec']) {
        const raw = candidate?.[key];
        const number = typeof raw === 'number' || (typeof raw === 'string' && raw.trim()) ? Number(raw) : NaN;
        if (!Number.isSafeInteger(number) || number < 1 || number > MAX_RUN_SECONDS) {
            if (key !== 'durationSec' && candidate?.rotationEnabled === false) value[key] = createRunPlan()[key];
            else errors[key] = `Enter a whole number from 1 to ${MAX_RUN_SECONDS} seconds.`;
        } else value[key] = number;
    }
    if (value.minRotationSec > value.maxRotationSec) {
        if (candidate?.rotationEnabled === false) {
            value.minRotationSec = 60; value.maxRotationSec = 300;
        } else {
            errors.minRotationSec = 'Minimum must not exceed maximum.';
            errors.maxRotationSec = errors.minRotationSec;
        }
    }
    if (typeof candidate?.rotationEnabled !== 'boolean') errors.rotationEnabled = 'Choose whether rotation is enabled.';
    else value.rotationEnabled = candidate.rotationEnabled;
    const ids = candidate?.engineIds;
    if (!Array.isArray(ids) || ids.some(id => !RUN_SOUND_IDS.includes(id) || !Object.prototype.hasOwnProperty.call(SOUND_ENGINES, id)) || new Set(ids).size !== ids.length) {
        errors.engineIds = 'Choose available sounds.';
    } else {
        value.engineIds = [...ids];
        if (value.rotationEnabled && ids.length < 2) errors.engineIds = 'Choose at least two sounds for rotation.';
    }
    return { valid: Object.keys(errors).length === 0, errors, value };
}

export function formatRunTime(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
        .map(value => String(value).padStart(2, '0')).join(':');
}
