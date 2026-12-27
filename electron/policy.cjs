const path = require('node:path');
const APP_ORIGIN = 'katta://app';
function isLocal(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'katta:' && parsed.hostname === 'app' &&
      !parsed.port && !parsed.username && !parsed.password;
  } catch { return false; }
}
function externalHttps(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    // Reject credentials, nonstandard ports, literal IPs and local hosts.
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password ||
        (parsed.port && parsed.port !== '443') || !host.includes('.') ||
        /^[\d.]+$/.test(host) || host.includes(':') ||
        /(^|\.)(localhost|local|internal|test|invalid)$/.test(host)) return null;
    return parsed.href;
  } catch { return null; }
}
function assetPath(root, url) {
  if (!isLocal(url)) return null;
  try {
    const pathname = decodeURIComponent(new URL(url).pathname);
    if (pathname.includes('\\') || pathname.includes('\0')) return null;
    const resolved = path.resolve(root, `.${pathname}`);
    const relative = path.relative(root, resolved);
    if (relative.startsWith('..') || path.isAbsolute(relative)) return null;
    return resolved;
  } catch { return null; }
}
module.exports = { APP_ORIGIN, isLocal, externalHttps, assetPath };
