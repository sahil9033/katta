export interface AppRelease {
  version: string
  notesUrl: string
  androidUrl: string | null
  windowsUrl: string | null
}

const REPOSITORY = 'sahil9033/katta'
export const RELEASES_URL = `https://github.com/${REPOSITORY}/releases`

function versionParts(value: string): number[] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(value)
  return match ? match.slice(1).map(Number) : null
}

export function isNewerVersion(candidate: string, current: string): boolean {
  const next = versionParts(candidate)
  const installed = versionParts(current)
  if (!next || !installed) return false
  for (let i = 0; i < 3; i++) {
    if (next[i] !== installed[i]) return next[i] > installed[i]
  }
  return false
}

export function parseRelease(value: unknown): AppRelease | null {
  if (!value || typeof value !== 'object') return null
  const release = value as Record<string, unknown>
  if (release.draft !== false || release.prerelease !== false || typeof release.tag_name !== 'string') return null
  if (!/^v\d+\.\d+\.\d+$/.test(release.tag_name)) return null
  const version = release.tag_name.slice(1)
  const notesUrl = `${RELEASES_URL}/tag/${release.tag_name}`
  if (release.html_url !== notesUrl || !Array.isArray(release.assets)) return null
  const assets: unknown[] = release.assets
  const assetUrl = (platform: 'android.apk' | 'windows.exe') => {
    const name = `Katta-${version}-${platform}`
    const expected = `https://github.com/${REPOSITORY}/releases/download/${release.tag_name}/${name}`
    const asset = assets.find((item: unknown) => {
      if (!item || typeof item !== 'object') return false
      const data = item as Record<string, unknown>
      return data.name === name && data.browser_download_url === expected && typeof data.size === 'number' && data.size > 0
    })
    return asset ? expected : null
  }
  return { version, notesUrl, androidUrl: assetUrl('android.apk'), windowsUrl: assetUrl('windows.exe') }
}

export async function fetchLatestRelease(signal?: AbortSignal): Promise<AppRelease | null> {
  const response = await fetch(`https://api.github.com/repos/${REPOSITORY}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json' }, signal
  })
  if (response.status === 404) return null
  if (!response.ok) throw new Error('Release information is unavailable. Try again later.')
  return parseRelease(await response.json())
}
