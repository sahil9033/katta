import { Link } from 'react-router-dom'
import { Calendar, MessageSquare, Users, UserPlus } from 'lucide-react'
import { COLLEGE_NAME, DEPARTMENTS, EMAIL_DOMAIN } from '../data/constants'

export function Landing() {
  return (
    <div className="shell">
      <div className="shell__center" style={{ margin: '0 auto', borderLeft: '1px solid var(--line)' }}>
        <div className="pad stack" style={{ paddingTop: 32, paddingBottom: 32 }}>
          <div className="row" style={{ gap: 12 }}>
            <span
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                background: 'var(--yellow)',
                color: 'var(--yellow-ink)',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 800,
                fontSize: 22
              }}
              aria-hidden="true"
            >
              K
            </span>
            <div>
              <h1 className="heading" style={{ fontSize: 28 }}>
                Katta
              </h1>
              <p className="small">Unofficial campus app for {COLLEGE_NAME}, Mumbai</p>
            </div>
          </div>

          <p style={{ fontSize: 16 }}>
            Meet people from every department, form event teams, ask doubts, and never miss a
            deadline.
          </p>

          <div className="row" style={{ gap: 10 }}>
            <Link to="/signup" className="btn" style={{ flex: 1 }}>
              Join with @{EMAIL_DOMAIN}
            </Link>
            <Link to="/login" className="btn btn--secondary" style={{ flex: 1 }}>
              Log in
            </Link>
          </div>
        </div>

        <div className="feed-row">
          <div className="row">
            <UserPlus size={20} strokeWidth={2} aria-hidden="true" />
            <h2 className="heading" style={{ fontSize: 16 }}>
              Find teammates
            </h2>
          </div>
          <p className="small">
            Post open seats for hackathons, mini projects, study groups, or sports. Accept requests
            and jump straight into team chat.
          </p>
        </div>

        <div className="feed-row">
          <div className="row">
            <Users size={20} strokeWidth={2} aria-hidden="true" />
            <h2 className="heading" style={{ fontSize: 16 }}>
              Five department Kattas
            </h2>
          </div>
          <div className="row wrap" style={{ gap: 12 }}>
            {DEPARTMENTS.map((d) => (
              <span key={d.id} className="dept-badge">
                <span className="dept-dot" style={{ background: d.cssVar }} aria-hidden="true" />
                <span>{d.name}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="feed-row">
          <div className="row">
            <Calendar size={20} strokeWidth={2} aria-hidden="true" />
            <h2 className="heading" style={{ fontSize: 16 }}>
              Deadlines &amp; notes
            </h2>
          </div>
          <p className="small">
            Keep track of this week&apos;s campus events, registration deadlines, and semester notes
            shared by seniors.
          </p>
        </div>

        <div className="feed-row">
          <div className="row">
            <MessageSquare size={20} strokeWidth={2} aria-hidden="true" />
            <h2 className="heading" style={{ fontSize: 16 }}>
              College email only
            </h2>
          </div>
          <p className="small">
            Only verified @{EMAIL_DOMAIN} students can read or post. Your email is kept private and
            never shown to other students.
          </p>
        </div>
      </div>
    </div>
  )
}
