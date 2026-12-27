import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const root = fileURLToPath(new URL('../../', import.meta.url));
export const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
export function versionCode(version) {
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) throw new Error('Native version must be MAJOR.MINOR.PATCH.');
  const [major, minor, patch] = version.split('.').map(Number);
  if (major > 2100 || minor > 999 || patch > 999) throw new Error('Native version exceeds Android versionCode limits.');
  const code = major * 1000000 + minor * 1000 + patch;
  if (code < 1 || code > 2100000000) throw new Error('Android versionCode out of range.');
  return code;
}
export function checkTag(tag, version = pkg.version) {
  if (tag !== `v${version}`) throw new Error(`Tag ${tag} must exactly equal v${version}.`);
}
export function checkSigning(env, keys) {
  const count = keys.filter((key) => env[key]).length;
  if (count && count !== keys.length) throw new Error(`Signing requires all of: ${keys.join(', ')}`);
  return count === keys.length;
}
export function checkEnvironment(env = process.env) {
  for (const key of ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID',
    'VITE_FIREBASE_STORAGE_BUCKET', 'VITE_FIREBASE_MESSAGING_SENDER_ID', 'VITE_FIREBASE_APP_ID']) {
    if (!env[key]?.trim()) throw new Error(`Missing build configuration: ${key}`);
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  versionCode(pkg.version);
  const config = JSON.parse(readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
  if (config.appId !== 'dev.vppkatta.app' || config.appName !== 'Katta' || config.webDir !== 'dist' || config.server?.url) {
    throw new Error('Capacitor must bundle dist with the approved app identity, without a server URL.');
  }
  if (process.env.GITHUB_REF_TYPE === 'tag') checkTag(process.env.GITHUB_REF_NAME);
  if (process.argv.includes('--env')) checkEnvironment();
  console.log(`Native configuration valid: Katta ${pkg.version}, Android code ${versionCode(pkg.version)}`);
}
