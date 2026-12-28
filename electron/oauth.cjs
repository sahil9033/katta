const crypto = require('node:crypto');
const http = require('node:http');

function base64Url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function createPkcePair() {
  const verifier = base64Url(crypto.randomBytes(32));
  const challenge = base64Url(crypto.createHash('sha256').update(verifier).digest());
  return { verifier, challenge };
}

function buildGoogleAuthUrl({ clientId, redirectUri, state, codeChallenge }) {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    state,
    hd: 'pvppcoe.ac.in',
    prompt: 'select_account'
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

async function exchangeGoogleCode({ clientId, code, codeVerifier, redirectUri, fetcher = fetch }) {
  const body = new URLSearchParams({
    client_id: clientId,
    code,
    code_verifier: codeVerifier,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code'
  });
  const res = await fetcher('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString()
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id_token) {
    throw new Error(data.error_description || data.error || `Token exchange failed (${res.status}).`);
  }
  return { idToken: String(data.id_token) };
}

function runDesktopGoogleOAuth({ clientId, openExternal, timeoutMs = 180000 }) {
  if (!clientId || typeof clientId !== 'string' || !clientId.trim()) {
    return Promise.resolve({
      error: 'Google desktop OAuth client ID (VITE_GOOGLE_DESKTOP_CLIENT_ID) is not configured yet.'
    });
  }
  const cleanClientId = clientId.trim();
  const state = crypto.randomBytes(24).toString('hex');
  const { verifier, challenge } = createPkcePair();

  return new Promise((resolve) => {
    let settled = false;
    let timer = null;
    const server = http.createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        if (reqUrl.pathname !== '/oauth/callback') {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const errParam = reqUrl.searchParams.get('error');
        const returnedState = reqUrl.searchParams.get('state');
        const code = reqUrl.searchParams.get('code');

        if (returnedState !== state) {
          res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Invalid OAuth state.');
          finish({ error: 'OAuth state validation failed.' });
          return;
        }
        if (errParam) {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<html><body style="font-family:sans-serif;padding:32px"><h2>Sign-in cancelled</h2><p>You can close this tab and return to Katta.</p></body></html>');
          finish({ cancelled: true });
          return;
        }
        if (!code || returnedState !== state) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<html><body style="font-family:sans-serif;padding:32px"><h2>Invalid sign-in response</h2><p>State check failed. Please return to Katta and try again.</p></body></html>');
          finish({ error: 'OAuth state validation failed.' });
          return;
        }

        const addr = server.address();
        const redirectUri = `http://127.0.0.1:${addr.port}/oauth/callback`;
        const { idToken } = await exchangeGoogleCode({
          clientId: cleanClientId,
          code,
          codeVerifier: verifier,
          redirectUri
        });
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<html><body style="font-family:sans-serif;padding:32px"><h2>Signed in to Katta</h2><p>You can close this tab and return to the Katta app.</p></body></html>');
        finish({ idToken });
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<html><body style="font-family:sans-serif;padding:32px"><h2>Sign-in failed</h2><p>Please return to Katta and try again.</p></body></html>');
        finish({ error: err instanceof Error ? err.message : 'OAuth exchange failed.' });
      }
    });

    function finish(result) {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      try { server.close(); } catch {}
      resolve(result);
    }

    server.on('error', (err) => finish({ error: err.message }));
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const redirectUri = `http://127.0.0.1:${addr.port}/oauth/callback`;
      const authUrl = buildGoogleAuthUrl({
        clientId: cleanClientId,
        redirectUri,
        state,
        codeChallenge: challenge
      });
      timer = setTimeout(() => finish({ cancelled: true }), timeoutMs);
      Promise.resolve(openExternal(authUrl)).catch((err) =>
        finish({ error: err instanceof Error ? err.message : 'Could not open system browser.' })
      );
    });
  });
}

module.exports = {
  createPkcePair,
  buildGoogleAuthUrl,
  exchangeGoogleCode,
  runDesktopGoogleOAuth
};
