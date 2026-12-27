import test from 'node:test';
import assert from 'node:assert/strict';
import { androidGradle, configureGradle, configureManifest } from './android-config.mjs';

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
