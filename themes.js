export const THEMES = Object.freeze(Object.fromEntries([
    ['fire', 'Fire'], ['earth', 'Earth'], ['forest', 'Forest'], ['ice', 'Ice'],
    ['light', 'Light'], ['dark', 'Dark'], ['terminal', 'Terminal']
].map(([id, label]) => [id, Object.freeze({ id, label })])));

export function applyTheme(themeId, root = globalThis.document?.documentElement) {
    const selected = Object.prototype.hasOwnProperty.call(THEMES, themeId) ? themeId : 'dark';
    if (root?.dataset) root.dataset.theme = selected;
    return selected;
}
