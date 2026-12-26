import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  MessageCircleQuestion,
  MessageSquare,
  UsersRound
} from 'lucide-react'
import { COLLEGE_NAME, DEPARTMENTS, EMAIL_DOMAIN } from '../data/constants'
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

export function Landing() {
  const [activeDept, setActiveDept] = useState(DEPARTMENTS[0].id)
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  const currentDept = DEPARTMENTS.find((d) => d.id === activeDept) ?? DEPARTMENTS[0]

  return (
    <div className="dl-page">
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
            <a href="#faq">FAQ</a>
          </nav>

          <div className="dl-nav__actions">
            <Link to="/login" className="dl-btn dl-btn--secondary" style={{ minHeight: 38 }}>
              Log in
            </Link>
            <Link to="/signup" className="dl-btn dl-btn--primary" style={{ minHeight: 38 }}>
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
                <Link to="/signup" className="dl-btn dl-btn--primary">
                  <span>Join with college email</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link to="/login" className="dl-btn dl-btn--secondary">
                  Log in
                </Link>
              </div>
            </div>

            {/* Dynamic Live Preview Cards */}
            <div className="dl-stage" aria-hidden="true">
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
                  <span className="dl-seat dl-seat--filled" style={{ background: 'var(--aiml)' }}>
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
        </section>

        {/* Features */}
        <section id="features" className="dl-section">
          <div className="dl-section__head">
            <h2 className="dl-section__title">Built for how college actually works</h2>
            <p className="small">Everything you need for teams, events, notes, and campus chat.</p>
          </div>
          <div className="dl-features">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <article className="dl-feature-card" key={title}>
                <div className="dl-feature-icon">
                  <Icon size={20} aria-hidden="true" />
                </div>
                <h3 style={{ fontSize: 17 }}>{title}</h3>
                <p className="small" style={{ lineHeight: 1.55 }}>
                  {text}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Interactive Departments */}
        <section id="departments" className="dl-section">
          <div className="dl-section__head">
            <h2 className="dl-section__title">Explore departments</h2>
            <p className="small">Switch departments to preview each branch on Katta.</p>
          </div>

          <div className="dl-dept-tabs" role="tablist" aria-label="Departments">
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
            <Link to="/signup" className="dl-btn dl-btn--primary">
              Join {currentDept.short}
            </Link>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="dl-section">
          <div className="dl-section__head">
            <h2 className="dl-section__title">Frequently asked questions</h2>
          </div>
          <div className="dl-faq-list">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx
              return (
                <div className="dl-faq-item" key={item.q}>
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

        {/* Bottom CTA Banner */}
        <section className="dl-section">
          <div className="dl-banner">
            <div className="stack--1">
              <h2 className="dl-section__title" style={{ fontSize: 24 }}>
                Ready to join your campus Katta?
              </h2>
              <p className="small">Sign up in under a minute with your @{EMAIL_DOMAIN} email.</p>
            </div>
            <div className="row wrap">
              <Link to="/signup" className="dl-btn dl-btn--primary">
                Create account
              </Link>
              <Link to="/login" className="dl-btn dl-btn--secondary">
                Log in
              </Link>
            </div>
          </div>
        </section>

        <footer className="dl-footer row between wrap">
          <span>Katta · Unofficial {COLLEGE_NAME} Student Community</span>
          <span>Built by Sahil Patil, Aditya Kute, Rutvij Divekar &amp; Yash Jadhav</span>
        </footer>
      </main>
    </div>
  )
}
