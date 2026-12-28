import type { AppRelease } from './releases'

export type DeviceKind = 'windows' | 'android' | 'ios' | 'unsupported'

export interface DeviceDownloadView {
  kind: DeviceKind
  state: 'ready' | 'checking' | 'unavailable' | 'error' | 'ios' | 'pwa'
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

  if (kind !== 'android') {
    return {
      kind,
      state: 'pwa',
      buttonLabel: 'Install web app',
      url: null,
      note: 'Install Katta as a web app to your desktop or Home Screen.'
    }
  }

  const targetName = 'Android APK'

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

  const url = release?.androidUrl ?? null
  if (url) {
    return {
      kind,
      state: 'ready',
      buttonLabel: `Download ${targetName}`,
      url,
      note: 'Published APK. Android will ask you to confirm installation.'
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
