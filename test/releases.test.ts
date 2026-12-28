import { expect, test } from 'vitest'
import { isNewerVersion, parseRelease } from '../src/lib/releases'

function release() {
  return {
    draft: false, prerelease: false, tag_name: 'v1.2.0',
    html_url: 'https://github.com/sahil9033/katta/releases/tag/v1.2.0',
    assets: [{ name: 'Katta-1.2.0-android.apk', size: 1024, browser_download_url: 'https://github.com/sahil9033/katta/releases/download/v1.2.0/Katta-1.2.0-android.apk' }]
  }
}

test('compares numeric versions, not strings', () => {
  expect(isNewerVersion('1.10.0', '1.2.0')).toBe(true)
  expect(isNewerVersion('1.0.0', '1.0.0')).toBe(false)
  expect(isNewerVersion('1.0.0-beta', '1.0.0')).toBe(false)
})

test('only trusts assets on the exact repository release', () => {
  expect(parseRelease(release())?.androidUrl).toContain('/Katta-1.2.0-android.apk')
  const bad = release()
  bad.assets[0].browser_download_url = 'https://example.com/malware.apk'
  expect(parseRelease(bad)?.androidUrl).toBe(null)
})

test('rejects drafts, prereleases, incorrect notes and malformed metadata', () => {
  expect(parseRelease({ ...release(), draft: true })).toBe(null)
  expect(parseRelease({ ...release(), prerelease: true })).toBe(null)
  expect(parseRelease({ ...release(), html_url: 'https://github.com/other/repo' })).toBe(null)
  expect(parseRelease(null)).toBe(null)
})

test('never advertises missing or zero-byte installers', () => {
  const value = release()
  value.assets[0].size = 0
  expect(parseRelease(value)?.androidUrl).toBe(null)
  expect(parseRelease(release())?.windowsUrl).toBe(null)
})
