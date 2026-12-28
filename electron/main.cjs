const { app, BrowserWindow, ipcMain, net, protocol, session, shell } = require('electron');
const { existsSync, statSync } = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { APP_ORIGIN, CSP_POLICY, isLocal, externalHttps, assetPath } = require('./policy.cjs');
const { runDesktopGoogleOAuth } = require('./oauth.cjs');

protocol.registerSchemesAsPrivileged([
  { scheme: 'katta', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
]);

function createWindow() {
  const iconPath = path.join(__dirname, 'icon.png');
  const window = new BrowserWindow({
    title: 'Katta',
    width: 1200,
    height: 800,
    minWidth: 360,
    minHeight: 600,
    icon: existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    show: process.env.KATTA_SMOKE_TEST !== '1',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false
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
        if (!preferences.sandbox || !preferences.contextIsolation || preferences.nodeIntegration) {
          throw new Error('Unsafe renderer preferences');
        }
        const valid = await window.webContents.executeJavaScript(`(async () => {
          const route = await fetch('/profile');
          const missing = await fetch('/assets/nonexistent.js');
          const cspHeader = route.headers.get('content-security-policy') || '';
          const hasBridge = Boolean(window.kattaNative && typeof window.kattaNative.signInWithGoogle === 'function');
          return document.title === 'Katta'
            && route.ok
            && (await route.text()).includes('<div id="root">')
            && missing.status === 404
            && cspHeader.includes("object-src 'none'")
            && hasBridge
            && typeof require === 'undefined';
        })()`);
        if (!valid) throw new Error('Bundled renderer smoke test failed');
        console.log('Electron smoke passed: local bundle, SPA fallback, CSP, preload bridge, sandbox and isolation');
        app.exit(0);
      } catch (error) { console.error(error); app.exit(1); }
    });
    window.webContents.once('did-fail-load', () => app.exit(1));
  }
  void window.loadURL(`${APP_ORIGIN}/`);
  return window;
}

app.whenReady().then(() => {
  const root = path.join(app.getAppPath(), 'dist');
  if (!existsSync(path.join(root, 'index.html'))) throw new Error('Build bundled dist before starting Katta.');
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  session.defaultSession.setPermissionCheckHandler(() => false);

  ipcMain.handle('katta:oauth:google', async (event, clientId) => {
    const senderUrl = event.senderFrame?.url || '';
    if (!isLocal(senderUrl)) {
      return { error: 'Rejected OAuth request from untrusted frame.' };
    }
    const win = BrowserWindow.fromWebContents(event.sender);
    const result = await runDesktopGoogleOAuth({
      clientId: clientId || process.env.KATTA_GOOGLE_DESKTOP_CLIENT_ID || '',
      openExternal: (url) => {
        const safe = externalHttps(url);
        if (!safe) throw new Error('Blocked unsafe OAuth URL.');
        return shell.openExternal(safe);
      }
    });
    if (win && !win.isDestroyed()) win.focus();
    return result;
  });

  protocol.handle('katta', async (request) => {
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
    let file = assetPath(root, request.url);
    if (!file) return new Response('Forbidden', { status: 403 });
    if (!existsSync(file) || !statSync(file).isFile()) {
      if (path.extname(new URL(request.url).pathname)) return new Response('Not found', { status: 404 });
      file = path.join(root, 'index.html');
    }
    const upstream = await net.fetch(pathToFileURL(file).href);
    const headers = new Headers(upstream.headers);
    headers.set('Content-Security-Policy', CSP_POLICY);
    headers.set('X-Content-Type-Options', 'nosniff');
    return new Response(upstream.body, { status: upstream.status, headers });
  });

  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
}).catch((error) => { console.error(error); app.quit(); });

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
