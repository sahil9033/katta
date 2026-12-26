import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { TopBar } from '../components/TopBar'
import { COLLEGE_NAME, EMAIL_DOMAIN } from '../data/constants'

const TEAM_MEMBERS = [
  { name: 'Sahil Patil', role: 'Founder & Developer' },
  { name: 'Aditya Kute', role: 'Resource Manager' },
  { name: 'Rutvij Divekar', role: 'Research' },
  { name: 'Yash Jadhav', role: 'Research' }
]

export function About() {
  const navigate = useNavigate()

  return (
    <div>
      <TopBar
        title="About"
        left={
          <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
            <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        }
      />

      <div className="feed-row">
        <h2 className="heading" style={{ fontSize: 17 }}>
          Katta
        </h2>
        <p>
          Katta is the unofficial campus app for {COLLEGE_NAME}, Mumbai. Only verified @
          {EMAIL_DOMAIN} accounts can read, post, or chat.
        </p>
      </div>

      <div className="feed-row">
        <h2 className="heading" style={{ fontSize: 17 }}>
          Team
        </h2>
        <div className="stack--1">
          {TEAM_MEMBERS.map((m) => (
            <div
              key={m.name}
              className="row between"
              style={{ padding: '8px 0', borderBottom: '0.5px solid var(--line)' }}
            >
              <span style={{ fontWeight: 600 }}>{m.name}</span>
              <span className="small">{m.role}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="feed-row">
        <h2 className="heading" style={{ fontSize: 17 }}>
          Privacy &amp; Chat
        </h2>
        <p>
          Your college email is stored in a private record visible only to you and is never shown to
          other students.
        </p>
        <p>
          In the app, only participants can read a direct or team chat. However, the project owner
          can still inspect the database, and chats are not end-to-end encrypted.
        </p>
      </div>
    </div>
  )
}
