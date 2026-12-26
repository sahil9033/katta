import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { TopBar } from '../components/TopBar'
import { COLLEGE_NAME, EMAIL_DOMAIN } from '../data/constants'

export function About() {
  const navigate = useNavigate()

  return (
    <div>
      <TopBar
        title="About & Privacy"
        left={
          <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
            <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        }
      />

      <div className="feed-row">
        <h2 className="heading" style={{ fontSize: 17 }}>
          About Katta
        </h2>
        <p>
          Katta is an unofficial student community app for {COLLEGE_NAME}, Mumbai. Only verified @
          {EMAIL_DOMAIN} accounts can read or post.
        </p>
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
