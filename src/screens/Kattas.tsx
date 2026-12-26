import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Hash, Users } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { EmptyState, Spinner } from '../components/EmptyState'
import {
  getKattas,
  getKattaMembers,
  getMemberships,
  joinKatta,
  leaveKatta
} from '../lib/db'
import type { Katta } from '../data/types'

/** Groups, joined first, then the rest. Each row opens the Katta. */
export function Kattas() {
  const { profile } = useAuth()
  const [kattas, setKattas] = useState<Katta[]>([])
  const [joined, setJoined] = useState<Set<string>>(new Set())
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!profile) return
    setLoading(true)
    setError(null)
    try {
      const [list, mine] = await Promise.all([getKattas(), getMemberships(profile.uid)])
      setKattas(list)
      setJoined(new Set(mine))
      const entries = await Promise.all(
        list.map(async (k) => [k.id, (await getKattaMembers(k.id)).length] as const)
      )
      setCounts(Object.fromEntries(entries))
    } catch {
      setError('Could not load Kattas. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }, [profile])

  useEffect(() => {
    void load()
  }, [load])

  const toggleJoin = async (katta: Katta) => {
    if (!profile) return
    const isJoined = joined.has(katta.id)
    setBusyId(katta.id)
    try {
      if (isJoined) await leaveKatta(profile.uid, katta.id)
      else await joinKatta(profile.uid, katta.id)
      setJoined((prev) => {
        const next = new Set(prev)
        if (isJoined) next.delete(katta.id)
        else next.add(katta.id)
        return next
      })
      setCounts((prev) => ({
        ...prev,
        [katta.id]: Math.max(0, (prev[katta.id] ?? 0) + (isJoined ? -1 : 1))
      }))
    } finally {
      setBusyId(null)
    }
  }

  const joinedList = kattas.filter((k) => joined.has(k.id))
  const discoverList = kattas.filter((k) => !joined.has(k.id))
  const noneYet = kattas.length === 0

  return (
    <>
      <TopBar eyebrow="Groups you can join" title="Kattas" />

      <div className="screen" style={{ paddingTop: 0 }}>
        {loading ? (
          <Spinner label="Loading Kattas…" />
        ) : error ? (
          <EmptyState title={error}>
            <button className="btn btn--outline" onClick={() => void load()}>
              Try again
            </button>
          </EmptyState>
        ) : noneYet ? (
          <EmptyState title="No Kattas yet." />
        ) : (
          <div className="stack stack--3">
            {joinedList.length > 0 ? (
              <section className="stack stack--1">
                <p className="section-header">Your Kattas</p>
                <div className="list-group">
                  {joinedList.map((k) => (
                    <KattaRow
                      key={k.id}
                      katta={k}
                      joined
                      count={counts[k.id] ?? 0}
                      busy={busyId === k.id}
                      onToggle={() => void toggleJoin(k)}
                    />
                  ))}
                </div>
              </section>
            ) : null}

            {discoverList.length > 0 ? (
              <section className="stack stack--1">
                <p className="section-header">Discover</p>
                <div className="list-group">
                  {discoverList.map((k) => (
                    <KattaRow
                      key={k.id}
                      katta={k}
                      joined={false}
                      count={counts[k.id] ?? 0}
                      busy={busyId === k.id}
                      onToggle={() => void toggleJoin(k)}
                    />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        )}
      </div>
    </>
  )
}

interface RowProps {
  katta: Katta
  joined: boolean
  count: number
  busy: boolean
  onToggle: () => void
}

function KattaRow({ katta, joined, count, busy, onToggle }: RowProps) {
  return (
    <div className="list-row">
      <Link to={`/katta/${katta.id}`} className="grow stack stack--1" style={{ color: 'inherit' }}>
        <span className="row" style={{ gap: '0.375rem' }}>
          <Hash size={16} aria-hidden="true" style={{ color: 'var(--muted)' }} />
          <span className="body" style={{ fontWeight: 600 }}>
            {katta.name}
          </span>
        </span>
        {katta.about ? <span className="small">{katta.about}</span> : null}
        <span className="caption row" style={{ gap: '0.25rem' }}>
          <Users size={13} aria-hidden="true" /> {count} {count === 1 ? 'member' : 'members'}
        </span>
      </Link>
      <button
        className={joined ? 'btn btn--outline btn--sm' : 'btn btn--sm'}
        onClick={onToggle}
        disabled={busy}
      >
        {busy ? '…' : joined ? 'Joined ✓' : 'Join'}
      </button>
    </div>
  )
}
