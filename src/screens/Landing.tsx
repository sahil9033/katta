import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Download,
  Globe,
  MessageCircleQuestion,
  MessageSquare,
  Monitor,
  Smartphone,
  UsersRound
} from 'lucide-react'
import {
  ALL_SEMESTERS,
  COLLEGE_NAME,
  DEPARTMENTS,
  EMAIL_DOMAIN,
  POST_TYPES,
  TEAM_KINDS,
  YEARS
} from '../data/constants'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { requestInstallPrompt } from '../lib/installPrompt'
import '../styles/landing.css'

const FEATURES = [
  {
    icon: UsersRound,
    title: 'Find your team',
    text: 'Post open seats for hackathons, mini projects, or sports. Tap a seat, send one line, and jump into team chat.'
  },
  {
    icon: MessageCircleQuestion,
    title: 'Ask the campus',
    text: 'Share doubts, Google Drive notes, and event updates across departments without spamming WhatsApp groups.'
  },
  {
    icon: CalendarDays,
    title: 'Stay in the loop',
    text: 'Track upcoming college events, registration deadlines, and live campus & department chat rooms in one place.'
  }
]

const FAQS = [
  {
    q: 'Who can join Katta?',
    a: `Only students with a verified @${EMAIL_DOMAIN} college email can sign up, read posts, form teams, or chat.`
  },
  {
    q: 'Is my college email visible to other students?',
    a: 'No. Your email is stored in a private record visible only to you and is never shown on your profile or posts.'
  },
  {
    q: 'How do teams and chats work?',
    a: 'When you create a team, Katta opens seats on a bench. Accepting a classmate fills their seat and automatically adds them to your team chat.'
  },
  {
    q: 'Can I install Katta on my phone?',
    a: 'Yes. Katta is a Progressive Web App (PWA) you can install directly from Chrome on Android or Safari on iPhone.'
  }
]

// Every number here is derived from the app's own data — nothing invented.
const STATS = [
  { value: DEPARTMENTS.length, label: 'Departments' },
  { value: YEARS.length, label: 'Years' },
  { value: ALL_SEMESTERS.length, label: 'Semesters' },
  { value: POST_TYPES.length, label: 'Ways to post' }
]

const MARQUEE = Array.from(
  new Set([
    ...DEPARTMENTS.map((d) => d.short),
    ...TEAM_KINDS.map((k) => k.label),
    'Notes',
    'Doubts',
    'Events',
    'Campus chat'
  ])
)

const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const canHover = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(hover: hover) and (pointer: fine)').matches

/** Counts up from 0 to `value` the first time it scrolls into view. */
function Counter({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [n, setN] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (prefersReduced()) {
      setN(value)
      return
    }
    let raf = 0
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return
        io.disconnect()
        const start = performance.now()
        const duration = 1100
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / duration)
          const eased = 1 - Math.pow(1 - p, 3)
          setN(Math.round(value * eased))
          if (p < 1) raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
      },
      { threshold: 0.4 }
    )
    io.observe(el)
    return () => {
      io.disconnect()
      if (raf) cancelAnimationFrame(raf)
    }
  }, [value])

  return (
    <span ref={ref} className={className}>
      {n}
    </span>
  )
}

export function Landing() {
  const [activeDept, setActiveDept] = useState(DEPARTMENTS[0].id)
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  const pageRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const magnetRef = useRef<HTMLAnchorElement>(null)

  // On mobile, tapping a link pops the install popup (see InstallSheet).
  const nudgeInstall = () => requestInstallPrompt()

  const currentDept = DEPARTMENTS.find((d) => d.id === activeDept) ?? DEPARTMENTS[0]

  // Scroll-reveal for every [data-reveal] element, plus the scroll value used
  // to drive the hero parallax and the nav's "scrolled" state.
  useEffect(() => {
    const root = pageRef.current
    if (!root) return

    const revealEls = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'))
    let io: IntersectionObserver | undefined
    if (prefersReduced()) {
      revealEls.forEach((el) => el.classList.add('is-in'))
    } else {
      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return
            entry.target.classList.add('is-in')
            io?.unobserve(entry.target)
          })
        },
        { threshold: 0.15, rootMargin: '0px 0px -60px 0px' }
      )
      revealEls.forEach((el) => io?.observe(el))
    }

    let raf = 0
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const y = window.scrollY
        root.style.setProperty('--sy', String(y))
        root.classList.toggle('is-scrolled', y > 8)
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      io?.disconnect()
      window.removeEventListener('scroll', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  // Pointer parallax on the hero preview cards.
  useEffect(() => {
    const el = stageRef.current
    if (!el || prefersReduced() || !canHover()) return
    let raf = 0
    const onMove = (event: PointerEvent) => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const r = el.getBoundingClientRect()
        const dx = (event.clientX - (r.left + r.width / 2)) / r.width
        const dy = (event.clientY - (r.top + r.height / 2)) / r.height
        el.style.setProperty('--ptx', `${(dx * 16).toFixed(2)}px`)
        el.style.setProperty('--pty', `${(dy * 16).toFixed(2)}px`)
      })
    }
    const reset = () => {
      el.style.setProperty('--ptx', '0px')
      el.style.setProperty('--pty', '0px')
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', reset)
    return () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', reset)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  // Magnetic pull on the hero's primary button.
  useEffect(() => {
    const el = magnetRef.current
    if (!el || prefersReduced() || !canHover()) return
    const onMove = (event: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const dx = (event.clientX - (r.left + r.width / 2)) / (r.width / 2)
      const dy = (event.clientY - (r.top + r.height / 2)) / (r.height / 2)
      el.style.setProperty('--mx', `${(dx * 6).toFixed(2)}px`)
      el.style.setProperty('--my', `${(dy * 6).toFixed(2)}px`)
    }
    const reset = () => {
      el.style.setProperty('--mx', '0px')
      el.style.setProperty('--my', '0px')
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', reset)
    return () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', reset)
    }
  }, [])

  // Cursor spotlight that follows the pointer across each feature card.
  useEffect(() => {
    const root = pageRef.current
    if (!root || prefersReduced() || !canHover()) return
    const cards = Array.from(root.querySelectorAll<HTMLElement>('.dl-feature-card'))
    const bound: Array<[HTMLElement, (e: PointerEvent) => void]> = []
    cards.forEach((card) => {
      const onMove = (event: PointerEvent) => {
        const r = card.getBoundingClientRect()
        card.style.setProperty('--mx', `${(((event.clientX - r.left) / r.width) * 100).toFixed(1)}%`)
        card.style.setProperty('--my', `${(((event.clientY - r.top) / r.height) * 100).toFixed(1)}%`)
      }
      card.addEventListener('pointermove', onMove)
      bound.push([card, onMove])
    })
    return () => bound.forEach(([card, fn]) => card.removeEventListener('pointermove', fn))
  }, [])

  const { canInstall, promptInstall } = useInstallPrompt()

  const handleInstall = (platform: 'android' | 'ios' | 'desktop') => {
    if ((platform === 'android' || platform === 'desktop') && canInstall) {
      void promptInstall()
      return
    }
    requestInstallPrompt(platform)
  }

  return (
    <div className="dl-page" ref={pageRef}>
      <div className="dl-aurora" aria-hidden="true">
        <span className="dl-aurora__blob dl-aurora__blob--1" />
        <span className="dl-aurora__blob dl-aurora__blob--2" />
        <span className="dl-aurora__blob dl-aurora__blob--3" />
      </div>

      <header className="dl-nav">
        <div className="dl-container dl-nav__inner">
          <Link to="/" className="dl-brand">
            <span className="dl-brand__mark" aria-hidden="true">
              K
            </span>
            <span>Katta</span>
          </Link>

          <nav className="dl-nav__links" aria-label="Landing sections">
            <a href="#features">Features</a>
            <a href="#departments">Departments</a>
            <a href="#download">Download</a>
            <a href="#faq">FAQ</a>
          </nav>

          <div className="dl-nav__actions">
            <Link
              to="/login"
              className="dl-btn dl-btn--secondary"
              style={{ minHeight: 38 }}
              onClick={nudgeInstall}
            >
              Log in
            </Link>
            <Link
              to="/signup"
              className="dl-btn dl-btn--primary"
              style={{ minHeight: 38 }}
              onClick={nudgeInstall}
            >
              Join Katta
            </Link>
          </div>
        </div>
      </header>

      <main className="dl-container">
        {/* Hero */}
        <section className="dl-hero">
          <div className="dl-hero__grid">
            <div>
              <div className="dl-kicker">
                <span className="dl-kicker__dot" aria-hidden="true" />
                <span>
                  {COLLEGE_NAME} · @{EMAIL_DOMAIN} only
                </span>
              </div>
              <h1 className="dl-hero__title">
                Your campus, <span className="dl-hero__highlight">connected.</span>
              </h1>
              <p className="dl-hero__sub">
                Meet classmates across every department, fill open seats for hackathons and
                projects, ask doubts, and never miss a college deadline.
              </p>
              <div className="dl-hero__cta">
                <Link
                  ref={magnetRef}
                  to="/signup"
                  className="dl-btn dl-btn--primary dl-btn--magnet"
                  onClick={nudgeInstall}
                >
                  <span>Join with college email</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link to="/login" className="dl-btn dl-btn--secondary" onClick={nudgeInstall}>
                  Log in
                </Link>
                <a
                  href="#download"
                  className="dl-btn dl-btn--secondary"
                  onClick={(e) => {
                    if (canInstall) {
                      e.preventDefault()
                      void promptInstall()
                    }
                  }}
                >
                  <Download size={16} aria-hidden="true" />
                  <span>Download App</span>
                </a>
              </div>

              <div className="dl-stats" data-reveal>
                {STATS.map((s, i) => (
                  <div className="dl-stat" key={s.label} style={{ transitionDelay: `${i * 90}ms` }}>
                    <Counter value={s.value} className="dl-stat__num" />
                    <span className="dl-stat__label">{s.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Dynamic Live Preview Cards */}
            <div className="dl-stage" aria-hidden="true">
              <div className="dl-stage__layer" ref={stageRef}>
                <div className="dl-float-card dl-float-card--1">
                  <div className="row between">
                    <span style={{ fontWeight: 700, fontSize: 15 }}>SIH Hackathon Team</span>
                    <span className="badge-pill">2 open seats</span>
                  </div>
                  <p className="small">Looking for Frontend &amp; ML/AI builders from SE/TE.</p>
                  <div className="dl-seats-preview">
                    <span className="dl-seat dl-seat--filled" style={{ background: 'var(--comp)' }}>
                      SP
                    </span>
                    <span className="dl-seat dl-seat--filled" style={{ background: 'var(--it)' }}>
                      AK
                    </span>
                    <span
                      className="dl-seat dl-seat--filled"
                      style={{ background: 'var(--aiml)' }}
                    >
                      RD
                    </span>
                    <span className="dl-seat dl-seat--open">Frontend</span>
                    <span className="dl-seat dl-seat--open">ML / AI</span>
                  </div>
                </div>

                <div className="dl-float-card dl-float-card--2">
                  <div className="row between">
                    <span className="row" style={{ fontWeight: 600, fontSize: 14 }}>
                      <MessageSquare size={16} />
                      <span>All Campus Chat</span>
                    </span>
                    <span className="small">Live</span>
                  </div>
                  <p className="small">
                    <strong>Yash (ECS):</strong> Anyone heading to the robotics lab workshop at 3 PM?
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Marquee band */}
        <div className="dl-marquee" data-reveal aria-hidden="true">
          <div className="dl-marquee__track">
            {[...MARQUEE, ...MARQUEE].map((item, i) => (
              <span className="dl-marquee__item" key={`${item}-${i}`}>
                {item}
              </span>
            ))}
          </div>
        </div>

        {/* Features */}
        <section id="features" className="dl-section">
          <div className="dl-section__head" data-reveal>
            <h2 className="dl-section__title">Built for how college actually works</h2>
            <p className="small">Everything you need for teams, events, notes, and campus chat.</p>
          </div>
          <div className="dl-features">
            {FEATURES.map(({ icon: Icon, title, text }, i) => (
              <div
                className="dl-reveal"
                data-reveal
                key={title}
                style={{ transitionDelay: `${i * 110}ms` }}
              >
                <article className="dl-feature-card">
                  <div className="dl-feature-icon">
                    <Icon size={20} aria-hidden="true" />
                  </div>
                  <h3 style={{ fontSize: 17 }}>{title}</h3>
                  <p className="small" style={{ lineHeight: 1.55 }}>
                    {text}
                  </p>
                </article>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive Departments */}
        <section id="departments" className="dl-section">
          <div className="dl-section__head" data-reveal>
            <h2 className="dl-section__title">Explore departments</h2>
            <p className="small">Switch departments to preview each branch on Katta.</p>
          </div>

          <div className="dl-dept-tabs" role="tablist" aria-label="Departments" data-reveal>
            {DEPARTMENTS.map((d) => (
              <button
                key={d.id}
                role="tab"
                type="button"
                className="dl-dept-tab"
                aria-selected={activeDept === d.id}
                onClick={() => setActiveDept(d.id)}
              >
                <span className="dept-dot" style={{ background: d.cssVar }} aria-hidden="true" />
                <span>{d.short}</span>
              </button>
            ))}
          </div>

          <div key={currentDept.id} className="dl-dept-panel">
            <div className="stack--1">
              <div className="row">
                <span
                  className="dept-dot"
                  style={{ background: currentDept.cssVar, width: 12, height: 12 }}
                  aria-hidden="true"
                />
                <h3 style={{ fontSize: 19 }}>{currentDept.name}</h3>
              </div>
              <p className="small">{currentDept.nameMr}</p>
              <p className="small">
                Connect with {currentDept.short} seniors &amp; classmates, share semester notes, and
                join {currentDept.short} department chat.
              </p>
            </div>
            <Link to="/signup" className="dl-btn dl-btn--primary" onClick={nudgeInstall}>
              Join {currentDept.short}
            </Link>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="dl-section">
          <div className="dl-section__head" data-reveal>
            <h2 className="dl-section__title">Frequently asked questions</h2>
          </div>
          <div className="dl-faq-list">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx
              return (
                <div
                  className="dl-faq-item"
                  key={item.q}
                  data-reveal
                  style={{ transitionDelay: `${idx * 70}ms` }}
                >
                  <button
                    type="button"
                    className="dl-faq-q"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={18}
                      style={{
                        transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 180ms ease',
                        flexShrink: 0
                      }}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen ? <p className="dl-faq-a">{item.a}</p> : null}
                </div>
              )
            })}
          </div>
        </section>

        {/* Get Katta: Android, iOS, Desktop or Continue in browser */}
        <section id="download" className="dl-section">
          <div className="dl-section__head" data-reveal>
            <h2 className="dl-section__title">Get Katta on your device</h2>
            <p className="small">
              Install Katta on Android, iPhone, or Desktop—or continue straight in your browser.
            </p>
          </div>
          <div className="dl-install-grid">
            <button
              type="button"
              className="dl-install-card"
              onClick={() => handleInstall('android')}
            >
              <div className="dl-feature-icon">
                <Smartphone size={20} aria-hidden="true" />
              </div>
              <div className="stack--1" style={{ textAlign: 'left' }}>
                <strong style={{ fontSize: 15 }}>Android</strong>
                <span className="small">Install web app to Home Screen</span>
              </div>
              <Download size={16} aria-hidden="true" style={{ marginLeft: 'auto' }} />
            </button>

            <button
              type="button"
              className="dl-install-card"
              onClick={() => handleInstall('ios')}
            >
              <div className="dl-feature-icon">
                <Smartphone size={20} aria-hidden="true" />
              </div>
              <div className="stack--1" style={{ textAlign: 'left' }}>
                <strong style={{ fontSize: 15 }}>iPhone (iOS)</strong>
                <span className="small">Add to Home Screen via Safari</span>
              </div>
              <Download size={16} aria-hidden="true" style={{ marginLeft: 'auto' }} />
            </button>

            <button
              type="button"
              className="dl-install-card"
              onClick={() => handleInstall('desktop')}
            >
              <div className="dl-feature-icon">
                <Monitor size={20} aria-hidden="true" />
              </div>
              <div className="stack--1" style={{ textAlign: 'left' }}>
                <strong style={{ fontSize: 15 }}>Desktop</strong>
                <span className="small">Install in Chrome or Edge</span>
              </div>
              <Download size={16} aria-hidden="true" style={{ marginLeft: 'auto' }} />
            </button>

            <Link to="/signup" className="dl-install-card">
              <div className="dl-feature-icon">
                <Globe size={20} aria-hidden="true" />
              </div>
              <div className="stack--1" style={{ textAlign: 'left' }}>
                <strong style={{ fontSize: 15 }}>Continue in browser</strong>
                <span className="small">Use Katta without installing</span>
              </div>
              <ArrowRight size={16} aria-hidden="true" style={{ marginLeft: 'auto' }} />
            </Link>
          </div>
        </section>

        {/* Bottom CTA Banner */}
        <section className="dl-section">
          <div className="dl-banner" data-reveal>
            <div className="stack--1">
              <h2 className="dl-section__title" style={{ fontSize: 24 }}>
                Ready to join your campus Katta?
              </h2>
              <p className="small">Sign up in under a minute with your @{EMAIL_DOMAIN} email.</p>
            </div>
            <div className="row wrap">
              <Link to="/signup" className="dl-btn dl-btn--primary" onClick={nudgeInstall}>
                Create account
              </Link>
              <Link to="/login" className="dl-btn dl-btn--secondary" onClick={nudgeInstall}>
                Log in
              </Link>
            </div>
          </div>
        </section>

        <footer className="dl-footer row between wrap" data-reveal>
          <span>Katta · Unofficial {COLLEGE_NAME} Student Community</span>
          <span>Built by Sahil Patil, Aditya Kute, Rutvij Divekar &amp; Yash Jadhav</span>
        </footer>
      </main>
    </div>
  )
}
