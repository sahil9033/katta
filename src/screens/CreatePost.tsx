import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ImagePlus, Check, EyeOff, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Sheet } from '../components/Sheet'
import { AudiencePicker } from '../components/Pickers'
import { PostCard } from '../components/PostCard'
import { createPost, getKattas } from '../lib/db'
import { uploadPoster } from '../lib/storage'
import { CAMPUS_KATTA_ID, POST_TYPES } from '../data/constants'
import type { Audience, Katta, Poll, Post, TeamInfo } from '../data/types'

/** Create post — a sheet that slides up from the bottom. */
export function CreatePost() {
  const { profile } = useAuth()
  const navigate = useNavigate()

  const [type, setType] = useState<Post['type']>('notice')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [lastDate, setLastDate] = useState('')
  const [link, setLink] = useState('')
  const [posterUrl, setPosterUrl] = useState<string | null>(null)
  const [audience, setAudience] = useState<Audience>({
    all: false,
    departments: profile?.department ? [profile.department] : [],
    years: []
  })
  const [kattas, setKattas] = useState<Katta[]>([])
  const [kattaId, setKattaId] = useState<string>(CAMPUS_KATTA_ID)
  const [masked, setMasked] = useState(false)
  const [skillsText, setSkillsText] = useState('')
  const [slots, setSlots] = useState('2')
  const [deadline, setDeadline] = useState('')
  const [pollOn, setPollOn] = useState(false)
  const [pollQuestion, setPollQuestion] = useState('')
  const [pollOptions, setPollOptions] = useState<string[]>(['', ''])
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [preview, setPreview] = useState(false)

  useEffect(() => {
    let active = true
    ;(async () => {
      const list = await getKattas()
      if (active) setKattas(list)
    })()
    return () => {
      active = false
    }
  }, [])

  const close = () => navigate('/today')

  const pickImage = async (file?: File) => {
    if (!file || !profile) return
    setError(null)
    setUploading(true)
    try {
      setPosterUrl(await uploadPoster(profile.uid, file))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setUploading(false)
    }
  }

  const buildPoll = (): Poll | null => {
    if (type !== 'post' || !pollOn) return null
    const options = pollOptions.map((t) => t.trim()).filter(Boolean)
    if (!pollQuestion.trim() || options.length < 2) return null
    return {
      question: pollQuestion.trim(),
      options: options.map((text, i) => ({ id: `o${i + 1}`, text, votes: 0 })),
      closesAt: null
    }
  }

  const submit = async () => {
    if (!profile) return
    setError(null)
    if (!title.trim()) return setError('Add a title.')
    if (!audience.all && audience.departments.length === 0 && audience.years.length === 0) {
      return setError('Pick an audience: all college, or some departments and years.')
    }
    setBusy(true)
    try {
      const team: TeamInfo | null =
        type === 'teamup'
          ? {
              skills: skillsText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              slots: Math.max(1, Number(slots) || 1),
              deadline: deadline ? new Date(`${deadline}T23:59:00`).getTime() : null
            }
          : null
      await createPost(
        {
          title,
          body,
          type,
          posterUrl,
          eventDate: eventDate ? new Date(`${eventDate}T09:00:00`) : null,
          lastDate: lastDate ? new Date(`${lastDate}T23:59:00`) : null,
          link: link || null,
          audience,
          kattaId,
          masked: type === 'ask' && masked,
          team,
          poll: buildPoll()
        },
        profile
      )
      setDone(true)
    } catch (err) {
      setError((err as Error).message || 'Could not submit. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const draft: Post = {
    id: 'preview',
    title: title || 'Untitled post',
    body,
    type,
    posterUrl,
    eventDate: eventDate ? new Date(`${eventDate}T09:00:00`).getTime() : null,
    lastDate: lastDate ? new Date(`${lastDate}T23:59:00`).getTime() : null,
    link: link || null,
    audience,
    kattaId,
    masked: type === 'ask' && masked,
    team:
      type === 'teamup'
        ? {
            skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
            slots: Math.max(1, Number(slots) || 1),
            deadline: deadline ? new Date(`${deadline}T23:59:00`).getTime() : null
          }
        : null,
    poll: buildPoll(),
    organiserId: type === 'ask' && masked ? '' : profile?.uid ?? '',
    organiserName: type === 'ask' && masked ? 'Student' : profile?.name ?? 'You',
    organiserVerified: !(type === 'ask' && masked),
    status: 'pending',
    createdAt: null
  }

  return (
    <Sheet open onClose={close} title={done ? undefined : 'Create post'}>
      {done ? (
        <div className="stack center" style={{ padding: 'var(--sp-4) 0' }}>
          <Check size={44} aria-hidden="true" style={{ color: 'var(--accent)', margin: '0 auto' }} />
          <h2 className="section-title">Sent for approval</h2>
          <p className="small">A moderator will review your post shortly.</p>
          <button className="btn" onClick={close}>
            Done
          </button>
        </div>
      ) : (
        <div className="stack stack--3">
          <div className="chip-row" role="radiogroup" aria-label="Post type">
            {POST_TYPES.map((t) => (
              <button
                key={t.id}
                className="chip"
                role="radio"
                aria-checked={type === t.id}
                aria-pressed={type === t.id}
                onClick={() => setType(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {type === 'ask' ? (
            <button
              className="chip"
              aria-pressed={masked}
              onClick={() => setMasked((v) => !v)}
              style={{ alignSelf: 'flex-start' }}
            >
              <EyeOff size={15} aria-hidden="true" /> {masked ? 'Posting as Student' : 'Hide my name'}
            </button>
          ) : null}

          {type === 'teamup' ? (
            <div className="stack">
              <div className="stack">
                <label className="label" htmlFor="cp-skills">
                  Skills you need (comma separated)
                </label>
                <input
                  id="cp-skills"
                  className="field"
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="Flutter, UI design"
                />
              </div>
              <div className="row" style={{ gap: 'var(--sp-2)' }}>
                <div className="stack grow">
                  <label className="label" htmlFor="cp-slots">
                    Teammates needed
                  </label>
                  <input
                    id="cp-slots"
                    className="field"
                    type="number"
                    min={1}
                    value={slots}
                    onChange={(e) => setSlots(e.target.value)}
                  />
                </div>
                <div className="stack grow">
                  <label className="label" htmlFor="cp-deadline">
                    Apply by
                  </label>
                  <input
                    id="cp-deadline"
                    className="field"
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                  />
                </div>
              </div>
            </div>
          ) : null}

          <div className="stack">
            <p className="label" style={{ marginBottom: 0 }}>
              Post to
            </p>
            <div className="chip-row" role="radiogroup" aria-label="Post to a Katta">
              {kattas.slice(0, 12).map((k) => (
                <button
                  key={k.id}
                  className="chip"
                  role="radio"
                  aria-checked={kattaId === k.id}
                  aria-pressed={kattaId === k.id}
                  onClick={() => setKattaId(k.id)}
                >
                  {k.name}
                </button>
              ))}
            </div>
          </div>

          <label
            className="card center"
            style={{ border: '1px dashed var(--line)', cursor: 'pointer' }}
          >
            {posterUrl ? (
              <img className="poster" src={posterUrl} alt="Selected poster" />
            ) : (
              <span className="stack center" style={{ alignItems: 'center', padding: 'var(--sp-3) 0' }}>
                <ImagePlus size={26} aria-hidden="true" />
                <span className="small">{uploading ? 'Compressing…' : 'Add a poster'}</span>
              </span>
            )}
            <input
              type="file"
              accept="image/*"
              className="visually-hidden"
              onChange={(e) => pickImage(e.target.files?.[0])}
            />
          </label>

          <div className="stack">
            <label className="label" htmlFor="cp-title">
              Title
            </label>
            <input
              id="cp-title"
              className="field"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What is it about?"
            />
          </div>

          <div className="stack">
            <label className="label" htmlFor="cp-body">
              Details
            </label>
            <textarea
              id="cp-body"
              className="field"
              style={{ paddingTop: 'var(--sp-1)', minHeight: '6rem', resize: 'vertical' }}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Add the important details"
            />
          </div>

          {type === 'post' ? (
            <div className="stack">
              <button
                className="chip"
                aria-pressed={pollOn}
                style={{ alignSelf: 'flex-start' }}
                onClick={() => setPollOn((v) => !v)}
              >
                {pollOn ? 'Remove poll' : 'Add a poll'}
              </button>

              {pollOn ? (
                <div className="card stack stack--2">
                  <div className="stack">
                    <label className="label" htmlFor="cp-poll-q">
                      Poll question
                    </label>
                    <input
                      id="cp-poll-q"
                      className="field"
                      value={pollQuestion}
                      onChange={(e) => setPollQuestion(e.target.value)}
                      placeholder="Which elective should we pick?"
                    />
                  </div>
                  {pollOptions.map((opt, i) => (
                    <div className="row" key={i} style={{ gap: 'var(--sp-1)' }}>
                      <input
                        className="field grow"
                        value={opt}
                        onChange={(e) =>
                          setPollOptions((list) =>
                            list.map((v, idx) => (idx === i ? e.target.value : v))
                          )
                        }
                        placeholder={`Option ${i + 1}`}
                        aria-label={`Option ${i + 1}`}
                      />
                      {pollOptions.length > 2 ? (
                        <button
                          className="iconbtn"
                          aria-label={`Remove option ${i + 1}`}
                          onClick={() =>
                            setPollOptions((list) => list.filter((_, idx) => idx !== i))
                          }
                        >
                          <X size={20} aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  ))}
                  {pollOptions.length < 4 ? (
                    <button
                      className="btn btn--ghost btn--sm"
                      style={{ alignSelf: 'flex-start' }}
                      onClick={() => setPollOptions((list) => [...list, ''])}
                    >
                      Add option
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="row" style={{ gap: 'var(--sp-2)' }}>
            <div className="stack grow">
              <label className="label" htmlFor="cp-event">
                Event date
              </label>
              <input
                id="cp-event"
                className="field"
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
              />
            </div>
            <div className="stack grow">
              <label className="label" htmlFor="cp-last">
                Last date
              </label>
              <input
                id="cp-last"
                className="field"
                type="date"
                value={lastDate}
                onChange={(e) => setLastDate(e.target.value)}
              />
            </div>
          </div>

          <div className="stack">
            <label className="label" htmlFor="cp-link">
              Link (optional)
            </label>
            <input
              id="cp-link"
              className="field"
              type="url"
              inputMode="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://"
            />
          </div>

          <div className="stack">
            <p className="label" style={{ marginBottom: 0 }}>
              Audience
            </p>
            <AudiencePicker value={audience} onChange={setAudience} />
          </div>

          {error ? (
            <p className="error-text" role="alert">
              {error}
            </p>
          ) : null}

          <div className="stack">
            <button className="btn" onClick={() => setPreview(true)}>
              Preview
            </button>
            <button className="btn btn--outline" onClick={submit} disabled={busy || uploading}>
              {busy ? 'Submitting…' : 'Submit'}
            </button>
          </div>
        </div>
      )}

      <Sheet open={preview} onClose={() => setPreview(false)} title="Preview">
        <PostCard post={draft} />
        <button className="btn" style={{ marginTop: 'var(--sp-2)' }} onClick={() => setPreview(false)}>
          Back to editing
        </button>
      </Sheet>
    </Sheet>
  )
}
