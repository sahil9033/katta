import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, Eye, MessageSquarePlus, Plus, Upload } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { Sheet } from '../components/Sheet'
import { DepartmentPicker, YearPicker } from '../components/Pickers'
import { EmptyState, Spinner } from '../components/EmptyState'
import {
  createNote,
  createNoteRequest,
  fetchNoteRequests,
  fetchNotes,
  fulfilNoteRequest
} from '../lib/db'
import { uploadNoteFile } from '../lib/storage'
import { NOTE_TYPES, yearById } from '../data/constants'
import type { Note, NoteRequest, NoteType } from '../data/types'

export function Notes() {
  const { profile } = useAuth()
  const [semester, setSemester] = useState<number | 'all'>('all')
  const [notes, setNotes] = useState<Note[]>([])
  const [requests, setRequests] = useState<NoteRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [showUpload, setShowUpload] = useState(false)
  const [showRequest, setShowRequest] = useState(false)
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null)

  // Browse mode — allows exploring other depts/years
  const [browseMode, setBrowseMode] = useState(false)
  const [browseDept, setBrowseDept] = useState(profile?.department ?? '')
  const [browseYear, setBrowseYear] = useState(profile?.year ?? '')

  // Reset browse picks when profile loads
  useEffect(() => {
    if (profile && !browseMode) {
      setBrowseDept(profile.department)
      setBrowseYear(profile.year)
    }
  }, [profile?.department, profile?.year])

  const activeDept = browseMode ? browseDept : (profile?.department ?? '')
  const activeYear = browseMode ? browseYear : (profile?.year ?? '')

  const year = yearById(activeYear)
  const semesterOptions = year?.semesters ?? []

  // Reset semester when year changes
  useEffect(() => {
    setSemester('all')
  }, [activeYear])

  const load = useCallback(async () => {
    if (!profile) return
    if (!activeDept || !activeYear) return
    setLoading(true)
    try {
      const [noteList, requestList] = await Promise.all([
        fetchNotes({
          department: activeDept,
          year: activeYear,
          semester: semester === 'all' ? null : semester
        }),
        fetchNoteRequests({ department: activeDept, year: activeYear, semester: null })
      ])
      setNotes(noteList)
      setRequests(requestList)
    } finally {
      setLoading(false)
    }
  }, [profile?.uid, activeDept, activeYear, semester])

  useEffect(() => {
    void load()
  }, [load])

  const markFilled = async (id: string) => {
    if (!profile) return
    setBusyRequestId(id)
    try {
      await fulfilNoteRequest(id, profile.uid)
      setRequests((list) =>
        list.map((r) => (r.id === id ? { ...r, filledBy: profile.uid } : r))
      )
    } finally {
      setBusyRequestId(null)
    }
  }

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
        eyebrow={`${activeDept} · ${activeYear}`}
        title="Notes"
        actions={
          <>
            <button
              className="iconbtn"
              aria-label="Ask for notes"
              onClick={() => setShowRequest(true)}
            >
              <MessageSquarePlus size={24} aria-hidden="true" />
            </button>
            <button className="iconbtn" aria-label="Upload notes" onClick={() => setShowUpload(true)}>
              <Plus size={24} aria-hidden="true" />
            </button>
          </>
        }
      />

      <div className="screen" style={{ paddingTop: 0 }}>
        <div className="stack stack--3">
          {/* Browse toggle chip */}
          <div className="stack" style={{ gap: 'var(--sp-1)' }}>
            <button
              className="chip"
              aria-pressed={browseMode}
              style={{ alignSelf: 'flex-start' }}
              onClick={() => {
                if (browseMode) {
                  setBrowseMode(false)
                  setBrowseDept(profile?.department ?? '')
                  setBrowseYear(profile?.year ?? '')
                } else {
                  setBrowseDept(profile?.department ?? '')
                  setBrowseYear(profile?.year ?? '')
                  setBrowseMode(true)
                }
              }}
            >
              {browseMode ? 'Browsing all departments' : `${profile?.department ?? ''} · ${profile?.year ?? ''}`}
            </button>

            {browseMode ? (
              <div className="card stack stack--3">
                <div className="stack">
                  <p className="label">Department</p>
                  <DepartmentPicker
                    value={browseDept}
                    onChange={(id) => setBrowseDept(id)}
                  />
                </div>
                <div className="stack">
                  <p className="label">Year</p>
                  <YearPicker
                    value={browseYear}
                    onChange={(id) => setBrowseYear(id)}
                  />
                </div>
                <button
                  className="btn btn--ghost"
                  style={{ alignSelf: 'flex-start' }}
                  onClick={() => {
                    setBrowseMode(false)
                    setBrowseDept(profile?.department ?? '')
                    setBrowseYear(profile?.year ?? '')
                  }}
                >
                  ← Back to my notes
                </button>
              </div>
            ) : null}
          </div>

          {/* Semester filter chips */}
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

          {!loading && requests.length > 0 ? (
            <section>
              <p className="week-label">Asked for</p>
              <div className="list-group">
                {requests.map((r) => (
                  <div key={r.id} className="list-row">
                    <span className="grow">
                      <span className="body" style={{ display: 'block', fontWeight: 500 }}>
                        {r.subject || 'Anything on this subject'}
                      </span>
                      <span className="small">
                        Sem {r.semester} · {r.requesterName}
                        {r.filledBy ? ' · Filled' : ''}
                      </span>
                      {r.note ? (
                        <span className="small" style={{ display: 'block' }}>
                          {r.note}
                        </span>
                      ) : null}
                    </span>
                    {r.filledBy ? (
                      <span className="small" style={{ flex: 'none' }}>
                        Thanks
                      </span>
                    ) : (
                      <button
                        className="btn btn--outline btn--sm"
                        style={{ flex: 'none' }}
                        disabled={busyRequestId === r.id}
                        onClick={() => void markFilled(r.id)}
                      >
                        {busyRequestId === r.id ? 'Saving…' : 'I have it'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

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

      <RequestNoteSheet
        open={showRequest}
        department={activeDept}
        year={activeYear}
        onClose={() => setShowRequest(false)}
        onDone={() => {
          setShowRequest(false)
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
          <label className="label" htmlFor="note-title">Title</label>
          <input
            id="note-title"
            className="field"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Unit 1 notes"
          />
        </div>

        <div className="stack">
          <label className="label" htmlFor="note-subject">Subject</label>
          <input
            id="note-subject"
            className="field"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Data Structures"
          />
        </div>

        <div className="stack">
          <label className="label" htmlFor="note-sem">Semester</label>
          <select
            id="note-sem"
            className="field"
            value={semester}
            onChange={(e) => setSemester(Number(e.target.value))}
          >
            {semesterOptions.map((s) => (
              <option key={s} value={s}>Semester {s}</option>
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
          <p className="error-text" role="alert">{error}</p>
        ) : null}

        <button className="btn" onClick={submit} disabled={busy}>
          {busy ? 'Uploading…' : 'Upload'}
        </button>
      </div>
    </Sheet>
  )
}

function RequestNoteSheet({
  open,
  department,
  year,
  onClose,
  onDone
}: {
  open: boolean
  department: string
  year: string
  onClose: () => void
  onDone: () => void
}) {
  const { profile } = useAuth()
  const [subject, setSubject] = useState('')
  const [note, setNote] = useState('')
  const [semester, setSemester] = useState<number>(yearById(year)?.semesters[0] ?? 1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const semesterOptions = yearById(year)?.semesters ?? [1]

  const submit = async () => {
    if (!profile) return
    setError(null)
    if (!subject.trim()) return setError('Add the subject you need.')
    if (!department || !year) return setError('Pick a department and year first.')
    setBusy(true)
    try {
      await createNoteRequest(
        {
          department,
          year,
          semester,
          subject: subject.trim(),
          note: note.trim()
        },
        profile
      )
      setSubject('')
      setNote('')
      onDone()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Ask for notes">
      <div className="stack stack--3">
        <p className="small">
          Tell your batch what you are looking for. Someone who has it can mark it filled.
        </p>

        <div className="stack">
          <label className="label" htmlFor="req-subject">Subject</label>
          <input
            id="req-subject"
            className="field"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Data Structures"
          />
        </div>

        <div className="stack">
          <label className="label" htmlFor="req-note">What exactly do you need?</label>
          <input
            id="req-note"
            className="field"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Unit 3 notes or last year's paper"
          />
        </div>

        <div className="stack">
          <label className="label" htmlFor="req-sem">Semester</label>
          <select
            id="req-sem"
            className="field"
            value={semester}
            onChange={(e) => setSemester(Number(e.target.value))}
          >
            {semesterOptions.map((s) => (
              <option key={s} value={s}>Semester {s}</option>
            ))}
          </select>
        </div>

        {error ? (
          <p className="error-text" role="alert">{error}</p>
        ) : null}

        <button className="btn" onClick={submit} disabled={busy}>
          {busy ? 'Sending…' : 'Post request'}
        </button>
      </div>
    </Sheet>
  )
}
