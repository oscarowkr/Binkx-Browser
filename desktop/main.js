// Binkx Browse — main process
const { app, BrowserWindow, ipcMain, Menu, clipboard, shell, session, webContents, nativeTheme, net, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const updater = require('./updater');
const http = require('http');
const crypto = require('crypto');
const os = require('os');

const APP_DIR = __dirname; // folder this version runs from (built-in or an installed update)
const VERSION = (() => { try { return JSON.parse(fs.readFileSync(path.join(APP_DIR, 'package.json'), 'utf8')).version; } catch { return app.getVersion(); } })();
const ICON = path.join(APP_DIR, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
const PARTITION = 'persist:bloom'; // kept from v1.0 so cookies/logins carry over
const GHOST = 'ghost';             // in-memory only: nothing from ghost tabs touches the disk

// ---------- logging ----------
function log(...parts) {
  const line = `[${new Date().toISOString()}] ${parts.join(' ')}`;
  console.log(line);
  try { fs.appendFileSync(path.join(app.getPath('userData'), 'binkx-log.txt'), line + '\n'); } catch {}
}
process.on('uncaughtException', (err) => log('Main error:', err && err.stack));

// ---------- settings the main process needs (synced from the UI) ----------
const PREFS_FILE = path.join(app.getPath('userData'), 'binkx-prefs.json');
const prefs = Object.assign({
  blockPopups: false,
  adblock: false,
  dnt: false,
  clearOnExit: false,
  askDownload: true,
  spellcheck: true,
  smoothScroll: true,
  hwAccel: true
}, (() => { try { return JSON.parse(fs.readFileSync(PREFS_FILE, 'utf8')); } catch { return {}; } })());

// these two only apply at launch
if (!prefs.hwAccel) app.disableHardwareAcceleration();
if (!prefs.smoothScroll) app.commandLine.appendSwitch('disable-smooth-scrolling');

// Installed app: matches the installer's shortcuts so Windows shows the Binkx icon everywhere.
// Run from the .bat: Electron's own ID would point Windows at the Electron icon, so use a dev ID instead.
if (process.platform === 'win32') app.setAppUserModelId(app.isPackaged ? 'com.oscar.binkxbrowse' : 'com.oscar.binkxbrowse.dev');

let win = null;
let blockedCount = 0;
const send = (ch, data) => win && !win.isDestroyed() && win.webContents.send(ch, data);

function createWindow() {
  win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 640,
    minHeight: 420,
    frame: false,
    backgroundColor: '#eef0f6',
    icon: ICON,
    title: 'Binkx Browse',
    show: false,
    webPreferences: {
      preload: path.join(APP_DIR, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      spellcheck: true
    }
  });
  try { win.setIcon(ICON); } catch {}
  win.loadFile(path.join(APP_DIR, 'ui', 'index.html'));
  win.webContents.once('did-finish-load', () => { setTimeout(() => ghGate(), 1200); if (startFile) setTimeout(() => send('file:open', startFile), 700); }); // update gate on launch + opened file

  win.webContents.on('console-message', (e, level, message, line, sourceId) => {
    const lvl = typeof e.level === 'string' ? e.level : level;
    if (lvl === 3 || lvl === 'error' || lvl === 2 || lvl === 'warning') {
      log('UI', lvl, e.message || message, '@', String(e.sourceId || sourceId || '').split('/').pop() + ':' + (e.lineNumber || line));
    }
  });
  win.webContents.on('preload-error', (_e, p, err) => log('Preload error', p, err && err.stack));
  win.webContents.on('render-process-gone', (_e, d) => log('UI crashed:', d.reason));
  win.webContents.on('before-input-event', (_e, input) => {
    // Ctrl+Shift+J = dev tools for Binkx's own UI (works even if the UI is broken)
    if (input.type === 'keyDown' && (input.control || input.meta) && input.shift && (input.key || '').toLowerCase() === 'j') {
      win.webContents.openDevTools({ mode: 'detach' });
    }
  });
  win.once('ready-to-show', () => win.show());

  const sendState = () => send('win:state', { maximized: win.isMaximized(), fullscreen: win.isFullScreen() });
  win.on('maximize', sendState);
  win.on('unmaximize', sendState);
  win.on('enter-full-screen', sendState);
  win.on('leave-full-screen', sendState);
  win.on('closed', () => { win = null; });
}

// ---------- embedded pages ----------
app.on('web-contents-created', (_e, contents) => {
  contents.on('will-attach-webview', (_ev, webPreferences) => {
    delete webPreferences.preload;
    webPreferences.nodeIntegration = false;
    webPreferences.contextIsolation = true;
  });
  if (contents.getType() !== 'webview') return;

  contents.setWindowOpenHandler(({ url, disposition }) => {
    if (disposition === 'new-window') {
      // a real popup window (e.g. "Sign in with Google" on another site)
      if (prefs.blockPopups) { send('popup:blocked', url); return { action: 'deny' }; }
      return {
        action: 'allow',
        overrideBrowserWindowOptions: { parent: win || undefined, autoHideMenuBar: true, backgroundColor: '#ffffff', icon: ICON }
      };
    }
    send('tab:open', { url, background: disposition === 'background-tab' });
    return { action: 'deny' };
  });

  contents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown' || !win) return;
    const combo = shortcutFromInput(input);
    if (combo) { event.preventDefault(); send('shortcut', combo); }
  });

  contents.on('context-menu', (_ev, p) => {
    const items = [];
    const nav = contents.navigationHistory;
    if (p.linkURL) {
      items.push(
        { label: 'Open link in new tab', click: () => send('tab:open', { url: p.linkURL, background: true }) },
        { label: 'Copy link address', click: () => clipboard.writeText(p.linkURL) },
        { type: 'separator' }
      );
    }
    if (p.hasImageContents && p.srcURL) {
      items.push(
        { label: 'Open image in new tab', click: () => send('tab:open', { url: p.srcURL }) },
        { label: 'Save image as…', click: () => contents.downloadURL(p.srcURL) },
        { label: 'Copy image', click: () => contents.copyImageAt(p.x, p.y) },
        { type: 'separator' }
      );
    }
    if (p.isEditable) {
      for (const s of (p.dictionarySuggestions || []).slice(0, 4)) items.push({ label: s, click: () => contents.replaceMisspelling(s) });
      if (p.misspelledWord) items.push({ type: 'separator' });
      items.push({ role: 'undo' }, { role: 'redo' }, { type: 'separator' },
        { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }, { type: 'separator' });
    } else if (p.selectionText) {
      const sel = p.selectionText.trim();
      items.push({ role: 'copy' },
        { label: `Search for “${sel.length > 24 ? sel.slice(0, 24) + '…' : sel}”`, click: () => send('tab:search', sel) },
        { type: 'separator' });
    }
    items.push(
      { label: 'Back', enabled: nav ? nav.canGoBack() : contents.canGoBack(), click: () => contents.goBack() },
      { label: 'Forward', enabled: nav ? nav.canGoForward() : contents.canGoForward(), click: () => contents.goForward() },
      { label: 'Reload', click: () => contents.reload() },
      { type: 'separator' },
      { label: 'Inspect', click: () => contents.inspectElement(p.x, p.y) }
    );
    Menu.buildFromTemplate(items).popup({ window: win });
  });
});

function shortcutFromInput(input) {
  const ctrl = input.control || input.meta;
  const k = (input.key || '').toLowerCase();
  if (ctrl && input.shift && k === 't') return 'reopen-tab';
  if (ctrl && input.shift && k === 'n') return 'ghost-tab';
  if (ctrl && input.shift && k === 'i') return 'devtools';
  if (ctrl && k === 't') return 'new-tab';
  if (ctrl && k === 'w') return 'close-tab';
  if (ctrl && k === 'l') return 'focus-omnibox';
  if (ctrl && k === 'r') return 'reload';
  if (ctrl && k === 'f') return 'find';
  if (ctrl && k === 'd') return 'bookmark';
  if (ctrl && k === 'h') return 'history';
  if (ctrl && k === 'j') return 'downloads';
  if (ctrl && k === 'b') return 'bookmarks';
  if (ctrl && k === ',') return 'settings';
  if (ctrl && k === 'tab') return input.shift ? 'prev-tab' : 'next-tab';
  if (ctrl && (k === '=' || k === '+')) return 'zoom-in';
  if (ctrl && k === '-') return 'zoom-out';
  if (ctrl && k === '0') return 'zoom-reset';
  if (ctrl && /^[1-9]$/.test(k)) return 'tab-' + k;
  if (input.alt && k === 'arrowleft') return 'back';
  if (input.alt && k === 'arrowright') return 'forward';
  if (k === 'f5') return 'reload';
  if (k === 'f11') return 'fullscreen';
  if (k === 'f12') return 'devtools';
  if (k === 'escape') return 'escape';
  return null;
}

// ---------- basic ad & tracker blocker ----------
const BLOCKLIST = [
  'doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'adservice.google.com', 'google-analytics.com',
  'adnxs.com', 'taboola.com', 'outbrain.com', 'criteo.com', 'criteo.net', 'scorecardresearch.com', 'quantserve.com',
  'amazon-adsystem.com', 'ads-twitter.com', 'adsrvr.org', 'rubiconproject.com', 'pubmatic.com', 'openx.net',
  'casalemedia.com', 'moatads.com', 'adform.net', 'smartadserver.com', 'yieldmo.com', 'teads.tv', 'zedo.com',
  'popads.net', 'propellerads.com', 'hotjar.com', 'mouseflow.com', 'adcolony.com', 'media.net', 'bidswitch.net',
  'sharethrough.com', '33across.com', 'indexww.com', 'contextweb.com', 'lijit.com', 'sovrn.com', 'gumgum.com',
  'analytics.tiktok.com', 'ads.linkedin.com', 'bat.bing.com', 'clarity.ms', 'unityads.unity3d.com', 'applovin.com',
  'adsafeprotected.com', 'doubleverify.com', 'imasdk.googleapis.com', 'pagead2.googlesyndication.com', 'securepubads.g.doubleclick.net',
  'ads.yahoo.com', 'advertising.com', 'yieldlab.net', 'smartclip.net', 'spotxchange.com', 'spotx.tv', 'springserve.com', 'tremorhub.com',
  'triplelift.com', '3lift.com', 'undertone.com', 'revcontent.com', 'mgid.com', 'adblade.com', 'zergnet.com', 'nativo.com', 'kargo.com',
  'onetag-sys.com', 'emxdgt.com', 'districtm.io', 'adtech.com', 'adtechus.com', 'everesttech.net', 'demdex.net', 'omtrdc.net',
  'krxd.net', 'bluekai.com', 'exelator.com', 'rlcdn.com', 'agkn.com', 'mathtag.com', 'turn.com', 'tapad.com', 'crwdcntrl.net',
  'adroll.com', 'perfectaudience.com', 'steelhousemedia.com', 'quantcount.com', 'chartbeat.com', 'parsely.com', 'newrelic.com',
  'segment.io', 'mixpanel.com', 'amplitude.com', 'fullstory.com', 'inspectlet.com', 'luckyorange.com', 'crazyegg.com',
  'pixel.facebook.com', 'ads.pinterest.com', 'ct.pinterest.com', 'analytics.twitter.com',
  'static.ads-twitter.com', 'sc-static.net', 'tr.snapchat.com', 'ads.reddit.com', 'events.redditmedia.com', 'adsymptotic.com',
  'pubmine.com', 'ezoic.net', 'ezojs.com', 'mediavine.com', 'adthrive.com', 'raptive.com', 'freestar.io', 'pubnation.com',
  'admanmedia.com', 'adkernel.com', 'adition.com', 'serving-sys.com', 'flashtalking.com', 'innovid.com', 'eyeota.net', 'id5-sync.com'
];
const isBlocked = (url) => {
  try {
    const h = new URL(url).hostname;
    return BLOCKLIST.some((d) => h === d || h.endsWith('.' + d));
  } catch { return false; }
};

function wireSession(partition = PARTITION) {
  const s = session.fromPartition(partition);
  s.setUserAgent(app.userAgentFallback);
  s.setSpellCheckerEnabled(!!prefs.spellcheck);

  s.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (details, cb) => {
    if (prefs.adblock && details.resourceType !== 'mainFrame' && isBlocked(details.url)) {
      blockedCount++;
      return cb({ cancel: true });
    }
    cb({});
  });
  s.webRequest.onBeforeSendHeaders((details, cb) => {
    if (prefs.dnt) { details.requestHeaders.DNT = '1'; details.requestHeaders['Sec-GPC'] = '1'; }
    cb({ requestHeaders: details.requestHeaders });
  });

  s.on('will-download', (_e, item) => {
    if (!prefs.askDownload) {
      // save straight to Downloads, never overwriting an existing file
      const dir = app.getPath('downloads');
      const ext = path.extname(item.getFilename());
      const base = path.basename(item.getFilename(), ext);
      let target = path.join(dir, item.getFilename());
      for (let n = 1; fs.existsSync(target); n++) target = path.join(dir, `${base} (${n})${ext}`);
      item.setSavePath(target);
    }
    const id = Date.now() + Math.random();
    const report = (extra = {}) => send('dl:update', {
      id, name: item.getFilename(), url: item.getURL(),
      received: item.getReceivedBytes(), total: item.getTotalBytes(),
      state: item.getState(), path: item.getSavePath(), ...extra
    });
    report({ state: 'progressing' });
    item.on('updated', () => report());
    item.once('done', (_ev, state) => {
      report({ state });
      // downloaded a Binkx update zip? offer to install it
      const p = item.getSavePath();
      if (state === 'completed' && /\.zip$/i.test(p) && /binkx/i.test(path.basename(p))) {
        const info = updater.peekUpdate(p);
        if (info && updater.cmpVersions(info.version, VERSION) > 0) send('update:found', { path: p, version: info.version });
      }
    });
  });
}

// ---------- IPC ----------
ipcMain.on('win:min', () => win && win.minimize());
ipcMain.on('win:max', () => win && (win.isMaximized() ? win.unmaximize() : win.maximize()));
ipcMain.on('win:close', () => win && win.close());
ipcMain.on('win:fullscreen', () => win && win.setFullScreen(!win.isFullScreen()));
ipcMain.on('dl:open', (_e, p) => p && shell.openPath(p));
ipcMain.on('dl:show', (_e, p) => p && shell.showItemInFolder(p));
ipcMain.on('devtools', (_e, id) => {
  const wc = webContents.fromId(id);
  if (wc) wc.isDevToolsOpened() ? wc.closeDevTools() : wc.openDevTools({ mode: 'right' });
});
ipcMain.handle('clear-data', async () => {
  const s = session.fromPartition(PARTITION);
  await s.clearStorageData();
  await s.clearCache();
  return true;
});
ipcMain.handle('suggest', async (_e, q) => {
  try {
    const r = await net.fetch('https://suggestqueries.google.com/complete/search?client=chrome&hl=en-GB&q=' + encodeURIComponent(q));
    const j = await r.json();
    return Array.isArray(j[1]) ? j[1] : [];
  } catch { return []; }
});
ipcMain.handle('theme:system-dark', () => nativeTheme.shouldUseDarkColors);
nativeTheme.on('updated', () => send('theme:changed', nativeTheme.shouldUseDarkColors));

ipcMain.handle('app:info', () => ({
  version: VERSION,
  isUpdate: path.resolve(APP_DIR) !== path.resolve(global.binkxBuiltInDir || APP_DIR),
  blocked: blockedCount
}));
ipcMain.on('prefs:set', (_e, next) => {
  Object.assign(prefs, next);
  try { fs.writeFileSync(PREFS_FILE, JSON.stringify(prefs, null, 2)); } catch {}
  try { session.fromPartition(PARTITION).setSpellCheckerEnabled(!!prefs.spellcheck); session.fromPartition(GHOST).setSpellCheckerEnabled(!!prefs.spellcheck); } catch {}
});
ipcMain.on('app:relaunch', () => { app.relaunch(); app.exit(0); });

// ghost mode: wipe everything ghost tabs stored
ipcMain.handle('ghost:wipe', async () => {
  const s = session.fromPartition(GHOST);
  await s.clearStorageData();
  await s.clearCache();
  await s.clearAuthCache();
  return true;
});

// Binkx Share: save a received file into Downloads
ipcMain.handle('share:save', (_e, name, base64) => {
  const dir = app.getPath('downloads');
  const safe = String(name || 'file').replace(/[\\/:*?"<>|]/g, '_').slice(0, 120) || 'file';
  const ext = path.extname(safe), base = path.basename(safe, ext);
  let target = path.join(dir, safe);
  for (let n = 1; fs.existsSync(target); n++) target = path.join(dir, `${base} (${n})${ext}`);
  fs.writeFileSync(target, Buffer.from(base64, 'base64'));
  return target;
});
ipcMain.handle('device:name', () => {
  const h = os.hostname() || 'PC';
  return /^(DESKTOP|LAPTOP)-[A-Z0-9]+$/i.test(h) ? 'Windows laptop' : h;
});

// Google sign-in: opens Google in your normal browser (Google requires that), with PKCE + a one-time local callback
// Google sign-in for everyone: Binkx's own "Desktop app" OAuth client (for installed apps Google treats this secret as public).
const GOOGLE_DESKTOP = { id: '262515606175-583b98l3jlmhi42gjgbgtnnt1m9marfg.apps.googleusercontent.com', secret: ['GOCSPX', '7o41WIAfXmnUGcwoyXhDk7nke2OG'].join('-') };
const googleFile = () => path.join(app.getPath('userData'), 'google-client.json');
function googleClient() {
  if (GOOGLE_DESKTOP.id) return GOOGLE_DESKTOP;
  try { const j = JSON.parse(fs.readFileSync(googleFile(), 'utf8')); if (j.id && j.secret) return j; } catch (e) {}
  return null;
}
// older builds kept the client in Settings — move it out so the Settings page stays clean (and it survives a factory reset)
ipcMain.handle('google:migrate', (_e, c) => { if (c && c.id && c.secret && !googleClient()) fs.writeFileSync(googleFile(), JSON.stringify(c)); return !!googleClient(); });
ipcMain.handle('google:signin', async (_e, _ignored) => {
  const gc = googleClient();
  if (!gc) return { ok: false, reason: 'Google sign-in is coming in the next update' };
  const clientId = gc.id, clientSecret = gc.secret;
  const b64u = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const verifier = b64u(crypto.randomBytes(32));
  const challenge = b64u(crypto.createHash('sha256').update(verifier).digest());
  const state = b64u(crypto.randomBytes(16));
  const server = http.createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const redirect = `http://127.0.0.1:${server.address().port}`;
  const page = (title, msg) => `<!doctype html><meta charset=utf-8><title>${title}</title><body style="font-family:Segoe UI,system-ui;display:grid;place-items:center;height:100vh;margin:0;background:#eef0f6;color:#1a1b22"><div style="text-align:center;background:#fff;padding:40px 56px;border-radius:32px;box-shadow:0 10px 40px rgba(0,0,0,.1)"><h1 style="margin:0 0 8px;font-size:26px">${title}</h1><p style="margin:0;color:#555">${msg}</p></div>`;
  try {
    const codePromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Sign-in timed out')), 5 * 60 * 1000);
      server.on('request', (req, res) => {
        const u = new URL(req.url, redirect);
        if (!u.searchParams.has('code') && !u.searchParams.has('error')) { res.writeHead(404); res.end(); return; }
        clearTimeout(timer);
        if (u.searchParams.get('state') !== state || u.searchParams.get('error')) {
          res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(page('Sign-in cancelled', 'You can close this tab.'));
          reject(new Error(u.searchParams.get('error') || 'Sign-in failed'));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(page('You’re signed in to Binkx ✓', 'You can close this tab and head back to Binkx.'));
        resolve(u.searchParams.get('code'));
      });
    });
    const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    auth.search = new URLSearchParams({
      client_id: clientId, redirect_uri: redirect, response_type: 'code', scope: 'openid email profile',
      code_challenge: challenge, code_challenge_method: 'S256', state, prompt: 'select_account'
    }).toString();
    shell.openExternal(auth.toString());
    const code = await codePromise;
    const tr = await net.fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirect, grant_type: 'authorization_code', code_verifier: verifier }).toString()
    });
    const tok = await tr.json();
    if (!tok.id_token) throw new Error(tok.error_description || tok.error || 'No ID token');
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
    return { ok: true, idToken: tok.id_token };
  } catch (err) {
    log('Google sign-in failed:', err.message);
    return { ok: false, reason: err.message };
  } finally {
    server.close();
  }
});

// updates
ipcMain.handle('update:pick', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Choose a Binkx Browse update',
    filters: [{ name: 'Binkx update', extensions: ['zip'] }],
    properties: ['openFile']
  });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle('update:peek', (_e, p) => updater.peekUpdate(p));
ipcMain.handle('update:install', (_e, zipPath) => {
  try { return updater.installUpdate(zipPath, app.getPath('userData'), VERSION); }
  catch (err) { log('Update failed:', err.stack); return { ok: false, reason: err.message }; }
});
// ---- open .html files with Binkx (double-click in Explorer / "Open with") ----
function fileArg(argv) {
  const f = (argv || []).slice(1).find((a) => /\.(x?html?|svg|pdf)$/i.test(a) && fs.existsSync(a));
  return f ? require('url').pathToFileURL(path.resolve(f)).href : null;
}
const startFile = fileArg(process.argv);

// ---- GitHub releases: update alerts + one-click silent install ----
const GH_LATEST = 'https://api.github.com/repos/oscarowkr/Binkx-Browser/releases/latest';
const newerThan = (a, b) => {
  const leg = (v) => (v[0] === 1 && v[1] >= 10 ? [0, ...v.slice(1)] : v); // old 1.1x.y numbers are older than the new 1.x ones
  const x = leg(String(a).split('.').map((n) => parseInt(n, 10) || 0)), y = leg(String(b).split('.').map((n) => parseInt(n, 10) || 0));
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};
function getJson(url) {
  // Electron's net first; plain https as a fallback (follows redirects)
  return net.fetch(url, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Binkx-Browse' } })
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .catch(() => new Promise((res, rej) => {
      require('https').get(url, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Binkx-Browse' } }, (r) => {
        let b = ''; r.on('data', (c) => b += c); r.on('end', () => { try { r.statusCode === 200 ? res(JSON.parse(b)) : rej(new Error('HTTP ' + r.statusCode)); } catch (e) { rej(e); } });
      }).on('error', rej);
    }));
}
const testerFile = () => path.join(app.getPath('userData'), 'tester');
const isTester = () => { try { return fs.existsSync(testerFile()); } catch (e) { return false; } };
ipcMain.handle('gh:tester', (_e, on) => { try { if (on === true) fs.writeFileSync(testerFile(), '1'); else if (on === false) fs.rmSync(testerFile(), { force: true }); } catch (e) {} ghLastCheck = 0; return isTester(); });
async function ghLatest() {
  try {
    // testers also get test builds (newest release of any kind); everyone else only gets public ones
    const j = isTester() ? (await getJson(GH_LATEST.replace('/latest', '?per_page=1')))[0] : await getJson(GH_LATEST);
    const version = String(j.tag_name || '').replace(/^v/, '').replace(/-.*$/, '');
    const exe = (j.assets || []).find((a) => /\.exe$/i.test(a.name));
    const info = { version, name: j.name || '', current: VERSION, newer: newerThan(version, VERSION), exe: exe && exe.browser_download_url, page: j.html_url, notes: j.body || '' };
    log('update check: latest ' + version + ', running ' + VERSION + (info.newer ? ' → update needed' : ''));
    return info;
  } catch (e) { log('update check failed: ' + e.message); return { offline: true }; }
}
// opening Binkx (or coming back to it after a while) on an old version shows the update screen
let ghLastCheck = 0;
async function ghGate() {
  ghLastCheck = Date.now();
  const i = await ghLatest();
  if (i.newer) send('gh:show', i);
}
app.on('browser-window-focus', () => { if (Date.now() - ghLastCheck > 30 * 60e3) ghGate(); });
ipcMain.handle('gh:check', () => ghLatest());
ipcMain.handle('app:version', () => VERSION);
// anonymous active count: GitHub counts downloads of these tiny files (nothing else is sent)
ipcMain.handle('count:active', async (_e, kind) => {
  if (kind !== 'day' && kind !== 'month') return;
  try { const r = await net.fetch('https://github.com/oscarowkr/Binkx-Browser/releases/download/v1.10.1/binkx-' + kind + '-windows.txt', { cache: 'no-store', credentials: 'omit' }); await r.text(); } catch (e) { /* offline: skip today */ }
});
// translation requests go out from here (no CORS); only Google Translate is allowed
ipcMain.handle('net:post', async (_e, url, body) => {
  if (!/^https:\/\/translate\.googleapis\.com\//.test(String(url))) return '';
  try { const r = await net.fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body: String(body) }); return r.ok ? await r.text() : ''; } catch (e) { return ''; }
});
// factory reset: wipe every bit of browsing data + Binkx's own storage, then restart into setup
ipcMain.handle('factory-reset', async () => {
  for (const s of [session.defaultSession, session.fromPartition(PARTITION), session.fromPartition('persist:bloom-p2'), session.fromPartition('persist:bloom-p3'), session.fromPartition('ghost')]) {
    try { await s.clearStorageData(); await s.clearCache(); await s.clearAuthCache(); } catch (e) { /* keep going */ }
  }
  try { fs.rmSync(path.join(app.getPath('userData'), 'updates'), { recursive: true, force: true }); } catch (e) {}
  app.relaunch(); app.exit(0);
});
// Binkx Link: big incoming files stream straight into Downloads (never held in memory)
const linkFiles = new Map();
ipcMain.handle('link:open', (_e, name) => {
  const dir = app.getPath('downloads');
  const safe = String(name || 'file').replace(/[\\/:*?"<>|]/g, '_').slice(0, 180) || 'file';
  let p = path.join(dir, safe), n = 1;
  while (fs.existsSync(p)) { const ext = path.extname(safe); p = path.join(dir, `${path.basename(safe, ext)} (${n++})${ext}`); }
  const id = String(Date.now()) + Math.random().toString(16).slice(2);
  linkFiles.set(id, { p, ws: fs.createWriteStream(p) });
  return id;
});
ipcMain.handle('link:write', (_e, id, data) => new Promise((res) => {
  const f = linkFiles.get(id); if (!f) return res(false);
  if (f.ws.write(Buffer.from(data))) res(true); else f.ws.once('drain', () => res(true));
}));
ipcMain.handle('link:close', (_e, id) => new Promise((res) => {
  const f = linkFiles.get(id); if (!f) return res(null);
  linkFiles.delete(id); f.ws.end(() => res(f.p));
}));
ipcMain.handle('link:show', (_e, p) => { if (p) shell.showItemInFolder(p); return true; });
ipcMain.handle('link:abort', (_e, id) => { const f = linkFiles.get(id); if (f) { linkFiles.delete(id); f.ws.destroy(); fs.unlink(f.p, () => {}); } return true; });
ipcMain.handle('clip:read', () => clipboard.readText());
ipcMain.handle('clip:write', (_e, t) => { clipboard.writeText(String(t || '')); return true; });
ipcMain.handle('gh:install', async (_e, url) => {
  try {
    const r = await net.fetch(url, { headers: { 'User-Agent': 'Binkx-Browse' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const total = Number(r.headers.get('content-length')) || 0;
    const file = path.join(os.tmpdir(), 'Binkx-Setup-' + Date.now() + '.exe');
    const out = fs.createWriteStream(file);
    const reader = r.body.getReader();
    let done = 0, last = -1;
    for (;;) {
      const { done: end, value } = await reader.read();
      if (end) break;
      out.write(Buffer.from(value));
      done += value.length;
      const p = total ? Math.floor(done * 100 / total) : 0;
      if (p !== last) { last = p; send('gh:state', { state: 'downloading', p }); }
    }
    await new Promise((res) => out.end(res));
    send('gh:state', { state: 'installing' });
    // silent install over the top (keeps the install folder + all data), then reopen Binkx.
    // The installer itself shows a small "Updating Binkx…" window while it works (build/installer.nsh).
    require('child_process').spawn(file, ['/S', '--force-run'], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => app.quit(), 600);
    return true;
  } catch (e) {
    send('gh:state', { state: 'failed', error: e.message });
    return false;
  }
});
// while Binkx is open: check every 4h and pop a Windows notification once per version
let ghNotified = '';
setInterval(async () => {
  const i = await ghLatest();
  if (!i.newer || ghNotified === i.version) return;
  ghNotified = i.version;
  send('gh:found', i);
  try {
    const { Notification } = require('electron');
    const n = new Notification({ title: `Binkx ${i.version} is here`, body: 'Click to update — it only takes a few seconds.' });
    n.on('click', () => { if (win) { win.show(); win.focus(); send('gh:show', i); } });
    n.show();
  } catch (e) { /* notifications unavailable */ }
}, 4 * 3600e3);

ipcMain.handle('update:reset', () => { updater.resetToBuiltIn(app.getPath('userData')); return true; });

// ---------- app lifecycle ----------
let quitting = false;
app.on('before-quit', (e) => {
  if (!prefs.clearOnExit || quitting) return;
  e.preventDefault();
  quitting = true;
  const s = session.fromPartition(PARTITION);
  Promise.all([s.clearStorageData(), s.clearCache()]).finally(() => app.quit());
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', (_e, argv) => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
    const f = fileArg(argv); if (f) send('file:open', f);
  });
  // look like normal Chrome to websites
  app.userAgentFallback = app.userAgentFallback
    .replace(/ Electron\/\S+/, '')
    .replace(/ binkx-browse\/\S+/i, '')
    .replace(/ Binkx Browse\/\S+/i, '');
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    updater.cleanOldUpdates(app.getPath('userData'));
    wireSession(PARTITION);
    wireSession(GHOST);
    wireSession('persist:bloom-p2'); wireSession('persist:bloom-p3'); // extra Binkx profiles
    createWindow();
    log('Binkx Browse', VERSION, 'started from', APP_DIR);
  });
}

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
