import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ImagePlus, Check } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Sheet } from '../components/Sheet'
import { AudiencePicker } from '../components/Pickers'
import { PostCard } from '../components/PostCard'
import { createPost } from '../lib/firestore'
import { uploadPoster } from '../lib/storage'
import { POST_TYPES } from '../data/constants'
import type { Audience, Post } from '../data/types'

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
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [preview, setPreview] = useState(false)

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

  const submit = async () => {
    if (!profile) return
    setError(null)
    if (!title.trim()) return setError('Add a title.')
    if (!audience.all && audience.departments.length === 0 && audience.years.length === 0) {
      return setError('Pick an audience: all college, or some departments and years.')
    }
    setBusy(true)
    try {
      await createPost(
        {
          title,
          body,
          type,
          posterUrl,
          eventDate: eventDate ? new Date(`${eventDate}T09:00:00`) : null,
          lastDate: lastDate ? new Date(`${lastDate}T23:59:00`) : null,
          link: link || null,
          audience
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
    organiserId: profile?.uid ?? '',
    organiserName: profile?.name ?? 'You',
    organiserVerified: true,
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
