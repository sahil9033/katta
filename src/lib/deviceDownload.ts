import type { AppRelease } from './releases'

export type DeviceKind = 'windows' | 'android' | 'ios' | 'unsupported'

export interface DeviceDownloadView {
  kind: DeviceKind
  state: 'ready' | 'checking' | 'unavailable' | 'error' | 'ios' | 'unsupported'
  buttonLabel: string
  url: string | null
  note: string
}

export function detectDeviceKind(
  ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  maxTouchPoints: number = typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0,
  platform: string = typeof navigator !== 'undefined' ? navigator.platform ?? '' : ''
): DeviceKind {
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (platform === 'MacIntel' && maxTouchPoints > 1)
  if (isIOS) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  if (/Windows/i.test(ua)) return 'windows'
  return 'unsupported'
}

export function resolveDeviceDownload(
  kind: DeviceKind,
  release: AppRelease | null,
  opts: { checking: boolean; error: boolean }
): DeviceDownloadView {
  if (kind === 'ios') {
    return {
      kind,
      state: 'ios',
      buttonLabel: 'Add to Home Screen',
      url: null,
      note: 'iPhone & iPad: tap Share → Add to Home Screen in Safari.'
    }
  }

  if (kind === 'unsupported') {
    return {
      kind,
      state: 'unsupported',
      buttonLabel: 'Continue in browser',
      url: null,
      note: 'Native installers are available for Windows and Android. Use Katta in your browser.'
    }
  }

  const targetName = kind === 'android' ? 'Android APK' : 'Windows installer'

  if (opts.checking) {
    return {
      kind,
      state: 'checking',
      buttonLabel: `Checking ${targetName}…`,
      url: null,
      note: 'Checking published signed releases…'
    }
  }

  if (opts.error) {
    return {
      kind,
      state: 'error',
      buttonLabel: 'Retry download check',
      url: null,
      note: 'Could not reach GitHub releases. Retry or continue in browser.'
    }
  }

  const url = kind === 'android' ? release?.androidUrl ?? null : release?.windowsUrl ?? null
  if (url) {
    return {
      kind,
      state: 'ready',
      buttonLabel: `Download ${targetName}`,
      url,
      note:
        kind === 'android'
          ? 'Published APK. Android will ask you to confirm installation.'
          : 'Published EXE. Windows will ask you to confirm installation.'
    }
  }

  return {
    kind,
    state: 'unavailable',
    buttonLabel: 'Download not available yet',
    url: null,
    note: `Signed ${targetName} is not published yet. Continue in browser below.`
  }
}
