import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, Eye, Plus, Upload } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { Sheet } from '../components/Sheet'
import { EmptyState, Spinner } from '../components/EmptyState'
import { createNote, fetchNotes } from '../lib/firestore'
import { uploadNoteFile } from '../lib/storage'
import { NOTE_TYPES, yearById } from '../data/constants'
import type { Note, NoteType } from '../data/types'

export function Notes() {
  const { profile } = useAuth()
  const [semester, setSemester] = useState<number | 'all'>('all')
  const [notes, setNotes] = useState<Note[]>([])
  const [loading, setLoading] = useState(true)
  const [showUpload, setShowUpload] = useState(false)

  const year = yearById(profile?.year)
  const semesterOptions = year?.semesters ?? []

  const load = useCallback(async () => {
    if (!profile) return
    setLoading(true)
    try {
      setNotes(
        await fetchNotes({
          department: profile.department,
          year: profile.year,
          semester: semester === 'all' ? null : semester
        })
      )
    } finally {
      setLoading(false)
    }
  }, [profile?.department, profile?.year, semester])

  useEffect(() => {
    void load()
  }, [load])

  const grouped = useMemo(() => {
    const map = new Map<string, Note[]>()
    notes.forEach((n) => {
      const key = n.subject || 'General'
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(n)
    })
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [notes])

  return (
    <>
      <TopBar
        eyebrow={profile ? `${profile.department} · ${profile.year}` : undefined}
        title="Notes"
        actions={
          <button className="iconbtn" aria-label="Upload notes" onClick={() => setShowUpload(true)}>
            <Plus size={24} aria-hidden="true" />
          </button>
        }
      />

      <div className="screen" style={{ paddingTop: 0 }}>
        <div className="stack stack--3">
          <div className="chip-row" role="tablist" aria-label="Semester">
            <button
              className="chip"
              role="tab"
              aria-selected={semester === 'all'}
              aria-pressed={semester === 'all'}
              onClick={() => setSemester('all')}
            >
              All
            </button>
            {semesterOptions.map((s) => (
              <button
                key={s}
                className="chip"
                role="tab"
                aria-selected={semester === s}
                aria-pressed={semester === s}
                onClick={() => setSemester(s)}
              >
                Sem {s}
              </button>
            ))}
          </div>

          {loading ? (
            <Spinner label="Loading notes…" />
          ) : grouped.length === 0 ? (
            <EmptyState
              title="No notes yet. Upload the first one."
              action={
                <button className="btn" onClick={() => setShowUpload(true)}>
                  Upload notes
                </button>
              }
            />
          ) : (
            grouped.map(([subject, list]) => (
              <section key={subject}>
                <p className="week-label">{subject}</p>
                <div className="list-group">
                  {list.map((note) => (
                    <a
                      key={note.id}
                      className="list-row"
                      href={note.fileUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      <span className="grow">
                        <span className="body" style={{ display: 'block', fontWeight: 500 }}>
                          {note.title}
                        </span>
                        <span className="small">
                          {note.type === 'paper' ? 'Old paper' : 'Notes'} · Sem {note.semester} ·{' '}
                          {note.uploadedByName}
                        </span>
                      </span>
                      <span className="row" style={{ gap: '0.5rem', color: 'var(--accent)' }}>
                        <Eye size={18} aria-hidden="true" />
                        <Download size={18} aria-hidden="true" />
                      </span>
                    </a>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </div>

      <UploadNoteSheet
        open={showUpload}
        onClose={() => setShowUpload(false)}
        onDone={() => {
          setShowUpload(false)
          void load()
        }}
      />
    </>
  )
}

function UploadNoteSheet({
  open,
  onClose,
  onDone
}: {
  open: boolean
  onClose: () => void
  onDone: () => void
}) {
  const { profile } = useAuth()
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('')
  const [type, setType] = useState<NoteType>('notes')
  const [semester, setSemester] = useState<number>(yearById(profile?.year)?.semesters[0] ?? 1)
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const year = yearById(profile?.year)
  const semesterOptions = year?.semesters ?? [1]

  const submit = async () => {
    if (!profile) return
    setError(null)
    if (!title.trim()) return setError('Add a title.')
    if (!subject.trim()) return setError('Add the subject.')
    if (!file) return setError('Choose a file to upload.')
    setBusy(true)
    try {
      const { url, name } = await uploadNoteFile(profile.uid, file)
      await createNote(
        {
          title: title.trim(),
          department: profile.department,
          year: profile.year,
          semester,
          subject: subject.trim(),
          type,
          fileUrl: url,
          fileName: name
        },
        profile
      )
      setTitle('')
      setSubject('')
      setFile(null)
      onDone()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Upload notes">
      <div className="stack stack--3">
        <div className="chip-row" role="radiogroup" aria-label="Type">
          {NOTE_TYPES.map((t) => (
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

        <div className="stack">
          <label className="label" htmlFor="note-title">
            Title
          </label>
          <input
            id="note-title"
            className="field"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Unit 1 notes"
          />
        </div>

        <div className="stack">
          <label className="label" htmlFor="note-subject">
            Subject
          </label>
          <input
            id="note-subject"
            className="field"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Data Structures"
          />
        </div>

        <div className="stack">
          <label className="label" htmlFor="note-sem">
            Semester
          </label>
          <select
            id="note-sem"
            className="field"
            value={semester}
            onChange={(e) => setSemester(Number(e.target.value))}
          >
            {semesterOptions.map((s) => (
              <option key={s} value={s}>
                Semester {s}
              </option>
            ))}
          </select>
        </div>

        <label className="card center" style={{ border: '1px dashed var(--line)', cursor: 'pointer' }}>
          <span className="stack center" style={{ alignItems: 'center', padding: 'var(--sp-2) 0' }}>
            <Upload size={24} aria-hidden="true" />
            <span className="small">{file ? file.name : 'Choose a PDF or image'}</span>
          </span>
          <input
            type="file"
            className="visually-hidden"
            accept=".pdf,image/*,.doc,.docx,.ppt,.pptx"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>

        {error ? (
          <p className="error-text" role="alert">
            {error}
          </p>
        ) : null}

        <button className="btn" onClick={submit} disabled={busy}>
          {busy ? 'Uploading…' : 'Upload'}
        </button>
      </div>
    </Sheet>
  )
}
