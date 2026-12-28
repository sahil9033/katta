import { expect, test } from 'vitest'
import { detectDeviceKind, resolveDeviceDownload } from '../src/lib/deviceDownload'
import type { AppRelease } from '../src/lib/releases'

const fullRelease: AppRelease = {
  version: '1.0.0',
  notesUrl: 'https://github.com/sahil9033/katta/releases/tag/v1.0.0',
  androidUrl: 'https://github.com/sahil9033/katta/releases/download/v1.0.0/Katta-1.0.0-android.apk',
  windowsUrl: 'https://github.com/sahil9033/katta/releases/download/v1.0.0/Katta-1.0.0-windows.exe'
}

test('detects Windows, Android, iPhone/iPad, and unsupported devices', () => {
  expect(detectDeviceKind('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('windows')
  expect(detectDeviceKind('Mozilla/5.0 (Linux; Android 14; Pixel 8)')).toBe('android')
  expect(detectDeviceKind('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe('ios')
  expect(detectDeviceKind('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5, 'MacIntel')).toBe('ios')
  expect(detectDeviceKind('Mozilla/5.0 (X11; Linux x86_64)')).toBe('unsupported')
})

test('resolves verified signed EXE and APK URLs when published', () => {
  const win = resolveDeviceDownload('windows', fullRelease, { checking: false, error: false })
  expect(win.state).toBe('ready')
  expect(win.url).toBe(fullRelease.windowsUrl)

  const and = resolveDeviceDownload('android', fullRelease, { checking: false, error: false })
  expect(and.state).toBe('ready')
  expect(and.url).toBe(fullRelease.androidUrl)
})

test('shows Download not available yet and never invents URLs when release/asset is missing', () => {
  const winMissing = resolveDeviceDownload('windows', null, { checking: false, error: false })
  expect(winMissing.state).toBe('unavailable')
  expect(winMissing.buttonLabel).toBe('Download not available yet')
  expect(winMissing.url).toBe(null)

  const partial: AppRelease = { ...fullRelease, windowsUrl: null }
  const winPartial = resolveDeviceDownload('windows', partial, { checking: false, error: false })
  expect(winPartial.state).toBe('unavailable')
  expect(winPartial.url).toBe(null)
})

test('handles network error, iOS Home Screen, and unsupported devices cleanly', () => {
  const err = resolveDeviceDownload('android', null, { checking: false, error: true })
  expect(err.state).toBe('error')
  expect(err.url).toBe(null)

  const ios = resolveDeviceDownload('ios', null, { checking: false, error: false })
  expect(ios.state).toBe('ios')
  expect(ios.url).toBe(null)

  const linux = resolveDeviceDownload('unsupported', fullRelease, { checking: false, error: false })
  expect(linux.state).toBe('unsupported')
  expect(linux.url).toBe(null)
})
