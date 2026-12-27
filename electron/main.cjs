const { app, BrowserWindow, net, protocol, session, shell } = require('electron');
const { existsSync, statSync } = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { APP_ORIGIN, isLocal, externalHttps, assetPath } = require('./policy.cjs');
protocol.registerSchemesAsPrivileged([
  { scheme: 'katta', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
]);
function createWindow() {
  const window = new BrowserWindow({
    title: 'Katta', width: 1200, height: 800, minWidth: 360, minHeight: 600,
    autoHideMenuBar: true, show: process.env.KATTA_SMOKE_TEST !== '1',
    webPreferences: {
      sandbox: true, contextIsolation: true, nodeIntegration: false,
      webSecurity: true, allowRunningInsecureContent: false, webviewTag: false
    }
  });
  for (const name of ['will-navigate', 'will-redirect', 'will-frame-navigate']) {
    window.webContents.on(name, (event) => {
      if (!isLocal(event.url)) event.preventDefault();
    });
  }
  window.webContents.on('will-attach-webview', (event) => event.preventDefault());
  window.webContents.setWindowOpenHandler(({ url }) => {
    const approved = externalHttps(url);
    if (approved) void shell.openExternal(approved).catch(console.error);
    return { action: 'deny' };
  });
  if (process.env.KATTA_SMOKE_TEST === '1') {
    window.webContents.once('did-finish-load', async () => {
      try {
        const preferences = window.webContents.getLastWebPreferences();
        if (!preferences.sandbox || !preferences.contextIsolation || preferences.nodeIntegration) throw new Error('Unsafe renderer preferences');
        const valid = await window.webContents.executeJavaScript(`(async () => {
          const route = await fetch('/profile');
          const missing = await fetch('/assets/nonexistent.js');
          return document.title === 'Katta' && route.ok && (await route.text()).includes('<div id="root">') && missing.status === 404 && typeof require === 'undefined';
        })()`);
        if (!valid) throw new Error('Bundled renderer smoke test failed');
        console.log('Electron smoke passed: local bundle, SPA fallback, missing asset 404, sandbox and isolation');
        app.exit(0);
      } catch (error) { console.error(error); app.exit(1); }
    });
    window.webContents.once('did-fail-load', () => app.exit(1));
  }
  void window.loadURL(`${APP_ORIGIN}/`);
}
app.whenReady().then(() => {
  const root = path.join(app.getAppPath(), 'dist');
  if (!existsSync(path.join(root, 'index.html'))) throw new Error('Build bundled dist before starting Katta.');
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  protocol.handle('katta', (request) => {
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
    let file = assetPath(root, request.url);
    if (!file) return new Response('Forbidden', { status: 403 });
    if (!existsSync(file) || !statSync(file).isFile()) {
      if (path.extname(new URL(request.url).pathname)) return new Response('Not found', { status: 404 });
      file = path.join(root, 'index.html');
    }
    return net.fetch(pathToFileURL(file).href);
  });
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
}).catch((error) => { console.error(error); app.quit(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
