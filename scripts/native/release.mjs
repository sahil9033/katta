import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { checkTag, pkg, root } from './check.mjs';

const env = process.env;
if (env.GITHUB_EVENT_NAME !== 'push' || env.GITHUB_REF_TYPE !== 'tag' ||
    env.GITHUB_REPOSITORY !== 'sahil9033/katta' || env.KATTA_ANDROID_SIGNED !== 'true' ||
    env.KATTA_NATIVE_RELEASE_READY !== 'true') {
  throw new Error('Publication requires a version-tag push in sahil9033/katta and verified production Android signing.');
}
checkTag(env.GITHUB_REF_NAME);
if (!env.RUNNER_TEMP) throw new Error('Release staging requires RUNNER_TEMP.');
const source = path.join(env.RUNNER_TEMP, 'native-artifacts');
const stage = path.join(env.RUNNER_TEMP, 'katta-release-assets');
mkdirSync(stage, { recursive: true });
const androidName = `Katta-${pkg.version}-android.apk`;
const android = path.join(source, 'android', androidName);
if (!existsSync(android)) throw new Error('Exact expected Android APK output is missing.');
copyFileSync(android, path.join(stage, androidName));
const notes = `Android APK: production-signed.\nDesktop & iOS: install the web app directly to Home Screen / desktop from https://www.vpp-katta.workers.dev.\nBuilt from ${env.GITHUB_SHA}.`;
const result = spawnSync('gh', ['release', 'create', env.GITHUB_REF_NAME,
  `${path.join(stage, androidName)}#${androidName} (production signed)`, '--repo', 'sahil9033/katta',
  '--draft', '--verify-tag', '--title', `Katta ${pkg.version}`, '--notes', notes], { cwd: root, stdio: 'inherit', env });
if (result.error) throw result.error;
if (result.status !== 0) throw new Error(`Release creation failed (${result.status}).`);
