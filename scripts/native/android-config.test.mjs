import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { androidGradle, androidOverlay, configureAndroid, configureBrowser, configureCallback, configureGradle, configureManifest } from './android-config.mjs';

const build = `apply plugin: 'com.android.application'
android {
    defaultConfig {
        applicationId 'dev.vppkatta.app'
        versionCode 1
        versionName '1.0'
    }
    buildTypes {
        release { minifyEnabled false }
    }
}
apply from: 'capacitor.build.gradle'
// Existing custom configuration stays intact.
`;

const manifest = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <!-- <application android:allowBackup="true"> example only -->
    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:theme="@style/AppTheme">
        <activity android:name=".MainActivity" android:exported="true" />
    </application>
    <uses-permission android:name="android.permission.INTERNET" />
</manifest>
`;

test('Gradle preserves the full template and appends the managed override last', () => {
  const result = configureGradle(build);
  assert.ok(result.startsWith(build));
  assert.match(result, /apply from: 'capacitor\.build\.gradle'[\s\S]*apply from: 'katta\.gradle'/);
  assert.equal(configureGradle(result), result);
  assert.equal(result.split("apply from: 'katta.gradle'").length, 2);
});

test('Gradle supports CRLF and a missing final newline deterministically', () => {
  for (const source of [build.trimEnd(), build.replaceAll('\n', '\r\n')]) {
    const result = configureGradle(source);
    assert.ok(result.startsWith(source));
    assert.equal(configureGradle(result), result);
    if (source.includes('\r\n')) assert.equal(result.replaceAll('\r\n', '').includes('\n'), false);
  }
});

test('Gradle refuses partial, duplicate, edited and unmanaged markers', () => {
  const configured = configureGradle(build);
  for (const source of [
    build + '// BEGIN KATTA ANDROID CONFIG\n',
    build + '// END KATTA ANDROID CONFIG\n',
    configured + '// BEGIN KATTA ANDROID CONFIG\n',
    configured.replace("apply from: 'katta.gradle'", "apply from: 'custom.gradle'"),
    build + "apply from: 'katta.gradle'\n",
    configured + "apply from: 'katta.gradle'\n"
  ]) assert.throws(() => configureGradle(source), /marker|unmanaged/);
});

test('manifest disables backup and cleartext without changing unrelated XML', () => {
  const result = configureManifest(manifest);
  assert.equal(result, manifest.replace('        android:allowBackup="true"', '        android:allowBackup="false"')
    .replace('android:theme="@style/AppTheme">', 'android:theme="@style/AppTheme" android:usesCleartextTraffic="false">'));
  assert.equal(configureManifest(result), result);
});

test('manifest supports missing attributes, single quotes, CRLF and self-closing tags', () => {
  for (const source of [
    '<manifest><application /></manifest>',
    "<manifest><application android:allowBackup = 'true' android:usesCleartextTraffic='true'></application></manifest>",
    manifest.replaceAll('\n', '\r\n')
  ]) {
    const result = configureManifest(source);
    assert.match(result, /android:allowBackup="false"/);
    assert.match(result, /android:usesCleartextTraffic="false"/);
    assert.equal(configureManifest(result), result);
    if (source.includes('\r\n')) assert.equal(result.replaceAll('\r\n', '').includes('\n'), false);
  }
});

test('manifest refuses missing, multiple or duplicate security attributes', () => {
  for (const source of [
    '<manifest />',
    '<application /><application />',
    '<application android:allowBackup="true" android:allowBackup="false" />',
    '<application android:usesCleartextTraffic="true" android:usesCleartextTraffic="false" />'
  ]) assert.throws(() => configureManifest(source), /application|Duplicate/);
});

test('browser dependency is added once and preserves existing declarations and CRLF', () => {
  for (const source of [build, build.replaceAll('\n', '\r\n')]) {
    const result = configureBrowser(source);
    assert.ok(result.startsWith(source));
    assert.match(result, /implementation "androidx\.browser:browser:1\.8\.0"/);
    assert.equal(configureBrowser(result), result);
    if (source.includes('\r\n')) assert.equal(result.replaceAll('\r\n', '').includes('\n'), false);
  }
  const existing = build + "dependencies {\n    implementation('androidx.browser:browser:1.8.0')\n}\n";
  assert.equal(configureBrowser(existing), existing);
  assert.throws(() => configureBrowser(existing + 'implementation "androidx.browser:browser:1.8.0"\n'), /Duplicate/);
});

test('callback filter targets MainActivity once and preserves unrelated filters', () => {
  const launcher = '<intent-filter><action android:name="android.intent.action.MAIN" /></intent-filter>';
  for (const source of [manifest, manifest.replace(' />\n    </application>', `>${launcher}</activity>\n    </application>`),
    manifest.replaceAll('\n', '\r\n')]) {
    const result = configureCallback(source);
    assert.match(result, /android:scheme="dev\.vppkatta\.app" android:host="oauth" android:pathPrefix="\/callback"/);
    assert.match(result, /android.intent.category.BROWSABLE/);
    assert.equal(configureCallback(result), result);
    if (source.includes(launcher)) assert.ok(result.includes(launcher));
    if (source.includes('\r\n')) assert.equal(result.replaceAll('\r\n', '').includes('\n'), false);
  }
  const configured = configureCallback(manifest);
  assert.throws(() => configureCallback(configured.replace('android:host="oauth"', 'android:host="other"')), /malformed/);
  assert.throws(() => configureCallback(manifest.replace('.MainActivity', '.OtherActivity')), /MainActivity/);
  const filter = configured.match(/<intent-filter>[\s\S]*?<\/intent-filter>/)[0];
  assert.throws(() => configureCallback(configured.replace('</activity>', `${filter}</activity>`)), /Duplicate/);
});

test('fresh Android generation restores every overlay file and is repeatable after sync', (t) => {
  const android = mkdtempSync(path.join(os.tmpdir(), 'katta-android-'));
  // Keep isolated generated fixtures for inspection; no deletion of host files.
  const app = path.join(android, 'app');
  const main = path.join(app, 'src/main');
  mkdirSync(main, { recursive: true });
  writeFileSync(path.join(app, 'build.gradle'), build);
  writeFileSync(path.join(main, 'AndroidManifest.xml'), manifest);
  configureAndroid(android);
  const nextBuild = readFileSync(path.join(app, 'build.gradle'), 'utf8');
  const nextManifest = readFileSync(path.join(main, 'AndroidManifest.xml'), 'utf8');
  assert.equal(nextBuild, configureGradle(configureBrowser(build)));
  assert.equal(nextManifest, configureCallback(configureManifest(manifest)));
  assert.equal(readFileSync(path.join(app, 'katta.gradle'), 'utf8'), androidGradle);
  const files = readdirSync(androidOverlay, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  assert.equal(files.length, 21);
  for (const entry of files) {
    const relative = path.relative(androidOverlay, path.join(entry.parentPath, entry.name));
    assert.deepEqual(readFileSync(path.join(main, relative)), readFileSync(path.join(androidOverlay, relative)));
  }
  const activity = path.join(main, 'java/dev/vppkatta/app/MainActivity.java');
  writeFileSync(activity, '// Simulate cap sync replacing native sources.\n');
  configureAndroid(android);
  assert.equal(readFileSync(path.join(app, 'build.gradle'), 'utf8'), nextBuild);
  assert.equal(readFileSync(path.join(main, 'AndroidManifest.xml'), 'utf8'), nextManifest);
  assert.deepEqual(readFileSync(activity), readFileSync(path.join(androidOverlay, 'java/dev/vppkatta/app/MainActivity.java')));
  assert.match(readFileSync(activity, 'utf8'), /registerPlugin\(KattaAuthPlugin.class\)/);
});

test('generated Gradle consumes version properties and runtime signing environment only', () => {
  assert.match(androidGradle, /findProperty\('kattaVersionName'\)/);
  assert.match(androidGradle, /findProperty\('kattaVersionCode'\)/);
  assert.match(androidGradle, /android\.defaultConfig\.versionName = kattaName\.toString\(\)/);
  assert.match(androidGradle, /android\.defaultConfig\.versionCode = kattaCode\.toString\(\)\.toInteger\(\)/);
  assert.match(androidGradle, /2100000000L/);
  assert.ok(androidGradle.includes('\\.'));
  for (const key of ['KATTA_ANDROID_KEYSTORE', 'ANDROID_KEYSTORE_PASSWORD', 'ANDROID_KEY_ALIAS', 'ANDROID_KEY_PASSWORD']) {
    assert.ok(androidGradle.includes(`'${key}'`));
  }
  assert.match(androidGradle, /System\.getenv\(it\)/);
  assert.match(androidGradle, /kattaSigningCount != 0 && kattaSigningCount != kattaSigning\.size\(\)/);
  assert.match(androidGradle, /if \(kattaSigningCount == kattaSigning\.size\(\)\)/);
  assert.match(androidGradle, /android\.buildTypes\.release\.signingConfig = kattaRelease/);
  assert.doesNotMatch(androidGradle, /println|logger\.|ANDROID_KEYSTORE_BASE64/);
});
