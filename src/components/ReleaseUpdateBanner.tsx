import { useEffect, useState } from 'react'
import { Download, RefreshCw, X } from 'lucide-react'
import { Card, CardContent } from './ui/card-clean'
import { Button } from './ui/button-clean'
import { fetchLatestRelease, isNewerVersion, RELEASES_URL, type AppRelease } from '../lib/releases'
import { version } from '../../package.json'

export function ReleaseUpdateBanner({ alwaysVisible = false }: { alwaysVisible?: boolean }) {
  const [release, setRelease] = useState<AppRelease | null>(null)
  const [dismissed, setDismissed] = useState(false)
  const [checking, setChecking] = useState(true)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [webUpdate, setWebUpdate] = useState(Boolean(window.kattaWebUpdateAvailable))

  useEffect(() => {
    const onUpdate = () => { setWebUpdate(true); setDismissed(false) }
    window.addEventListener('katta:web-update', onUpdate)
    return () => window.removeEventListener('katta:web-update', onUpdate)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 10000)
    setChecking(true)
    setError(false)
    void fetchLatestRelease(controller.signal).then((next) => {
      if (controller.signal.aborted) return
      setRelease(next)
      try {
        setDismissed(next ? localStorage.getItem('katta-dismissed-release') === next.version : false)
      } catch { setDismissed(false) }
    }).catch(() => {
      setError(true)
    }).finally(() => { window.clearTimeout(timeout); setChecking(false) })
    return () => { controller.abort(); window.clearTimeout(timeout) }
  }, [attempt])

  const newer = release ? isNewerVersion(release.version, version) : false
  if (!alwaysVisible && ((!newer && !webUpdate) || dismissed)) return null
  const android = /Android/i.test(navigator.userAgent)
  const windows = /Windows/i.test(navigator.userAgent)
  const downloadUrl = android ? release?.androidUrl : windows ? release?.windowsUrl : null
  const dismiss = () => {
    if (release) {
      try { localStorage.setItem('katta-dismissed-release', release.version) } catch { /* Session dismissal still works. */ }
    }
    setDismissed(true)
  }

  return (
    <section aria-label="App updates" style={alwaysVisible ? undefined : { margin: '12px 16px' }}>
      <Card><CardContent><div className="stack">
        <div className="row between" style={{ gap: 8 }}>
          <h2 className="heading" style={{ fontSize: 20 }}>{webUpdate ? 'A website update is ready' : newer ? `Katta ${release?.version} is available` : 'App updates & downloads'}</h2>
          {!alwaysVisible && <button type="button" className="notif-strip__close" onClick={dismiss} aria-label="Dismiss this update"><X size={18} /></button>}
        </div>
        <p className="small" role="status">{checking ? 'Checking GitHub releases…' : error ? 'Could not check releases. Use release notes or try again.' : release ? `This build: ${version}. Latest release: ${release.version}.` : `This build: ${version}. No published release is available yet.`}</p>
        {webUpdate && <p className="small">Save your work, then reload to use the updated website. Unsaved changes will be lost.</p>}
        {newer && <p className="small">Android and Windows downloads require installation confirmation. For the website or iPhone Home Screen app, reopen while online after the web update is deployed; a GitHub release alone does not update the website.</p>}
        <div className="row wrap" style={{ gap: 8 }}>
          {webUpdate && <Button onClick={() => window.location.reload()} icon={<RefreshCw size={16} />}>Reload updated website</Button>}
          {downloadUrl && <a className="feed-link" href={downloadUrl} target="_blank" rel="noopener noreferrer" style={{ minHeight: 44 }}><Download size={18} />Download {android ? 'Android APK' : 'Windows installer'}</a>}
          <a className="feed-link" href={release?.notesUrl ?? RELEASES_URL} target="_blank" rel="noopener noreferrer" style={{ minHeight: 44 }}>Release notes & downloads</a>
          {alwaysVisible && <Button variant="secondary" disabled={checking} icon={<RefreshCw size={16} />} onClick={() => setAttempt((value) => value + 1)}>Check for updates</Button>}
        </div>
      </div></CardContent></Card>
    </section>
  )
}
