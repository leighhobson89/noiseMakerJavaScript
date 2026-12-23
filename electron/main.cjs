const { app, BrowserWindow, session, systemPreferences } = require('electron');
const path = require('node:path');
const { createAppServer } = require('../server.js');

app.setName('Sorry Neighbour!');
let window = null;
let server = null;
let origin = null;

function isAppUrl(url) {
    try { return Boolean(origin && new URL(url).origin === origin); }
    catch { return false; }
}

async function openWindow() {
    server = createAppServer(path.join(__dirname, '..', 'www'));
    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
    });
    origin = `http://127.0.0.1:${server.address().port}`;

    const permissions = session.defaultSession;
    permissions.setPermissionCheckHandler((contents, permission, requestingOrigin, details) => {
        return permission === 'media' && details.isMainFrame && details.mediaType === 'audio'
            && isAppUrl(requestingOrigin) && isAppUrl(contents?.getURL())
            && (process.platform !== 'darwin' || systemPreferences.getMediaAccessStatus('microphone') === 'granted');
    });
    permissions.setPermissionRequestHandler((contents, permission, callback, details) => {
        if (permission !== 'media' || !details.isMainFrame || !isAppUrl(contents.getURL())
            || !isAppUrl(details.requestingUrl) || !details.mediaTypes?.length
            || details.mediaTypes.some(type => type !== 'audio')) {
            callback(false);
            return;
        }
        if (process.platform === 'darwin') {
            systemPreferences.askForMediaAccess('microphone').then(callback, () => callback(false));
        } else callback(true);
    });

    window = new BrowserWindow({
        width: 1280, height: 800, minWidth: 480, minHeight: 420,
        title: 'Sorry Neighbour!',
        webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
    });
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    window.webContents.on('will-navigate', (event, url) => { if (!isAppUrl(url)) event.preventDefault(); });
    window.on('closed', () => { window = null; });
    await window.loadURL(origin);
}

if (!app.requestSingleInstanceLock()) {
    app.quit();
} else {
    app.on('second-instance', () => { if (window) { if (window.isMinimized()) window.restore(); window.focus(); } });
    app.whenReady().then(openWindow).catch(error => { console.error(error); app.quit(); });
    app.on('window-all-closed', () => app.quit());
    app.on('before-quit', () => { if (server) server.close(); });
}
