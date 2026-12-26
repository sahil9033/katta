import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Download, HelpCircle, Search, Users } from 'lucide-react'
import { InstallSheet } from '../components/InstallSheet'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { fetchPublicEvents } from '../lib/db'
import { DEPARTMENTS } from '../data/constants'
import { formatShort } from '../lib/date'
import type { PublicEvent } from '../data/types'

const EXAMPLES = [
  {
    Icon: HelpCircle,
    title: 'Ask a doubt',
    body: 'Post a question in your department Katta and get an answer from a senior.'
  },
  {
    Icon: Users,
    title: 'Find a team',
    body: 'Share what you are good at and join a hackathon or a fest committee.'
  },
  {
    Icon: Search,
    title: 'Get old papers',
    body: 'Notes, past papers and lab manuals, sorted by department and semester.'
  }
]

/**
 * What a visitor sees before signing in. It shows something real (this week's
 * campus events) within the first screen, and never blocks with a fake download.
 */
export function Landing() {
  const navigate = useNavigate()
  const { installed, isIOS, isAndroid, isInApp, canInstall, promptInstall } = useInstallPrompt()
  const [events, setEvents] = useState<PublicEvent[] | null>(null)
  const [installOpen, setInstallOpen] = useState(false)

  useEffect(() => {
    let active = true
    fetchPublicEvents().then((list) => {
      if (active) setEvents(list.slice(0, 4))
    })
    return () => {
      active = false
    }
  }, [])

  const onPhone = isIOS || isAndroid
  const origin = typeof window !== 'undefined' ? window.location.origin : ''

  const install = async () => {
    if (isAndroid && canInstall) {
      await promptInstall()
      return
    }
    setInstallOpen(true)
  }

  return (
    <div className="landing">
      <header className="landing__hero">
        <div className="row" style={{ gap: '0.625rem', marginBottom: 'var(--sp-3)' }}>
          <span className="app-icon app-icon--sm" aria-hidden="true">K</span>
          <span className="sidebar__title">Katta</span>
        </div>

        <h1 className="landing__headline">Your college katta, online.</h1>
        <p className="landing__sub">
          Ask, share and find your people at PVPPCOE. Built by students, for students.
        </p>

        <div className="landing__cta">
          <button
            className="btn"
            onClick={() => navigate(onPhone ? '/signup' : '/signup')}
          >
            {onPhone ? 'Get started' : 'Continue on desktop'}
          </button>

          {!installed ? (
            <button className="btn btn--outline" onClick={install}>
              <Download size={18} aria-hidden="true" />
              {isIOS ? 'Add to Home Screen' : 'Get it on your phone'}
            </button>
          ) : null}

          {!onPhone ? (
            <div className="row" style={{ gap: 'var(--sp-2)', marginTop: 'var(--sp-2)' }}>
              <div className="qr">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=116x116&margin=0&data=${encodeURIComponent(origin)}`}
                  alt="QR code to open Katta on your phone"
                  width={116}
                  height={116}
                />
              </div>
              <p className="small">
                Scan to open Katta on your phone, then add it to your home screen.
              </p>
            </div>
          ) : null}

          <p className="small">
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </div>
      </header>

      <section className="landing__section">
        <h2 className="landing__section-title">This week on campus</h2>
        {events === null ? (
          <div className="spinner" />
        ) : events.length === 0 ? (
          <p className="small">
            No public events listed yet. Sign in to see everything happening in your department.
          </p>
        ) : (
          <div className="landing__grid">
            {events.map((event) => (
              <div className="landing__card" key={event.id}>
                <p className="body" style={{ fontWeight: 600 }}>{event.title}</p>
                <p className="small">
                  {formatShort(event.date)}
                  {event.venue ? ` · ${event.venue}` : ''}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="landing__section">
        <h2 className="landing__section-title">What you can do here</h2>
        <div className="landing__grid">
          {EXAMPLES.map(({ Icon, title, body }) => (
            <div className="landing__card" key={title}>
              <Icon size={22} aria-hidden="true" style={{ color: 'var(--accent)' }} />
              <p className="body" style={{ fontWeight: 600, marginTop: '0.5rem' }}>{title}</p>
              <p className="small">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="landing__section">
        <h2 className="landing__section-title">Department kattas</h2>
        <div className="row wrap" style={{ gap: '0.5rem' }}>
          {DEPARTMENTS.map((dept) => (
            <span className="landing__dept" key={dept.id}>
              <span
                style={{
                  width: '0.625rem',
                  height: '0.625rem',
                  borderRadius: 999,
                  background: dept.color
                }}
                aria-hidden="true"
              />
              {dept.name}
            </span>
          ))}
        </div>
      </section>

      <footer className="landing__footer">
        <p>Made by students. Not an official college app.</p>
        <div className="row wrap" style={{ gap: 'var(--sp-2)', marginTop: '0.5rem' }}>
          <Link to="/about">Community rules and privacy</Link>
          <a href="mailto:katta@example.com?subject=Katta">Contact</a>
        </div>
      </footer>

      <InstallSheet open={installOpen} onClose={() => setInstallOpen(false)} />
    </div>
  )
}
