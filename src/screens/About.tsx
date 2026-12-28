import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { TopBar } from '../components/TopBar'
import { Card, CardContent, CardHeader } from '../components/ui/card-clean'
import { IconButton } from '../components/ui/icon-button-clean'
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
    <div className="about-page">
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

      <div className="card-stack">
        <Card>
          <CardHeader title="Katta" titleAs="h2" />
          <CardContent>
            <p>
              Katta is the unofficial campus app for {COLLEGE_NAME}, Mumbai. Only verified @
              {EMAIL_DOMAIN} accounts can read, post, or chat.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Team" titleAs="h2" />
          <CardContent>
            <div className="stack--1">
              {TEAM_MEMBERS.map((m) => (
                <div key={m.name} className="about-team-row">
                  <span style={{ fontWeight: 600 }}>{m.name}</span>
                  <span className="small">{m.role}</span>
                </div>
              ))}
              <p className="small about-founder-label">Contact the founder</p>
              <div className="row wrap" style={{ gap: 8 }}>
                <a
                  href="https://www.instagram.com/sahiil.env?jplx=cW5yYnd2ZjNlM2hs"
                  target="_blank"
                  rel="noreferrer"
                  className="feed-link"
                >
                  <ExternalLink size={14} aria-hidden="true" />
                  <span>Instagram (@sahiil.env)</span>
                </a>
                <a
                  href="https://github.com/sahil9033"
                  target="_blank"
                  rel="noreferrer"
                  className="feed-link"
                >
                  <ExternalLink size={14} aria-hidden="true" />
                  <span>GitHub (sahil9033)</span>
                </a>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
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
    </div>
  )
}
