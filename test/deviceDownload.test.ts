import { expect, test } from 'vitest'
import { detectDeviceKind, resolveDeviceDownload } from '../src/lib/deviceDownload'

test('detects Android, Windows and iPhone/iPad', () => {
  expect(detectDeviceKind('Windows NT 10.0')).toBe('windows')
  expect(detectDeviceKind('Linux; Android 14')).toBe('android')
  expect(detectDeviceKind('iPhone')).toBe('ios')
  expect(detectDeviceKind('Macintosh', 5, 'MacIntel')).toBe('ios')
})

test('Android installs the web app without an APK or GitHub release', () => {
  const view = resolveDeviceDownload('android')
  expect(view.state).toBe('pwa')
  expect(view.buttonLabel).toBe('Install to Home Screen')
  expect(view.url).toBeNull()
})

test('desktop platforms use browser web-app installation', () => {
  for (const kind of ['windows', 'unsupported'] as const) {
    expect(resolveDeviceDownload(kind).state).toBe('pwa')
    expect(resolveDeviceDownload(kind).url).toBeNull()
  }
})

test('iOS retains manual Home Screen confirmation instructions', () => {
  expect(resolveDeviceDownload('ios').state).toBe('ios')
  expect(resolveDeviceDownload('ios').note).toContain('Share → Add to Home Screen → Add')
})
