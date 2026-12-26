import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ImagePlus, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { POST_TYPES, TEAM_KINDS } from '../data/constants'
import { TopBar } from '../components/TopBar'
import { Bench } from '../components/Bench'
import { createPost, createTeam } from '../lib/firestore'
import { uploadPoster } from '../lib/storage'
import type { PostAudience, PostType, TeamKind, TeamSeat } from '../data/types'

export function CreatePost() {
  const { profile, isModerator } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const initialType = (params.get('type') as PostType) || 'post'
  const [type, setType] = useState<PostType>(initialType)
  const [audience, setAudience] = useState<PostAudience>('campus')
  const [title, setTitle] = useState(params.get('event') ? `Team for ${params.get('event')}` : '')
  const [text, setText] = useState('')
  const [subject, setSubject] = useState('')
  const [semester, setSemester] = useState<number>(3)
  const [link, setLink] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [lastDate, setLastDate] = useState('')
  const [imageUrl, setImageUrl] = useState<string | null>(null)

  // Team fields
  const [teamKind, setTeamKind] = useState<TeamKind>('event')
  const [seats, setSeats] = useState<TeamSeat[]>([
    { role: 'Lead', uid: profile?.uid ?? null, name: profile?.name ?? 'You', dept: profile?.dept ?? null },
    { role: 'Anyone', uid: null },
    { role: 'Anyone', uid: null },
    { role: 'Anyone', uid: null }
  ])
  const [teamRule, setTeamRule] = useState('')
  const [teamSkills, setTeamSkills] = useState('')

  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pickImage = async (file?: File) => {
    if (!file || !profile) return
    setUploading(true)
    setError(null)
    try {
      setImageUrl(await uploadPoster(profile.uid, file))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.')
    } finally {
      setUploading(false)
    }
  }

  const applySihPreset = () => {
    setTeamKind('event')
    setSeats([
      { role: 'Lead', uid: profile?.uid ?? null, name: profile?.name ?? 'You', dept: profile?.dept ?? null },
      { role: 'Frontend', uid: null },
      { role: 'Backend', uid: null },
      { role: 'ML / AI', uid: null },
      { role: 'Design', uid: null },
      { role: 'Female member', uid: null }
    ])
    setTeamRule('At least one female member, everyone from our college')
  }

  const setSeatCount = (count: number) => {
    const clamped = Math.max(2, Math.min(8, count))
    setSeats((prev) => {
      if (clamped <= prev.length) return prev.slice(0, clamped)
      return [
        ...prev,
        ...Array.from({ length: clamped - prev.length }, () => ({ role: 'Anyone', uid: null }))
      ]
    })
  }

  const submit = async () => {
    if (!profile) return
    setError(null)

    if (type === 'team') {
      if (!title.trim()) return setError('Add a team title.')
      if (!lastDate) return setError('Pick a last date for requests.')
      setBusy(true)
      try {
        const teamId = await createTeam(
          {
            title,
            kind: teamKind,
            eventName: params.get('event'),
            eventPostId: params.get('eventId'),
            seats,
            skills: teamSkills
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
            note: text || 'Open seats — tap a seat to request.',
            rule: teamRule || null,
            lastDate: new Date(`${lastDate}T23:59:00`).getTime()
          },
          profile,
          audience
        )
        navigate(`/teams/${teamId}`, { replace: true })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not create team.')
      } finally {
        setBusy(false)
      }
      return
    }

    if (!text.trim() && !title.trim()) return setError('Write something first.')
    if (type === 'notes' && !link.trim()) return setError('Paste the Google Drive link.')
    if (type === 'event' && !eventDate) return setError('Pick the event date.')

    setBusy(true)
    try {
      const id = await createPost(
        {
          type,
          audience,
          title: title || null,
          text,
          subject: subject || null,
          semester: type === 'notes' ? semester : null,
          imageUrl,
          link: link || null,
          eventDate: eventDate ? new Date(`${eventDate}T09:00:00`).getTime() : null,
          lastDate: lastDate ? new Date(`${lastDate}T23:59:00`).getTime() : null
        },
        profile,
        isModerator
      )
      navigate(type === 'event' && !isModerator ? '/' : `/post/${id}`, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish.')
    } finally {
      setBusy(false)
    }
  }

  const availableTypes = POST_TYPES.filter((t) => t.id !== 'notice' || isModerator)

  return (
    <div>
      <TopBar
        title="New post"
        left={
          <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Close">
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        }
      />

      <div className="tabs" role="tablist" aria-label="Post type">
        {availableTypes.map((t) => (
          <button
            key={t.id}
            role="tab"
            className="tab-btn"
            aria-selected={type === t.id}
            onClick={() => setType(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="pad stack">
        <div>
          <p className="label">Who sees it</p>
          <div className="row">
            <button
              type="button"
              className={audience === 'campus' ? 'btn btn--sm' : 'btn btn--secondary btn--sm'}
              onClick={() => setAudience('campus')}
            >
              All campus
            </button>
            <button
              type="button"
              className={audience === 'katta' ? 'btn btn--sm' : 'btn btn--secondary btn--sm'}
              onClick={() => setAudience('katta')}
            >
              Only {profile?.dept} Katta
            </button>
          </div>
        </div>

        {(type === 'event' || type === 'team' || type === 'notes' || type === 'notice' || type === 'doubt') ? (
          <div>
            <label className="label" htmlFor="cp-title">
              {type === 'doubt' ? 'Question' : 'Title'}
            </label>
            <input
              id="cp-title"
              className="field"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={type === 'doubt' ? 'What are you stuck on?' : 'Short, clear title'}
            />
          </div>
        ) : null}

        {type === 'team' ? (
          <>
            <div className="row between">
              <span className="label" style={{ margin: 0 }}>
                Team bench ({seats.length} seats)
              </span>
              <button type="button" className="btn btn--secondary btn--sm" onClick={applySihPreset}>
                SIH preset (6 seats)
              </button>
            </div>

            <Bench seats={seats} />

            <div className="row">
              <label className="label" htmlFor="seat-count" style={{ margin: 0 }}>
                Seats (2–8)
              </label>
              <input
                id="seat-count"
                type="number"
                min={2}
                max={8}
                className="field"
                style={{ width: 88 }}
                value={seats.length}
                onChange={(e) => setSeatCount(Number(e.target.value))}
              />
              <select
                className="field"
                value={teamKind}
                onChange={(e) => setTeamKind(e.target.value as TeamKind)}
              >
                {TEAM_KINDS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="stack--1">
              <p className="label">Seat roles</p>
              {seats.slice(1).map((s, idx) => (
                <input
                  key={idx + 1}
                  className="field"
                  placeholder={`Seat ${idx + 2} role (or Anyone)`}
                  value={s.role}
                  onChange={(e) =>
                    setSeats((prev) =>
                      prev.map((item, i) => (i === idx + 1 ? { ...item, role: e.target.value } : item))
                    )
                  }
                />
              ))}
            </div>

            <div>
              <label className="label" htmlFor="cp-rule">
                Optional rule
              </label>
              <input
                id="cp-rule"
                className="field"
                value={teamRule}
                onChange={(e) => setTeamRule(e.target.value)}
                placeholder="e.g. At least one female member"
              />
            </div>

            <div>
              <label className="label" htmlFor="cp-skills">
                Skills needed (comma-separated)
              </label>
              <input
                id="cp-skills"
                className="field"
                value={teamSkills}
                onChange={(e) => setTeamSkills(e.target.value)}
                placeholder="React, Figma, Python"
              />
            </div>
          </>
        ) : null}

        {(type === 'doubt' || type === 'notes') ? (
          <div className="row">
            <div className="grow">
              <label className="label" htmlFor="cp-subject">
                Subject
              </label>
              <input
                id="cp-subject"
                className="field"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Data Structures"
              />
            </div>
            {type === 'notes' ? (
              <div style={{ width: 110 }}>
                <label className="label" htmlFor="cp-sem">
                  Semester
                </label>
                <select
                  id="cp-sem"
                  className="field"
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>
                      Sem {s}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>
        ) : null}

        <div>
          <label className="label" htmlFor="cp-text">
            {type === 'team' ? 'Note' : 'Details'}
          </label>
          <textarea
            id="cp-text"
            className="field"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write clearly for your classmates"
          />
        </div>

        {(type === 'event' || type === 'team') ? (
          <div className="row">
            {type === 'event' ? (
              <div className="grow">
                <label className="label" htmlFor="cp-ev-date">
                  Event date
                </label>
                <input
                  id="cp-ev-date"
                  type="date"
                  className="field"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
              </div>
            ) : null}
            <div className="grow">
              <label className="label" htmlFor="cp-last-date">
                Last date
              </label>
              <input
                id="cp-last-date"
                type="date"
                className="field"
                value={lastDate}
                onChange={(e) => setLastDate(e.target.value)}
              />
            </div>
          </div>
        ) : null}

        {(type === 'event' || type === 'notes' || type === 'post') ? (
          <div>
            <label className="label" htmlFor="cp-link">
              {type === 'notes' ? 'Google Drive link' : 'Link (optional)'}
            </label>
            <input
              id="cp-link"
              className="field"
              type="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://drive.google.com/..."
            />
          </div>
        ) : null}

        {(type === 'post' || type === 'event') ? (
          <label className="btn btn--secondary" style={{ cursor: 'pointer' }}>
            <ImagePlus size={18} strokeWidth={2} aria-hidden="true" />
            <span>{uploading ? 'Uploading image…' : imageUrl ? 'Change image' : 'Add 1 image'}</span>
            <input
              type="file"
              accept="image/*"
              className="visually-hidden"
              onChange={(e) => void pickImage(e.target.files?.[0])}
            />
          </label>
        ) : null}

        {imageUrl ? <img className="post-image" src={imageUrl} alt="Preview" /> : null}

        {type === 'event' && !isModerator ? (
          <p className="small">Events go live after a moderator checks them.</p>
        ) : null}

        {error ? (
          <p className="error-text" role="alert">
            {error}
          </p>
        ) : null}

        <button className="btn" onClick={() => void submit()} disabled={busy || uploading}>
          {busy ? 'Posting…' : type === 'team' ? 'Publish team' : 'Publish'}
        </button>
      </div>
    </div>
  )
}
