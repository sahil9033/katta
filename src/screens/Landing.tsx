import { Link } from 'react-router-dom'
import { CalendarDays, MessageCircleQuestion, UsersRound } from 'lucide-react'
import { COLLEGE_NAME, DEPARTMENTS } from '../data/constants'
import { Card, CardContent } from '../components/ui/card-clean'

const features = [
  { icon: UsersRound, title: 'Find your team', text: 'Meet classmates for projects, hackathons and study groups.' },
  { icon: MessageCircleQuestion, title: 'Ask the campus', text: 'Share questions, notes and ideas with students across departments.' },
  { icon: CalendarDays, title: 'Stay in the loop', text: 'Keep up with events and upcoming campus deadlines.' }
]

export function Landing() {
  return (
    <div className="welcome-page">
      <header className="welcome-nav">
        <Link to="/" className="app-wordmark"><span>K</span> Katta</Link>
        <Link to="/login" className="welcome-login">Log in</Link>
      </header>
      <main className="welcome-layout">
        <Card as="section" className="welcome-hero">
          <CardContent>
            <div className="welcome-kicker">{COLLEGE_NAME} · Student community</div>
            <h1 className="welcome-title">Your campus, connected.</h1>
            <p className="welcome-description">
              Find people, share knowledge and discover what’s happening across campus on Katta.
            </p>
            <div className="welcome-actions">
              <Link to="/signup" className="welcome-action welcome-action--primary">Join Katta</Link>
              <Link to="/login" className="welcome-action">Log in</Link>
            </div>
          </CardContent>
        </Card>
        <section className="welcome-features" aria-label="What you can do">
          {features.map(({ icon: Icon, title, text }) => (
            <Card as="article" className="welcome-feature" key={title}>
              <CardContent>
                <Icon size={20} aria-hidden="true" />
                <h2>{title}</h2>
                <p>{text}</p>
              </CardContent>
            </Card>
          ))}
        </section>
        <section className="welcome-departments">
          <h2>Explore departments</h2>
          <div>{DEPARTMENTS.map((d) => (
            <span key={d.id}>{d.name}</span>
          ))}</div>
        </section>
      </main>
    </div>
  )
}
