import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ImagePlus, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { POST_TYPES, TEAM_KINDS } from '../data/constants'
import { TopBar } from '../components/TopBar'
import { Bench } from '../components/Bench'
import { Button } from '../components/ui/button-clean'
import { IconButton } from '../components/ui/icon-button-clean'
import { TextField } from '../components/ui/text-field-clean'
import { TextArea } from '../components/ui/text-area-clean'
import { SegmentedControl } from '../components/ui/segmented-control-clean'
import { Select } from '../components/ui/select-clean'
import { DatePicker } from '../components/ui/date-picker-clean'
import { TagInput } from '../components/ui/tag-input-clean'
import { Card, CardContent, CardHeader } from '../components/ui/card-clean'
import { Badge } from '../components/ui/badge-clean'
import { Dialog } from '../components/ui/dialog-clean'
import { createPost, createTeam } from '../lib/firestore'
import { uploadPoster } from '../lib/storage'
import { toDateInputValue } from '../lib/date'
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
  const [teamSkills, setTeamSkills] = useState<string[]>([])

  const [uploading, setUploading] = useState(false)
  const [uploadPct, setUploadPct] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 1100px)').matches)

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1100px)')
    const update = (event: MediaQueryListEvent) => setDesktop(event.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  const pickImage = async (file?: File) => {
    if (!file || !profile) return
    setUploading(true)
    setUploadPct(0)
    setError(null)
    try {
      setImageUrl(await uploadPoster(profile.uid, file, setUploadPct))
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
    setTeamRule('At least one female member, everyone from our college (verify current SIH eligibility guidelines before launch)')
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
            skills: teamSkills,
            note: text || 'Open seats — tap a seat to request.',
            rule: teamRule || null,
            lastDate: new Date(`${lastDate}T23:59:00`).getTime()
          },
          profile,
          audience
        )
        navigate(`/teams/${teamId}`, { replace: true, state: { successToast: 'Team created' } })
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
      navigate(type === 'event' && !isModerator ? '/' : `/post/${id}`, { replace: true, state: { successToast: type === 'event' && !isModerator ? 'Event submitted for review' : 'Post created' } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish.')
    } finally {
      setBusy(false)
    }
  }

  const availableTypes = POST_TYPES.filter((t) => t.id !== 'notice' || isModerator)
  const typeLabel = availableTypes.find((item) => item.id === type)?.label ?? 'Post'
  const form = (
    <div className="create-dialog-content">
      {!desktop ? (
        <TopBar
          title="New post"
          left={
            <IconButton
              icon={<X size={20} aria-hidden="true" />}
              label="Close"
              onClick={() => navigate(-1)}
            />
          }
        />
      ) : null}

      <SegmentedControl
        variant="underline"
        kind="tabs"
        size="lg"
        aria-label="Post type"
        value={type}
        onChange={(v) => setType(v)}
        options={availableTypes.map((t) => ({ value: t.id, label: t.label }))}
      />

      <div className="compose-layout">
        <div className="pad stack compose-form">
          <div>
            <p className="label">Who sees it</p>
            <SegmentedControl
              variant="tray"
              size="lg"
              fullWidth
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

              <div className="row compose-team-settings">
                <TextField
                  id="seat-count"
                  type="number"
                  min={2}
                  max={8}
                  label="Seats (2–8)"
                  value={seats.length}
                  onChange={(e) => setSeatCount(Number(e.target.value))}
                />
                <Select
                  label="Team kind"
                  value={teamKind}
                  options={TEAM_KINDS.map((kind) => ({ value: kind.id, label: kind.label }))}
                  onChange={(value) => setTeamKind(value as TeamKind)}
                  size="lg"
                />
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

              <TagInput
                id="cp-skills"
                label="Skills needed"
                value={teamSkills}
                onChange={setTeamSkills}
                placeholder="Add a skill"
              />
            </>
          ) : null}

          {(type === 'doubt' || type === 'notes') ? (
            <div className="compose-team-settings">
              <TextField
                id="cp-subject"
                label="Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Data Structures"
              />
              {type === 'notes' ? (
                <Select
                  label="Semester"
                  value={String(semester)}
                  options={[1, 2, 3, 4, 5, 6, 7, 8].map((value) => ({
                    value: String(value),
                    label: `Semester ${value}`
                  }))}
                  onChange={(value) => setSemester(Number(value))}
                  size="lg"
                />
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
            <div className="compose-team-settings">
              {type === 'event' ? (
                <DatePicker
                  id="cp-ev-date"
                  label="Event date"
                  value={eventDate ? new Date(`${eventDate}T00:00:00`) : null}
                  onChange={(date) => setEventDate(toDateInputValue(date))}
                  size="lg"
                />
              ) : null}
              <DatePicker
                id="cp-last-date"
                label="Last date"
                value={lastDate ? new Date(`${lastDate}T00:00:00`) : null}
                onChange={(date) => setLastDate(toDateInputValue(date))}
                size="lg"
              />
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
                icon={<ImagePlus size={18} aria-hidden="true" />}
                onClick={() => fileRef.current?.click()}
              >
                {uploading ? `Uploading ${uploadPct}%…` : imageUrl ? 'Change image' : 'Add 1 image'}
              </Button>
            </>
          ) : null}

          {imageUrl ? <img className="post-image" src={imageUrl} alt="Preview" /> : null}

          {type === 'event' && !isModerator ? (
            <p className="small">Events go live after a moderator checks them.</p>
          ) : null}

          {error ? <p className="error-text" role="alert">{error}</p> : null}

          <Button onClick={() => void submit()} disabled={busy || uploading} loading={busy}>
            {busy ? 'Posting…' : type === 'team' ? 'Publish team' : 'Publish'}
          </Button>
        </div>

        <aside className="compose-preview" aria-label="Live preview">
          <p className="label">Preview</p>
          <Card as="article">
            <CardHeader
              title={title || `${typeLabel} title`}
              description={
                <span className="compose-preview__meta">
                  <Badge tone="neutral">{typeLabel}</Badge>
                  {profile?.name || 'You'}
                </span>
              }
            />
            <CardContent>
              {text ? <p className="feed-text">{text}</p> : <p className="compose-preview__placeholder">Your details will appear here.</p>}
              {type === 'team' ? <Bench seats={seats} /> : null}
              {imageUrl ? <img className="post-image" src={imageUrl} alt="Post preview" /> : null}
              {eventDate ? <p className="small">Event: {eventDate}</p> : null}
              {lastDate ? <p className="small">Last date: {lastDate}</p> : null}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  )

  if (!desktop) return <div className="create-page">{form}</div>

  return (
    <Dialog
      open
      title="Create post"
      description="Compose and preview your post before publishing."
      size="lg"
      onOpenChange={(open) => {
        if (!open) navigate(-1)
      }}
    >
      {form}
    </Dialog>
  )
}
