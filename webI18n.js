import { translations } from './translations.js';

export const LANGUAGES = Object.freeze(['en', 'es', 'de', 'fr', 'pt']);
export const validLanguage = value => LANGUAGES.includes(value) ? value : 'en';
const templates = [
    'Step {n} of {total}',
    'Enter a number from {min} to {max}.',
    'Enter a whole number from 1 to {max} seconds.',
    '{sound} selected. Press Play to start.',
    'Playing {sound}.',
    'Optional sound unavailable ({url}); continuing without it.',
    'Cannot play {sound}: required sound is unavailable or unreadable ({url}).',
    'Playback was blocked. Tap the play button to start {sound}.',
    '{sound}: {phase}.',
    'Cannot prepare microphone: {detail}',
    'Cannot listen: {detail}',
    '{sessions}s sessions · {wait}s cooldown · threshold {threshold}'
];
const patterns = templates.map(key => {
    const fields = [...key.matchAll(/\{(\w+)\}/g)].map(match => match[1]);
    const pattern = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\{\w+\}/g, '(.+?)');
    return { key, fields, regex: new RegExp('^' + pattern + '$') };
});
const formats = {
    'Optional sound unavailable ({url}); continuing without it.': ['Sonido opcional no disponible ({url}); se continúa sin él.','Optionaler Klang fehlt ({url}); ohne ihn geht es weiter.','Son facultatif indisponible ({url}) ; poursuite sans ce son.','Som opcional indisponível ({url}); continuando sem ele.'],
    'Cannot play {sound}: required sound is unavailable or unreadable ({url}).': ['No se puede reproducir {sound}: sonido requerido ausente o ilegible ({url}).','{sound} kann nicht abgespielt werden: Klang fehlt oder ist unlesbar ({url}).','Impossible de lire {sound} : son requis absent ou illisible ({url}).','Não foi possível reproduzir {sound}: som necessário ausente ou ilegível ({url}).'],
    'Playback was blocked. Tap the play button to start {sound}.': ['Reproducción bloqueada. Pulsa reproducir para iniciar {sound}.','Wiedergabe blockiert. Tippe auf Abspielen für {sound}.','Lecture bloquée. Appuyez sur Lecture pour lancer {sound}.','Reprodução bloqueada. Toque em reproduzir para iniciar {sound}.'],
    '{sound}: {phase}.': ['{sound}: {phase}.','{sound}: {phase}.','{sound} : {phase}.','{sound}: {phase}.'],
    'Cannot prepare microphone: {detail}': ['No se pudo preparar el micrófono: {detail}','Mikrofon konnte nicht vorbereitet werden: {detail}','Impossible de préparer le micro : {detail}','Não foi possível preparar o microfone: {detail}'],
    'Cannot listen: {detail}': ['No se puede escuchar: {detail}','Zuhören nicht möglich: {detail}','Écoute impossible : {detail}','Não foi possível ouvir: {detail}'],
    'Enter a number from {min} to {max}.': ['Introduce un número de {min} a {max}.','Gib eine Zahl von {min} bis {max} ein.','Saisissez un nombre de {min} à {max}.','Insira um número de {min} a {max}.'],
    'Enter a whole number from 1 to {max} seconds.': ['Introduce segundos enteros de 1 a {max}.','Gib ganze Sekunden von 1 bis {max} ein.','Saisissez un nombre entier de secondes de 1 à {max}.','Insira segundos inteiros de 1 a {max}.'],
    '{sound} selected. Press Play to start.': ['{sound} seleccionado. Pulsa Reproducir para iniciar.','{sound} ausgewählt. Zum Starten abspielen.','{sound} sélectionné. Lancez la lecture.','{sound} selecionado. Toque em Reproduzir para iniciar.'],
    'Playing {sound}.': ['Reproduciendo {sound}.','{sound} wird abgespielt.','Lecture de {sound}.','Reproduzindo {sound}.'],
    '{sessions}s sessions · {wait}s cooldown · threshold {threshold}': ['Sesiones {sessions}s · pausa {wait}s · umbral {threshold}','Sitzungen {sessions}s · Pause {wait}s · Schwelle {threshold}','Sessions {sessions}s · pause {wait}s · seuil {threshold}','Sessões {sessions}s · pausa {wait}s · limiar {threshold}']
};
export function tr(key, language = 'en', values = {}) {
    const index = LANGUAGES.indexOf(validLanguage(language)) - 1;
    const text = index < 0 ? key : (translations[key]?.[index] ?? formats[key]?.[index] ?? key);
    return String(text ?? '').replace(/\{(\w+)\}/g, (match, field) => values[field] ?? match);
}
export function translateMessage(message, language) {
    if (!message) return '';
    if (translations[message]) return tr(message, language);
    for (const { key, fields, regex } of patterns) {
        const match = message.match(regex);
        if (!match) continue;
        const values = Object.fromEntries(fields.map((field, i) => [field, match[i + 1]]));
        if (values.sound) {
            const labels = ['Hammer','Drill','Vibrating Drill','Orbital sander','Yappy dog'];
            const label = labels.find(item => item.toLowerCase() === values.sound.toLowerCase());
            if (label) values.sound = tr(label, language);
        }
        if (values.phase) {
            const phases = { starting: ['iniciando','startet','démarrage','iniciando'], running: ['en marcha','läuft','en cours','em execução'], playing: ['reproduciendo','spielt','lecture','reproduzindo'], finishing: ['finalizando','endet','fin','finalizando'] };
            const index = LANGUAGES.indexOf(validLanguage(language)) - 1;
            if (index >= 0) values.phase = phases[values.phase]?.[index] ?? values.phase;
        }
        return tr(key, language, values);
    }
    return message;
}
export function translateDocument(doc, language) {
    doc.documentElement.lang = validLanguage(language);
    for (const element of doc.querySelectorAll('[data-i18n]')) element.textContent = tr(element.dataset.i18n, language);
    for (const element of doc.querySelectorAll('[data-i18n-aria]')) element.setAttribute('aria-label', tr(element.dataset.i18nAria, language));
}
