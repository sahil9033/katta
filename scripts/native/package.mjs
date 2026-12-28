import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { checkSigning, pkg, root, versionCode } from './check.mjs';
import { configureAndroid } from './android-config.mjs';

function run(command, args, cwd = root) {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit', env: process.env });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed (${result.status}).`);
}
const cap = (command) => run(process.execPath, ['node_modules/@capacitor/cli/bin/capacitor', command, 'android']);
const android = path.join(root, 'android');
const command = process.argv[2];
if (command === 'android-init' || command === 'android-sync') {
  versionCode(pkg.version);
  if (!existsSync(path.join(root, 'dist/index.html'))) throw new Error('Run npm run native:build first.');
  if (!existsSync(android)) cap('add');
  cap('sync');
  configureAndroid(android);
} else if (command === 'android-apk') {
  if (!existsSync(path.join(android, 'app/build.gradle'))) throw new Error('Run npm run android:sync first.');
  const signed = checkSigning(process.env, ['ANDROID_KEYSTORE_BASE64', 'ANDROID_KEYSTORE_PASSWORD', 'ANDROID_KEY_ALIAS', 'ANDROID_KEY_PASSWORD']);
  const temp = process.env.RUNNER_TEMP || process.env.TEMP || process.env.TMPDIR;
  if (signed && !temp) throw new Error('Signing requires a temporary directory.');
  if (signed) {
    // Keystore stays outside the repository and is never printed.
    const keystore = path.join(temp, 'katta-release.keystore');
    writeFileSync(keystore, Buffer.from(process.env.ANDROID_KEYSTORE_BASE64, 'base64'), { mode: 0o600, flag: 'wx' });
    process.env.KATTA_ANDROID_KEYSTORE = keystore;
  }
  const args = ['--no-daemon', 'assembleRelease', `-PkattaVersionName=${pkg.version}`, `-PkattaVersionCode=${versionCode(pkg.version)}`];
  if (process.platform === 'win32') run('cmd.exe', ['/d', '/c', 'gradlew.bat', ...args], android);
  else run('bash', ['gradlew', ...args], android);
  const source = path.join(android, `app/build/outputs/apk/release/app-release${signed ? '' : '-unsigned'}.apk`);
  const output = path.join(root, 'native-output/android');
  mkdirSync(output, { recursive: true });
  const name = `Katta-${pkg.version}-android${signed ? '' : '-unsigned'}.apk`;
  copyFileSync(source, path.join(output, name));
  console.log(`Created ${name} (${signed ? 'signed' : 'UNSIGNED; not publishable'}).`);
  if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `signed=${signed}\n`, { flag: 'a' });
} else if (command === 'windows') {
  versionCode(pkg.version);
  if (process.platform !== 'win32') throw new Error('Build Windows installers on Windows.');
  const signed = checkSigning(process.env, ['CSC_LINK', 'CSC_KEY_PASSWORD']);
  if (!signed) process.env.CSC_IDENTITY_AUTO_DISCOVERY = 'false';
  // Separate runtime package avoids shipping web build tools or Node dependencies.
  writeFileSync(path.join(root, 'electron/package.json'), JSON.stringify({
    name: 'katta-native', version: pkg.version, description: 'Katta bundled desktop application',
    main: 'main.cjs', private: true
  }, null, 2) + '\n');
  run(process.execPath, ['node_modules/electron-builder/cli.js', '--config', 'electron/builder.config.cjs', '--win', '--x64', '--publish', 'never']);
  const output = process.env.KATTA_WINDOWS_OUTPUT || path.join(root, 'native-output/windows');
  const name = `Katta-${pkg.version}-windows${signed ? '' : '-unsigned'}.exe`;
  if (!existsSync(path.join(output, name))) throw new Error(`Missing expected output: ${name}`);
  if (signed) {
    process.env.KATTA_EXE = path.join(output, name);
    run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      '$s = Get-AuthenticodeSignature -LiteralPath $env:KATTA_EXE; if ($s.Status -ne "Valid") { throw "Installer signature is not valid" }']);
  }
  console.log(`Created ${name} (${signed ? 'signed' : 'UNSIGNED; Windows may show SmartScreen warnings'}).`);
  if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `signed=${signed}\n`, { flag: 'a' });
} else throw new Error(`Unknown native command: ${command}`);
