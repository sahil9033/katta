import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { checkEnvironment, checkSigning, checkTag, versionCode, root } from './check.mjs';
const require = createRequire(import.meta.url);
const { isLocal, externalHttps, assetPath } = require('../../electron/policy.cjs');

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
