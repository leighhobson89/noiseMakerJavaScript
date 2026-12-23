import { tr, translateMessage, translateDocument, validLanguage } from './webI18n.js';
import { createSessionController } from './game.js';
import { SOUND_ENGINES } from './soundCatalog.js';
import { DEFAULT_SETTINGS } from './constantsAndGlobalVars.js';
import { SETUP_STEPS, createSetupDraft, getRecommendedSettings, validateSetupSelection } from './setup.js';
import { THEMES, applyTheme } from './themes.js';
import { RUN_SOUND_IDS, createRunPlan, validateRunPlan, formatRunTime } from './runPlan.js';

const byId = id => document.getElementById(id);
const engineSelect = byId('soundEngine'), modeSelect = byId('triggerMode'), form = byId('settingsForm');
let language = 'en';
try { language = validLanguage(globalThis.localStorage?.getItem('noiseGeneratorLanguage')); } catch {}
const t = (key, values) => tr(key, language, values);
const msg = value => translateMessage(value, language);
const fieldNames = Object.keys(DEFAULT_SETTINGS);
for (const id of ['hammer', 'drill', 'vibratingDrill', 'orbitalSander', 'yappyDog']) {
    for (const select of [engineSelect, byId('setupSound')]) {
        const option = document.createElement('option');
        option.value = id; option.textContent = t(SOUND_ENGINES[id].label); select.appendChild(option);
    }
}
// Illustrated choices use the same selection and controller as the standard controls.
const cartoonChoices = [];
for (const [container, select] of [['setupCartoonSounds', byId('setupSound')], ['mainCartoonSounds', engineSelect]]) {
    for (const id of Object.keys(SOUND_ENGINES)) {
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'cartoon-sound';
        const icon = document.createElement('img');
        icon.src = `resources/images/cartoon/${id}.svg`; icon.alt = '';
        icon.width = 42; icon.height = 42;
        const label = document.createElement('span'); label.textContent = SOUND_ENGINES[id].label;
        button.appendChild(icon); button.appendChild(label); byId(container).appendChild(button);
        button.addEventListener('click', () => {
            select.value = id;
            if (select === engineSelect) controller.selectEngine(id);
            else changeSetupSound();
            syncCartoonChoices();
        });
        cartoonChoices.push({ button, select, id, label });
    }
}
function syncCartoonChoices() {
    for (const { button, select, id } of cartoonChoices) button.setAttribute('aria-pressed', String(select.value === id));
}
for (const key of fieldNames) byId(key).value = DEFAULT_SETTINGS[key];
const controller = createSessionController({ onChange: render });
const modeLabels = { timer: 'Timer', combined: 'Listen + timer', listen: 'Listen only' };
const startLabels = { timer: 'Start timer', combined: 'Start listening + timer', listen: 'Start listening' };
let draft = createSetupDraft();
let timingDirty = false;
let committing = false;
for (const id of RUN_SOUND_IDS) {
    const label = document.createElement('label');
    label.className = 'check-option';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox'; checkbox.id = `rotate-${id}`;
    const name = document.createElement('span'); name.textContent = t(SOUND_ENGINES[id].label);
    label.appendChild(checkbox); label.appendChild(name); byId('rotationSounds').appendChild(label);
}

function fillRunPlan(plan) {
    byId('runDuration').value = plan.durationSec;
    byId('rotationEnabled').checked = plan.rotationEnabled;
    byId('minRotation').value = plan.minRotationSec; byId('maxRotation').value = plan.maxRotationSec;
    for (const id of RUN_SOUND_IDS) byId(`rotate-${id}`).checked = plan.engineIds.includes(id);
    byId('rotationFields').disabled = !plan.rotationEnabled;
}

function readRunPlan() {
    return {
        durationSec: byId('runDuration').value, rotationEnabled: byId('rotationEnabled').checked,
        minRotationSec: byId('minRotation').value, maxRotationSec: byId('maxRotation').value,
        engineIds: RUN_SOUND_IDS.filter(id => byId(`rotate-${id}`).checked)
    };
}

function showRunErrors(errors = {}) {
    for (const [key, id] of Object.entries({ durationSec: 'runDuration', minRotationSec: 'minRotation', maxRotationSec: 'maxRotation' })) {
        byId(id).setAttribute('aria-invalid', errors[key] ? 'true' : 'false');
        byId(`${id}Error`).textContent = msg(errors[key] || '');
    }
    byId('rotationSoundsError').textContent = msg(errors.engineIds || '');
}

for (const theme of Object.values(THEMES)) {
    const option = document.createElement('option');
    option.value = theme.id; option.textContent = t(theme.label); byId('themeSelect').appendChild(option);
    const label = document.createElement('label');
    label.className = 'theme-option'; label.dataset.theme = theme.id;
    const radio = document.createElement('input');
    radio.type = 'radio'; radio.name = 'setupTheme'; radio.value = theme.id;
    radio.id = `setup-theme-${theme.id}`; label.htmlFor = radio.id;
    const swatch = document.createElement('span'); swatch.className = 'theme-swatch'; swatch.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span'); name.textContent = t(theme.label);
    label.appendChild(radio); label.appendChild(swatch); label.appendChild(name);
    byId('setupThemes').appendChild(label);
    radio.addEventListener('change', () => {
        if (radio.checked) { draft.themeId = applyTheme(radio.value); byId('themeSelect').value = draft.themeId; }
    });
}

function render(state) {
    engineSelect.value = state.engineId; modeSelect.value = state.mode;
    syncCartoonChoices();
    byId('engineTitle').textContent = t(SOUND_ENGINES[state.engineId].label);
    byId('phase').textContent = { idle: 'Ready', playing: 'Playing', cooldown: 'Cooldown', preparing: 'Preparing input', armed: 'Listening', error: 'Needs attention' }[state.phase];
    byId('phase').textContent = t(byId('phase').textContent);
    byId('sessionStatus').textContent = msg(state.status);
    byId('soundStatus').textContent = state.audioStatus === state.status ? '' : msg(state.audioStatus);
    byId('countdown').textContent = state.remainingSec === null ? '—' : `${state.remainingSec}s`;
    const remaining = state.runRemainingSec ?? state.runPlan?.durationSec ?? 3600;
    byId('runCountdown').textContent = formatRunTime(remaining);
    for (const [id, seconds] of Object.entries({ addTen: 600, addHour: 3600, reduceTen: -600, reduceHour: -3600 })) {
        const button = byId(id);
        button.disabled = !state.running;
        button.classList.toggle('stops-run', state.running && seconds < 0 && remaining <= -seconds);
    }
    byId('rotationStatus').textContent = t(state.runPlan?.rotationEnabled ? 'Sound rotation on' : 'Sound rotation off');
    byId('sessionCount').textContent = state.sessions; byId('inputLevel').value = state.level;
    byId('levelValue').textContent = `${state.level.toFixed(1)} / 100`;
    byId('averageValue').textContent = state.average.toFixed(1); byId('moodValue').textContent = t(['Low', 'Building', 'High'][state.mood]);
    byId('inputPanel').hidden = state.mode === 'timer';
    byId('dogAnimation').hidden = !(state.phase === 'playing' && state.engineId === 'yappyDog');
    byId('stopButton').disabled = !state.running;
    byId('startButton').disabled = state.running;
    byId('startButton').textContent = t(startLabels[state.mode]);
    byId('playButton').textContent = t('Play now');
    document.body.dataset.phase = state.phase;
}

function applySettings() {
    const result = controller.configure(Object.fromEntries(fieldNames.map(key => [key, byId(key).value])));
    for (const key of fieldNames) {
        byId(key).setAttribute('aria-invalid', result.errors[key] ? 'true' : 'false');
        byId(`${key}Error`).textContent = msg(result.errors[key] || '');
    }
    byId('settingsStatus').textContent = result.valid ? t('Settings applied. Active countdowns keep their current duration.') : t('Correct the highlighted settings before playing.');
    return result.valid;
}

form.addEventListener('submit', event => { event.preventDefault(); applySettings(); });
byId('playButton').addEventListener('click', () => { if (applySettings()) controller.play(); });
byId('startButton').addEventListener('click', () => { if (applySettings()) void controller.start(); });
byId('stopButton').addEventListener('click', () => controller.stop());
engineSelect.addEventListener('change', () => controller.selectEngine(engineSelect.value));
modeSelect.addEventListener('change', () => controller.setMode(modeSelect.value));
document.addEventListener('visibilitychange', () => { if (document.hidden) controller.stop(); });
window.addEventListener('pagehide', () => controller.stop());

function readSetupSettings() {
    return Object.fromEntries(fieldNames.map(key => [key, byId(`setup-${key}`).value]));
}

function fillSetupSettings(settings) {
    for (const key of fieldNames) byId(`setup-${key}`).value = settings[key];
}

function showSetupErrors(errors = {}) {
    for (const key of fieldNames) {
        byId(`setup-${key}`).setAttribute('aria-invalid', errors[key] ? 'true' : 'false');
        byId(`setup-${key}Error`).textContent = msg(errors[key] || '');
    }
    byId('setupStatus').textContent = Object.keys(errors).length ? t('Check the highlighted settings before continuing. You can also skip using your last valid settings.') : '';
}

function updateChoiceHints() {
    const engine = SOUND_ENGINES[draft.engineId];
    byId('setupSoundHint').textContent = {
        yappyDog: 'Varied bark samples with short, randomized gaps.',
        hammer: 'Repeated strikes at varying speeds.',
        drill: 'Random phrases of complete drill and wall sounds.',
        vibratingDrill: 'Vibrating drill recordings with varied speeds and levels.',
        orbitalSander: 'A standard run and four variations with matching fades.'
    }[engine.id];
    byId('setupSoundHint').textContent = t(byId('setupSoundHint').textContent);
    byId('setupModeHint').textContent = {
        timer: 'Start with a countdown, then repeat sounds with a cooldown between sessions.',
        combined: 'Listen during the countdown. Input activity and timing guide the next response.',
        listen: 'Activate the microphone and wait for input activity to trigger a sound.'
    }[draft.mode];
    byId('setupModeHint').textContent = t(byId('setupModeHint').textContent);
    if (!engine) byId('setupSoundHint').textContent = t('Choose a sound maker.');
}

function showStep(focus = true) {
    const step = SETUP_STEPS[draft.step];
    byId('setupTitle').textContent = t(step.title);
    byId('setupDescription').textContent = t(step.description);
    byId('setupStepText').textContent = t('Step {n} of {total}', { n: draft.step + 1, total: SETUP_STEPS.length });
    for (let index = 0; index < SETUP_STEPS.length; index += 1) {
        byId(`setupStep${index}`).hidden = index !== draft.step;
        const progress = byId(`setupProgress${index}`);
        if (index === draft.step) progress.setAttribute('aria-current', 'step');
        else progress.removeAttribute('aria-current');
        progress.classList.toggle('is-complete', index < draft.step);
    }
    byId('setupBack').disabled = draft.step === 0;
    byId('setupNext').textContent = draft.step === SETUP_STEPS.length - 1 ? t('Continue to main screen') : t('Next');
    byId('setupSummarySound').textContent = `${t(SOUND_ENGINES[draft.engineId].label)} · ${t(modeLabels[draft.mode])}`;
    const s = draft.settings;
    byId('setupSummaryTiming').textContent = t('{sessions}s sessions · {wait}s cooldown · threshold {threshold}', { sessions: s.minSessionSec + '–' + s.maxSessionSec, wait: s.minWaitSec + '–' + s.maxWaitSec, threshold: s.threshold });
    byId('setupSummaryStart').textContent = draft.mode === 'timer' ? 'The first countdown starts immediately.' : draft.mode === 'listen' ? 'The microphone activates and waits for activity.' : 'The microphone activates alongside the first countdown.';
    byId('setupSummaryStart').textContent = t(byId('setupSummaryStart').textContent);
    updateChoiceHints();
    if (focus) byId('setupTitle').focus();
}

function finishSetup(skip = false) {
    if (committing) return;
    const selection = { ...draft, settings: readSetupSettings() };
    let result = validateSetupSelection(selection);
    let usedFallback = false;
    if (!result.valid && skip) {
        selection.settings = { ...draft.settings };
        result = validateSetupSelection(selection);
        usedFallback = true;
    }
    if (!result.valid) {
        draft.step = 1; showStep(); showSetupErrors(result.errors);
        const key = fieldNames.find(name => result.errors[name]);
        if (key) byId(`setup-${key}`).focus();
        return;
    }
    let runResult = validateRunPlan(readRunPlan());
    if (!runResult.valid && skip) {
        runResult = validateRunPlan(draft.runPlan || createRunPlan());
        usedFallback = true;
    }
    if (!runResult.valid) {
        draft.step = SETUP_STEPS.length - 1; showStep(); showRunErrors(runResult.errors);
        byId('setupStatus').textContent = t('Check the run settings before continuing.');
        byId(runResult.errors.durationSec ? 'runDuration' : runResult.errors.minRotationSec ? 'minRotation' : runResult.errors.maxRotationSec ? 'maxRotation' : 'rotate-hammer').focus();
        return;
    }
    committing = true;
    controller.stop();
    controller.selectEngine(draft.engineId);
    controller.setMode(draft.mode);
    controller.configure(result.settings);
    controller.configureRun(runResult.value);
    applyTheme(draft.themeId);
    byId('themeSelect').value = draft.themeId;
    for (const key of fieldNames) byId(key).value = result.settings[key];
    byId('settingsStatus').textContent = t('Your setup settings are active.');
    const notice = byId('setupNotice');
    notice.hidden = !usedFallback;
    notice.textContent = usedFallback ? t('Setup skipped. Invalid entries were replaced with your last valid settings.') : '';
    byId('setupWizard').hidden = true;
    byId('mainScreen').hidden = false;
    byId('mainUtilities').hidden = false;
    document.body.dataset.view = 'main';
    byId('engineTitle').focus();
    void controller.start();
}

function changeSetupSound() {
    draft.engineId = byId('setupSound').value;
    if (!timingDirty) { draft.settings = getRecommendedSettings(draft.engineId); fillSetupSettings(draft.settings); }
    updateChoiceHints(); syncCartoonChoices();
}
byId('setupSound').addEventListener('change', changeSetupSound);
byId('setupMode').addEventListener('change', () => { draft.mode = byId('setupMode').value; updateChoiceHints(); });
byId('rotationEnabled').addEventListener('change', () => { byId('rotationFields').disabled = !byId('rotationEnabled').checked; showRunErrors(); });
for (const [id, seconds] of Object.entries({ addTen: 600, addHour: 3600, reduceTen: -600, reduceHour: -3600 })) {
    byId(id).addEventListener('click', () => controller.adjustRun(seconds));
}
for (const key of fieldNames) byId(`setup-${key}`).addEventListener('input', () => { timingDirty = true; });
byId('useRecommended').addEventListener('click', () => {
    draft.settings = getRecommendedSettings(draft.engineId);
    fillSetupSettings(draft.settings); timingDirty = false; showSetupErrors();
});
byId('setupForm').addEventListener('submit', event => {
    event.preventDefault();
    if (draft.step === SETUP_STEPS.length - 1) { finishSetup(); return; }
    if (draft.step === 1) {
        const result = validateSetupSelection({ ...draft, settings: readSetupSettings() });
        showSetupErrors(result.errors);
        if (!result.valid) {
            const key = fieldNames.find(name => result.errors[name]);
            if (key) byId(`setup-${key}`).focus();
            return;
        }
        draft.settings = { ...result.settings };
    }
    draft.step += 1; showSetupErrors(); showStep();
});
byId('setupBack').addEventListener('click', () => { if (draft.step > 0) { draft.step -= 1; showSetupErrors(); showStep(); } });
byId('skipSetup').addEventListener('click', () => finishSetup(true));
byId('themeSelect').addEventListener('change', () => { applyTheme(byId('themeSelect').value); });
byId('openSetup').addEventListener('click', () => {
    const state = controller.getState();
    controller.stop();
    draft = { step: 0, engineId: state.engineId, mode: state.mode, themeId: document.documentElement.dataset.theme, settings: { ...state.settings }, runPlan: { ...state.runPlan, engineIds: [...state.runPlan.engineIds] } };
    timingDirty = true; committing = false;
    byId('setupSound').value = draft.engineId; byId('setupMode').value = draft.mode; syncCartoonChoices();
    fillSetupSettings(draft.settings); fillRunPlan(draft.runPlan); showSetupErrors(); showRunErrors();
    for (const radio of document.querySelectorAll('input[name="setupTheme"]')) radio.checked = radio.value === draft.themeId;
    byId('mainScreen').hidden = true; byId('mainUtilities').hidden = true; byId('setupWizard').hidden = false;
    document.body.dataset.view = 'setup'; showStep();
});

applyTheme(draft.themeId);
byId('themeSelect').value = draft.themeId;
byId('setupSound').value = draft.engineId; byId('setupMode').value = draft.mode; syncCartoonChoices();
byId(`setup-theme-${draft.themeId}`).checked = true;
fillSetupSettings(draft.settings);
fillRunPlan(draft.runPlan);
render(controller.getState());
showStep(false);

function setLanguage(value) {
    language = validLanguage(value);
    try { globalThis.localStorage?.setItem('noiseGeneratorLanguage', language); } catch {}
    translateDocument(document, language);
    byId('setupLanguage').value = language; byId('languageSelect').value = language;
    for (const select of [engineSelect, byId('setupSound')]) {
        for (const option of select.children) option.textContent = t(SOUND_ENGINES[option.value].label);
    }
    for (const choice of cartoonChoices) choice.label.textContent = t(SOUND_ENGINES[choice.id].label);
    for (const option of byId('themeSelect').children) option.textContent = t(THEMES[option.value].label);
    for (const label of byId('setupThemes').children) label.children[2].textContent = t(THEMES[label.children[0].value].label);
    for (const label of byId('rotationSounds').children) label.children[1].textContent = t(SOUND_ENGINES[label.children[0].id.slice(7)].label);
    render(controller.getState()); showStep(false);
}
for (const id of ['setupLanguage', 'languageSelect']) byId(id).addEventListener('change', () => setLanguage(byId(id).value));
setLanguage(language);
