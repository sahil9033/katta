import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileText, Hash, Search as SearchIcon } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { EmptyState, Spinner } from '../components/EmptyState'
import { fetchAllNotes, fetchSearchPosts, getKattas } from '../lib/db'
import { departmentLabel } from '../data/constants'
import type { Katta, Note, Post } from '../data/types'

/**
 * Search over recent posts, questions and notes, plus Kattas by name.
 * Kept deliberately small and honest about what it looks at.
 */
export function Search() {
  const { profile } = useAuth()
  const [query, setQuery] = useState('')
  const [posts, setPosts] = useState<Post[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [kattas, setKattas] = useState<Katta[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoading(true)
      try {
        const [p, n, k] = await Promise.all([fetchSearchPosts(), fetchAllNotes(), getKattas()])
        if (!active) return
        setPosts(p)
        setNotes(n)
        setKattas(k)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const q = query.trim().toLowerCase()

  const results = useMemo(() => {
    if (!q) return { kattas: [], posts: [], notes: [] }
    return {
      kattas: kattas.filter((k) => k.name.toLowerCase().includes(q) || k.about.toLowerCase().includes(q)),
      posts: posts.filter(
        (p) => p.title.toLowerCase().includes(q) || (p.subject ?? '').toLowerCase().includes(q)
      ),
      notes: notes.filter(
        (n) => n.title.toLowerCase().includes(q) || n.subject.toLowerCase().includes(q)
      )
    }
  }, [q, kattas, posts, notes])

  const total = results.kattas.length + results.posts.length + results.notes.length

  return (
    <>
      <TopBar eyebrow="Find anything" title="Search" />

      <div className="screen" style={{ paddingTop: 0 }}>
        <div className="stack stack--3">
          <div className="row" style={{ position: 'relative' }}>
            <SearchIcon
              size={18}
              aria-hidden="true"
              style={{ position: 'absolute', left: '0.75rem', color: 'var(--muted)' }}
            />
            <input
              className="field"
              style={{ paddingLeft: '2.25rem' }}
              type="search"
              placeholder="Search posts, questions, notes and Kattas"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search"
              autoFocus
            />
          </div>

          <p className="small">Search looks at recent posts, questions, notes and Kattas.</p>

          {loading ? (
            <Spinner label="Loading…" />
          ) : !q ? (
            <EmptyState title="Start typing to search." />
          ) : total === 0 ? (
            <EmptyState title="Nothing matched that.">
              <p className="small">Try a shorter word or a subject name.</p>
            </EmptyState>
          ) : (
            <div className="stack stack--3">
              {results.kattas.length > 0 ? (
                <section className="stack stack--1">
                  <p className="section-header">Kattas</p>
                  <div className="list-group">
                    {results.kattas.map((k) => (
                      <Link key={k.id} to={`/katta/${k.id}`} className="list-row" style={{ color: 'inherit' }}>
                        <Hash size={18} aria-hidden="true" style={{ color: 'var(--muted)' }} />
                        <span className="grow">{k.name}</span>
                      </Link>
                    ))}
                  </div>
                </section>
              ) : null}

              {results.posts.length > 0 ? (
                <section className="stack stack--1">
                  <p className="section-header">Posts and questions</p>
                  <div className="list-group">
                    {results.posts.map((p) => (
                      <Link key={p.id} to={`/post/${p.id}`} className="list-row" style={{ color: 'inherit' }}>
                        <span className="grow stack stack--1">
                          <span className="body" style={{ fontWeight: 600 }}>{p.title}</span>
                          <span className="caption">
                            {p.type === 'ask' ? 'Question' : p.type}
                            {p.kattaId ? ` · ${departmentLabel(p.kattaId)}` : ''}
                          </span>
                        </span>
                      </Link>
                    ))}
                  </div>
                </section>
              ) : null}

              {results.notes.length > 0 ? (
                <section className="stack stack--1">
                  <p className="section-header">Notes</p>
                  <div className="list-group">
                    {results.notes.map((n) => (
                      <a
                        key={n.id}
                        className="list-row"
                        href={n.fileUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        <FileText size={18} aria-hidden="true" style={{ color: 'var(--muted)' }} />
                        <span className="grow stack stack--1">
                          <span className="body" style={{ fontWeight: 600 }}>{n.title}</span>
                          <span className="caption">
                            {departmentLabel(n.department)} · {n.subject || n.type}
                          </span>
                        </span>
                      </a>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          )}

          {!loading && !q && profile ? (
            <p className="caption center">
              Signed in as {profile.name}. Nothing is shared with other students beyond your posts.
            </p>
          ) : null}
        </div>
      </div>
    </>
  )
}
