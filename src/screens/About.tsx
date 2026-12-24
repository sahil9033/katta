import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

export function About() {
  const navigate = useNavigate()
  return (
    <>
      <header className="topbar">
        <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <h1 className="section-title">About</h1>
        <span style={{ width: '2.75rem' }} />
      </header>

      <div className="screen" style={{ paddingTop: 0 }}>
        <div className="stack stack--3">
          <div className="stack">
            <h2 className="large-title">Katta</h2>
            <p className="small">Version 1.0</p>
          </div>

          <p className="body">
            Built by Sahil Patil and Aditya Kute.
          </p>

          <div className="notice">
            <strong>Unofficial.</strong> Katta is not run by PVPPCOE. It does not use the college
            logo. Every screen about identity says it is unofficial.
          </div>

          <section className="stack">
            <h3 className="section-title" style={{ fontSize: '1.125rem' }}>
              Rules
            </h3>
            <ul className="stack" style={{ paddingLeft: '1.25rem' }}>
              <li>Be respectful. No anonymous posts.</li>
              <li>No public teacher ratings and no leaked papers.</li>
              <li>Post only what you can stand behind. Every post has Report.</li>
              <li>Moderators can hide a post at once.</li>
            </ul>
          </section>

          <section className="stack">
            <h3 className="section-title" style={{ fontSize: '1.125rem' }}>
              Privacy
            </h3>
            <ul className="stack" style={{ paddingLeft: '1.25rem' }}>
              <li>We collect only your name, college email, department, year, and optional photo and skills.</li>
              <li>Your email is hidden from other students.</li>
              <li>No ads, no tracking, no phone numbers.</li>
              <li>Deleting your account removes your personal data.</li>
            </ul>
          </section>

          <p className="small">
            Only verified @pvppcoe.ac.in emails can create an account. Students under 18 should have a
            parent or guardian read these rules first.
          </p>
        </div>
      </div>
    </>
  )
}
