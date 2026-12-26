import { useNavigate } from 'react-router-dom'
import { Calendar, MessageSquare, Users, UserPlus } from 'lucide-react'
import { COLLEGE_NAME, DEPARTMENTS, EMAIL_DOMAIN } from '../data/constants'
import { Button } from '../components/ui/button'
import { Badge } from '../components/ui/badge'
import { Card, CardContent, CardHeader } from '../components/ui/card'

export function Landing() {
  const navigate = useNavigate()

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
            <Button style={{ flex: 1 }} onClick={() => navigate('/signup')}>
              Join with @{EMAIL_DOMAIN}
            </Button>
            <Button variant="secondary" style={{ flex: 1 }} onClick={() => navigate('/login')}>
              Log in
            </Button>
          </div>
        </div>

        <section className="stack" style={{ gap: 10, padding: '0 14px 16px' }}>
          <Card>
            <CardHeader
              icon={<UserPlus size={16} strokeWidth={2} aria-hidden="true" />}
              title="Find teammates"
              titleAs="h2"
            />
            <CardContent>
              <p className="small">
                Post open seats for hackathons, mini projects, study groups, or sports. Accept
                requests and jump straight into team chat.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              icon={<Users size={16} strokeWidth={2} aria-hidden="true" />}
              title="Five department Kattas"
              titleAs="h2"
            />
            <CardContent>
              <div className="row wrap" style={{ gap: 8 }}>
                {DEPARTMENTS.map((d) => (
                  <Badge
                    key={d.id}
                    icon={
                      <span
                        className="dept-dot"
                        style={{ background: d.cssVar }}
                        aria-hidden="true"
                      />
                    }
                  >
                    {d.name}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              icon={<Calendar size={16} strokeWidth={2} aria-hidden="true" />}
              title="Deadlines & notes"
              titleAs="h2"
            />
            <CardContent>
              <p className="small">
                Keep track of this week&apos;s campus events, registration deadlines, and semester
                notes shared by seniors.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              icon={<MessageSquare size={16} strokeWidth={2} aria-hidden="true" />}
              title="College email only"
              titleAs="h2"
            />
            <CardContent>
              <p className="small">
                Only verified @{EMAIL_DOMAIN} students can read or post. Your email is kept private
                and never shown to other students.
              </p>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  )
}
