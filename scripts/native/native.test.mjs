import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { checkEnvironment, checkSigning, checkTag, versionCode, root } from './check.mjs';
const require = createRequire(import.meta.url);
const { isLocal, externalHttps, assetPath, CSP_POLICY } = require('../../electron/policy.cjs');
const { createPkcePair, buildGoogleAuthUrl, runDesktopGoogleOAuth } = require('../../electron/oauth.cjs');

test('native versions and exact tags', () => {
  assert.equal(versionCode('1.2.3'), 1002003);
  for (const version of ['1.0', '1.0.0-beta', '01.0.0', '1.1000.0', '0.0.0']) assert.throws(() => versionCode(version));
  checkTag('v1.0.0', '1.0.0');
  assert.throws(() => checkTag('v1.0.1', '1.0.0'));
});
test('partial signing never silently produces unsigned release', () => {
  assert.equal(checkSigning({}, ['a', 'b']), false);
  assert.equal(checkSigning({ a: 'x', b: 'y' }, ['a', 'b']), true);
  assert.throws(() => checkSigning({ a: 'x' }, ['a', 'b']));
});
test('local origin and external HTTPS validation', () => {
  assert.ok(isLocal('katta://app/profile'));
  for (const url of ['https://app/', 'katta://evil/', 'katta://user@app/', 'katta://app:123/']) assert.equal(isLocal(url), false);
  assert.equal(externalHttps('https://github.com/sahil9033/katta'), 'https://github.com/sahil9033/katta');
  for (const url of ['javascript:alert(1)', 'file:///tmp/a', 'http://github.com', 'https://user:pw@github.com',
    'https://localhost', 'https://127.0.0.1', 'https://[::1]', 'https://example.local', 'https://github.com:8443']) assert.equal(externalHttps(url), null);
});
test('bundled asset paths cannot escape root', () => {
  const root = path.resolve('dist');
  assert.equal(assetPath(root, 'katta://app/assets/main.js'), path.join(root, 'assets/main.js'));
  for (const url of ['katta://evil/a', 'katta://app/%2e%2e%2fsecret', 'katta://app/%5csecret', 'katta://app/%00', 'katta://app/%zz']) assert.equal(assetPath(root, url), null);
});
test('workflow stays tag-gated with manual artifacts only and minimal permissions', () => {
  const yaml = require('js-yaml');
  const workflow = yaml.load(readFileSync(path.join(root, '.github/workflows/native-release.yml'), 'utf8'));
  assert.deepEqual(workflow.on.push.tags, ['v*.*.*']);
  assert.ok(Object.hasOwn(workflow.on, 'workflow_dispatch'));
  assert.equal(workflow.permissions.contents, 'read');
  assert.equal(workflow.jobs.release.permissions.contents, 'write');
  assert.ok(workflow.jobs.release.if.includes("github.event_name == 'push'"));
  assert.ok(workflow.jobs.release.if.includes("needs.android.outputs.signed == 'true'"));
  assert.ok(workflow.jobs.release.if.includes("needs.windows.outputs.signed == 'true'"));
  assert.ok(workflow.jobs.release.if.includes("vars.KATTA_NATIVE_RELEASE_READY == 'true'"));
  const releaseScript = readFileSync(path.join(root, 'scripts/native/release.mjs'), 'utf8');
  assert.ok(releaseScript.includes("'--draft'"));
  assert.equal(workflow.jobs.android['runs-on'], 'ubuntu-latest');
  assert.equal(workflow.jobs.windows['runs-on'], 'windows-latest');
  for (const job of Object.values(workflow.jobs)) {
    for (const step of job.steps) {
      if (step.uses) assert.match(step.uses, /^actions\/[a-z-]+@[a-f0-9]{40}$/);
    }
  }
});
test('release script refuses to publish outside the authorized tag workflow', () => {
  const result = spawnSync(process.execPath, ['scripts/native/release.mjs'], {
    cwd: root, encoding: 'utf8', env: { ...process.env, GITHUB_EVENT_NAME: 'workflow_dispatch' }
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Publication requires a version-tag push/);
});
test('required Firebase build configuration fails safely without disclosing values', () => {
  assert.throws(() => checkEnvironment({}), /Missing build configuration: VITE_FIREBASE_API_KEY/);
});

test('Electron CSP blocks unsafe-eval, wildcards, plugins and framing', () => {
  assert.ok(CSP_POLICY.includes("object-src 'none'"));
  assert.ok(CSP_POLICY.includes("frame-ancestors 'none'"));
  assert.ok(CSP_POLICY.includes("form-action 'self'"));
  assert.ok(!CSP_POLICY.includes('unsafe-eval'));
  assert.ok(!CSP_POLICY.includes('* '));
  assert.ok(CSP_POLICY.includes('https://identitytoolkit.googleapis.com'));
  assert.ok(CSP_POLICY.includes('https://www.vpp-katta.workers.dev'));
});

test('native desktop Google OAuth PKCE & state handling', async () => {
  const { verifier, challenge } = createPkcePair();
  assert.ok(verifier.length >= 43);
  assert.notEqual(verifier, challenge);

  const authUrl = new URL(buildGoogleAuthUrl({
    clientId: 'test-client.apps.googleusercontent.com',
    redirectUri: 'http://127.0.0.1:54321/oauth/callback',
    state: 'state123',
    codeChallenge: challenge
  }));
  assert.equal(authUrl.searchParams.get('hd'), 'pvppcoe.ac.in');
  assert.equal(authUrl.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(authUrl.searchParams.get('state'), 'state123');

  const missing = await runDesktopGoogleOAuth({ clientId: '', openExternal: () => {} });
  assert.match(missing.error, /VITE_GOOGLE_DESKTOP_CLIENT_ID/);

  // Cancellation flow
  const cancelRes = await runDesktopGoogleOAuth({
    clientId: 'test-client',
    openExternal: async (url) => {
      const u = new URL(url);
      const cb = new URL(u.searchParams.get('redirect_uri'));
      cb.searchParams.set('error', 'access_denied');
      cb.searchParams.set('state', u.searchParams.get('state'));
      await fetch(cb.href);
    }
  });
  assert.equal(cancelRes.cancelled, true);

  // State mismatch rejection
  const badStateRes = await runDesktopGoogleOAuth({
    clientId: 'test-client',
    openExternal: async (url) => {
      const u = new URL(url);
      const cb = new URL(u.searchParams.get('redirect_uri'));
      cb.searchParams.set('code', 'abc');
      cb.searchParams.set('state', 'wrong-state');
      await fetch(cb.href);
    }
  });
  assert.match(badStateRes.error, /state validation failed/i);
});

test('VPP native branding icons exist for Windows and Android', () => {
  const { existsSync, statSync } = require('node:fs');
  for (const rel of [
    'electron/icon.ico',
    'electron/icon.png',
    'scripts/native/android-overlay/res/mipmap-mdpi/ic_launcher.png',
    'scripts/native/android-overlay/res/mipmap-hdpi/ic_launcher.png',
    'scripts/native/android-overlay/res/mipmap-xhdpi/ic_launcher.png',
    'scripts/native/android-overlay/res/mipmap-xxhdpi/ic_launcher.png',
    'scripts/native/android-overlay/res/mipmap-xxxhdpi/ic_launcher.png',
    'scripts/native/android-overlay/res/mipmap-xxxhdpi/ic_launcher_round.png',
    'scripts/native/android-overlay/res/mipmap-xxxhdpi/ic_launcher_foreground.png'
  ]) {
    const full = path.join(root, rel);
    assert.ok(existsSync(full), `Missing icon: ${rel}`);
    assert.ok(statSync(full).size > 500, `Icon too small: ${rel}`);
  }
});
