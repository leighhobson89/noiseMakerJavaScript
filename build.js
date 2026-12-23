const fs = require('node:fs/promises');
const path = require('node:path');

const RUNTIME_FILES = Object.freeze([
    'index.html', 'styles.css', 'ui.js', 'game.js', 'constantsAndGlobalVars.js',
    'soundCatalog.js', 'soundPlayer.js', 'inputMonitor.js',
    'setup.js', 'runPlan.js', 'themes.js', 'webI18n.js', 'translations.js', 'themes.css', 'cartoon.css', 'LICENSE'
]);

async function build(rootDir = __dirname) {
    const outputDir = path.join(rootDir, 'www');
    await fs.rm(outputDir, { recursive: true, force: true });
    await fs.mkdir(outputDir, { recursive: true });
    for (const file of RUNTIME_FILES) await fs.copyFile(path.join(rootDir, file), path.join(outputDir, file));
    await fs.cp(path.join(rootDir, 'resources'), path.join(outputDir, 'resources'), { recursive: true });
    return outputDir;
}

if (require.main === module) build().then(output => {
    console.log(`Web assets staged in ${output}`);
}).catch(error => {
    console.error('Build failed:', error.message);
    process.exitCode = 1;
});

module.exports = { build, RUNTIME_FILES };
