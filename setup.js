import { validateSettings } from './constantsAndGlobalVars.js';
import { SOUND_ENGINES } from './soundCatalog.js';
import { THEMES } from './themes.js';
import { createRunPlan } from './runPlan.js';

export const SETUP_STEPS = Object.freeze([
    Object.freeze({ id: 'sound', title: 'Choose a sound', description: 'Pick the sound you want to run.' }),
    Object.freeze({ id: 'rhythm', title: 'Set the rhythm', description: 'Choose how sessions start and adjust their timing.' }),
    Object.freeze({ id: 'appearance', title: 'Make it yours', description: 'Choose a theme and review your setup.' }),
    Object.freeze({ id: 'run', title: 'Set the overall run', description: 'Choose when everything stops and whether sounds rotate.' })
]);

const RECOMMENDATIONS = Object.freeze({
    yappyDog: Object.freeze({ minSessionSec: 5, maxSessionSec: 6, minWaitSec: 60, maxWaitSec: 120, threshold: 25 }),
    hammer: Object.freeze({ minSessionSec: 8, maxSessionSec: 15, minWaitSec: 30, maxWaitSec: 60, threshold: 25 }),
    drill: Object.freeze({ minSessionSec: 12, maxSessionSec: 25, minWaitSec: 45, maxWaitSec: 90, threshold: 25 }),
    vibratingDrill: Object.freeze({ minSessionSec: 12, maxSessionSec: 25, minWaitSec: 45, maxWaitSec: 90, threshold: 25 }),
    orbitalSander: Object.freeze({ minSessionSec: 20, maxSessionSec: 40, minWaitSec: 60, maxWaitSec: 120, threshold: 25 })
});

export function getRecommendedSettings(engineId) {
    const selected = Object.prototype.hasOwnProperty.call(RECOMMENDATIONS, engineId) ? engineId : 'hammer';
    return { ...RECOMMENDATIONS[selected] };
}

export function createSetupDraft() {
    return { step: 0, engineId: 'hammer', mode: 'combined', themeId: 'terminal', settings: getRecommendedSettings('hammer'), runPlan: createRunPlan() };
}

export function validateSetupSelection(selection = {}) {
    const { engineId, mode, themeId, settings } = selection || {};
    const result = validateSettings(settings);
    const errors = { ...result.errors };
    if (!Object.prototype.hasOwnProperty.call(SOUND_ENGINES, engineId)) errors.engineId = 'Choose an available sound.';
    if (!['timer', 'listen', 'combined'].includes(mode)) errors.mode = 'Choose a trigger mode.';
    if (!Object.prototype.hasOwnProperty.call(THEMES, themeId)) errors.themeId = 'Choose an available theme.';
    return { valid: Object.keys(errors).length === 0, errors, settings: { ...result.value } };
}
