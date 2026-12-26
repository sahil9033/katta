import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ImagePlus, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { POST_TYPES, TEAM_KINDS } from '../data/constants'
import { TopBar } from '../components/TopBar'
import { Bench } from '../components/Bench'
import { Button } from '../components/ui/button'
import { IconButton } from '../components/ui/icon-button'
import { TextField } from '../components/ui/text-field'
import { TextArea } from '../components/ui/text-area'
import { SegmentedControl } from '../components/ui/segmented-control'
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
  const fileRef = useRef<HTMLInputElement>(null)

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
          <IconButton
            icon={<X size={20} strokeWidth={2} aria-hidden="true" />}
            label="Close"
            onClick={() => navigate(-1)}
          />
        }
      />

      <SegmentedControl
        variant="underline"
        kind="tabs"
        aria-label="Post type"
        value={type}
        onChange={(v) => setType(v)}
        options={availableTypes.map((t) => ({ value: t.id, label: t.label }))}
      />

      <div className="pad stack">
        <div>
          <p className="label">Who sees it</p>
          <SegmentedControl
            variant="tray"
            size="sm"
            aria-label="Who sees it"
            value={audience}
            onChange={(v) => setAudience(v as PostAudience)}
            options={[
              { value: 'campus', label: 'All campus' },
              { value: 'katta', label: `Only ${profile?.dept} Katta` }
            ]}
          />
        </div>

        {(type === 'event' || type === 'team' || type === 'notes' || type === 'notice' || type === 'doubt') ? (
          <TextField
            id="cp-title"
            label={type === 'doubt' ? 'Question' : 'Title'}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={type === 'doubt' ? 'What are you stuck on?' : 'Short, clear title'}
          />
        ) : null}

        {type === 'team' ? (
          <>
            <div className="row between">
              <span className="label" style={{ margin: 0 }}>
                Team bench ({seats.length} seats)
              </span>
              <Button variant="secondary" size="sm" onClick={applySihPreset}>
                SIH preset (6 seats)
              </Button>
            </div>

            <Bench seats={seats} />

            <div className="row">
              <div style={{ width: 120 }}>
                <TextField
                  id="seat-count"
                  type="number"
                  min={2}
                  max={8}
                  label="Seats (2–8)"
                  value={seats.length}
                  onChange={(e) => setSeatCount(Number(e.target.value))}
                />
              </div>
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
                <TextField
                  key={idx + 1}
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

            <TextField
              id="cp-rule"
              label="Optional rule"
              value={teamRule}
              onChange={(e) => setTeamRule(e.target.value)}
              placeholder="e.g. At least one female member"
            />

            <TextField
              id="cp-skills"
              label="Skills needed (comma-separated)"
              value={teamSkills}
              onChange={(e) => setTeamSkills(e.target.value)}
              placeholder="React, Figma, Python"
            />
          </>
        ) : null}

        {(type === 'doubt' || type === 'notes') ? (
          <div className="row">
            <div className="grow">
              <TextField
                id="cp-subject"
                label="Subject"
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

        <TextArea
          id="cp-text"
          label={type === 'team' ? 'Note' : 'Details'}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write clearly for your classmates"
        />

        {(type === 'event' || type === 'team') ? (
          <div className="row">
            {type === 'event' ? (
              <div className="grow">
                <TextField
                  id="cp-ev-date"
                  type="date"
                  label="Event date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                />
              </div>
            ) : null}
            <div className="grow">
              <TextField
                id="cp-last-date"
                type="date"
                label="Last date"
                value={lastDate}
                onChange={(e) => setLastDate(e.target.value)}
              />
            </div>
          </div>
        ) : null}

        {(type === 'event' || type === 'notes' || type === 'post') ? (
          <TextField
            id="cp-link"
            type="url"
            label={type === 'notes' ? 'Google Drive link' : 'Link (optional)'}
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://drive.google.com/..."
          />
        ) : null}

        {(type === 'post' || type === 'event') ? (
          <>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="visually-hidden"
              onChange={(e) => void pickImage(e.target.files?.[0])}
            />
            <Button
              variant="secondary"
              icon={<ImagePlus size={18} strokeWidth={2} aria-hidden="true" />}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? 'Uploading image…' : imageUrl ? 'Change image' : 'Add 1 image'}
            </Button>
          </>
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

        <Button onClick={() => void submit()} disabled={busy || uploading} loading={busy}>
          {busy ? 'Posting…' : type === 'team' ? 'Publish team' : 'Publish'}
        </Button>
      </div>
    </div>
  )
}
