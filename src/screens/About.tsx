import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { TopBar } from '../components/TopBar'
import { Card, CardContent, CardHeader } from '../components/ui/card'
import { IconButton } from '../components/ui/icon-button'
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
          <IconButton
            icon={<ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />}
            label="Back"
            onClick={() => navigate(-1)}
          />
        }
      />

      <Card className="feed-card">
        <CardHeader title="Katta" titleAs="h2" />
        <CardContent>
          <p>
            Katta is the unofficial campus app for {COLLEGE_NAME}, Mumbai. Only verified @
            {EMAIL_DOMAIN} accounts can read, post, or chat.
          </p>
        </CardContent>
      </Card>

      <Card className="feed-card">
        <CardHeader title="Team" titleAs="h2" />
        <CardContent>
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
        </CardContent>
      </Card>

      <Card className="feed-card">
        <CardHeader title="Privacy & Chat" titleAs="h2" />
        <CardContent>
          <div className="stack">
            <p>
              Your college email is stored in a private record visible only to you and is never shown
              to other students.
            </p>
            <p>
              In the app, only participants can read a direct or team chat. However, the project owner
              can still inspect the database, and chats are not end-to-end encrypted.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
