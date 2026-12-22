// Configuration is data; DOM nodes and live audio handles stay elsewhere.
export const DEFAULT_SETTINGS = Object.freeze({
    minSessionSec: 8, maxSessionSec: 15,
    minWaitSec: 30, maxWaitSec: 60, threshold: 25
});

export function validateSettings(candidate) {
    candidate = candidate && typeof candidate === 'object' ? candidate : {};
    const errors = {}, value = {};
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
        const raw = candidate[key];
        const number = typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
        const max = key === 'threshold' ? 100 : key.includes('Wait') ? 86400 : 3600;
        const min = key === 'threshold' ? 1 : 0.1;
        if (!Number.isFinite(number) || number < min || number > max) errors[key] = `Enter a number from ${min} to ${max}.`;
        value[key] = number;
    }
    for (const [min, max] of [['minSessionSec', 'maxSessionSec'], ['minWaitSec', 'maxWaitSec']]) {
        if (!errors[min] && !errors[max] && value[min] > value[max]) {
            errors[min] = 'Minimum must not exceed maximum.';
            errors[max] = 'Maximum must be at least the minimum.';
        }
    }
    return { valid: Object.keys(errors).length === 0, errors, value };
}

export function calculateMood(average, threshold) {
    return average < threshold * 0.5 ? 0 : average < threshold * 0.9 ? 1 : 2;
}
