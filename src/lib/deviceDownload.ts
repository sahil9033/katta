export type DeviceKind = 'windows' | 'android' | 'ios' | 'unsupported'

export interface DeviceDownloadView {
  kind: DeviceKind
  state: 'ios' | 'pwa'
  buttonLabel: string
  url: null
  note: string
}

export function detectDeviceKind(
  ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  maxTouchPoints: number = typeof navigator !== 'undefined' ? navigator.maxTouchPoints ?? 0 : 0,
  platform: string = typeof navigator !== 'undefined' ? navigator.platform ?? '' : ''
): DeviceKind {
  if (/iPad|iPhone|iPod/.test(ua) || (platform === 'MacIntel' && maxTouchPoints > 1)) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  if (/Windows/i.test(ua)) return 'windows'
  return 'unsupported'
}

export function resolveDeviceDownload(kind: DeviceKind): DeviceDownloadView {
  return {
    kind,
    state: kind === 'ios' ? 'ios' : 'pwa',
    buttonLabel: kind === 'ios' ? 'Add to Home Screen' : kind === 'android' ? 'Install to Home Screen' : 'Install web app',
    url: null,
    note: kind === 'ios'
      ? 'In Safari, tap Share → Add to Home Screen → Add.'
      : 'Install Katta from your browser. Confirm Install when prompted, or use its Install app / Add to Home Screen menu.'
  }
}
