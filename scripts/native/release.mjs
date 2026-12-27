import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { checkTag, pkg, root } from './check.mjs';

const env = process.env;
if (env.GITHUB_EVENT_NAME !== 'push' || env.GITHUB_REF_TYPE !== 'tag' ||
    env.GITHUB_REPOSITORY !== 'sahil9033/katta' || env.KATTA_ANDROID_SIGNED !== 'true' ||
    env.KATTA_WINDOWS_SIGNED !== 'true' || env.KATTA_NATIVE_RELEASE_READY !== 'true') {
  throw new Error('Publication requires a version-tag push in sahil9033/katta and verified production Android signing.');
}
checkTag(env.GITHUB_REF_NAME);
if (!env.RUNNER_TEMP) throw new Error('Release staging requires RUNNER_TEMP.');
const source = path.join(env.RUNNER_TEMP, 'native-artifacts');
const stage = path.join(env.RUNNER_TEMP, 'katta-release-assets');
mkdirSync(stage, { recursive: true });
const windowsSigned = env.KATTA_WINDOWS_SIGNED === 'true';
const androidName = `Katta-${pkg.version}-android.apk`;
const windowsName = `Katta-${pkg.version}-windows.exe`;
const android = path.join(source, 'android', androidName);
const windows = path.join(source, 'windows', `Katta-${pkg.version}-windows${windowsSigned ? '' : '-unsigned'}.exe`);
if (!existsSync(android) || !existsSync(windows)) throw new Error('Exact expected native build outputs are missing.');
copyFileSync(android, path.join(stage, androidName));
copyFileSync(windows, path.join(stage, windowsName));
const notes = `Android APK: production-signed.\nWindows installer: ${windowsSigned ? 'signed and Authenticode-verified' : 'UNSIGNED; Windows/SmartScreen may warn. The release filename is canonical, not a signing claim'}.\nGoogle popup OAuth is not supported by these wrappers; native/system-browser OAuth integration is not included.\nBuilt from ${env.GITHUB_SHA}.`;
const result = spawnSync('gh', ['release', 'create', env.GITHUB_REF_NAME,
  `${path.join(stage, androidName)}#${androidName} (production signed)`,
  `${path.join(stage, windowsName)}#${windowsName} (${windowsSigned ? 'signed' : 'UNSIGNED'})`, '--repo', 'sahil9033/katta',
  '--draft', '--verify-tag', '--title', `Katta ${pkg.version}`, '--notes', notes], { cwd: root, stdio: 'inherit', env });
if (result.error) throw result.error;
if (result.status !== 0) throw new Error(`Release creation failed (${result.status}).`);
