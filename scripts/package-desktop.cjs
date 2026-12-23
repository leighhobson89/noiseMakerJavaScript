const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { build } = require('../build.js');

async function packageDesktop() {
    if (process.platform !== 'darwin') throw new Error('This command builds the macOS app on macOS.');
    const root = path.resolve(__dirname, '..');
    const stage = await fs.mkdtemp(path.join(os.tmpdir(), 'noise-generator-package-'));
    try {
        await build(root);
        await fs.mkdir(path.join(stage, 'electron'));
        for (const file of ['server.js', 'build.js', 'electron/main.cjs']) {
            await fs.copyFile(path.join(root, file), path.join(stage, file));
        }
        await fs.cp(path.join(root, 'www'), path.join(stage, 'www'), { recursive: true });
        const { version } = require('../package.json');
        await fs.writeFile(path.join(stage, 'package.json'), JSON.stringify({
            name: 'sorry-neighbour', productName: 'Sorry Neighbour!', version, main: 'electron/main.cjs'
        }));
        const { packager } = await import('@electron/packager');
        return await packager({
            dir: stage, out: path.join(root, 'desktop-release'), name: 'Sorry Neighbour!',
            platform: 'darwin', arch: process.arch, electronVersion: require('electron/package.json').version,
            ...(process.env.ELECTRON_ZIP_DIR ? { electronZipDir: process.env.ELECTRON_ZIP_DIR } : {}),
            appBundleId: 'com.leigh.noisegenerator', asar: true, overwrite: false,
            osxSign: {
                identity: '-', identityValidation: false, continueOnError: false,
                optionsForFile: () => ({
                    hardenedRuntime: false,
                    entitlements: ['com.apple.security.cs.allow-jit', 'com.apple.security.device.audio-input']
                })
            },
            extendInfo: { NSMicrophoneUsageDescription: 'Sorry Neighbour! uses the microphone to trigger sound sessions when listening is enabled.' },
            extendHelperInfo: { NSMicrophoneUsageDescription: 'Sorry Neighbour! uses the microphone to trigger sound sessions when listening is enabled.' }
        });
    } finally {
        await fs.rm(stage, { recursive: true, force: true });
    }
}

if (require.main === module) packageDesktop().then(paths => console.log('Packaged:', paths.join(', '))).catch(error => {
    console.error('Desktop packaging failed:', error);
    process.exitCode = 1;
});
module.exports = { packageDesktop };
