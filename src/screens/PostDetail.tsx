import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Bookmark,
  Flag,
  Link as LinkIcon,
  Share2,
  Users,
  MapPin,
  BellRing
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Sheet } from '../components/Sheet'
import { Spinner } from '../components/EmptyState'
import { VerifiedTick } from '../components/PostCard'
import { DepartmentTag } from '../components/DepartmentTag'
import {
  getGoingCount,
  getPost,
  getSavedIds,
  isGoing,
  reportContent,
  setGoing,
  toggleSaved
} from '../lib/firestore'
import { daysLeftLabel, formatDate, formatShort, isUrgent } from '../lib/date'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import type { Post } from '../data/types'

const REPORT_REASONS = ['Spam', 'Not relevant', 'Offensive', 'Fake information', 'Other']

export function PostDetail() {
  const { id } = useParams<{ id: string }>()
  const { profile } = useAuth()
  const navigate = useNavigate()
  const { isIOS, installed } = useInstallPrompt()

  const [post, setPost] = useState<Post | null>(null)
  const [loading, setLoading] = useState(true)
  const [going, setGoingState] = useState(false)
  const [goingCount, setGoingCount] = useState(0)
  const [saved, setSaved] = useState(false)
  const [reminded, setReminded] = useState(false)
  const [sheet, setSheet] = useState<'report' | 'ios-notify' | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      if (!id) return
      setLoading(true)
      const found = await getPost(id)
      if (!active) return
      setPost(found)
      setLoading(false)
      if (found) {
        setGoingCount(await getGoingCount(id))
      }
      if (found && profile) {
        setGoingState(await isGoing(id, profile.uid))
        setSaved((await getSavedIds(profile.uid)).includes(id))
      }
    })()
    return () => {
      active = false
    }
  }, [id, profile])

  if (loading) return <Spinner label="Loading post…" />

  if (!post) {
    return (
      <div className="screen stack stack--3">
        <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <p className="body">This post was removed.</p>
      </div>
    )
  }

  if (post.status === 'removed' || post.status === 'rejected') {
    return (
      <div className="screen stack stack--3">
        <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <p className="body">This post was removed.</p>
      </div>
    )
  }

  const urgent = isUrgent(post.lastDate)

  const share = async () => {
    const url = window.location.href
    if (navigator.share) {
      try {
        await navigator.share({ title: post.title, url })
      } catch {
        /* user cancelled */
      }
    } else {
      await navigator.clipboard.writeText(url)
      setToast('Link copied')
    }
  }

  const toggleSave = async () => {
    if (!profile || !id) return
    await toggleSaved(profile.uid, id, !saved)
    setSaved((v) => !v)
  }

  const toggleGoing = async () => {
    if (!profile || !id) return
    await setGoing(id, profile.uid, !going)
    setGoingState((v) => !v)
    setGoingCount((c) => Math.max(0, c + (going ? -1 : 1)))
  }

  const remind = async () => {
    if (isIOS && !installed) {
      setSheet('ios-notify')
      return
    }
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission()
    }
    setReminded(true) // "Remind me" flips to "Reminder set" with a tick
  }

  const report = async (reason: string) => {
    if (!profile || !id) return
    await reportContent('post', id, reason, profile.uid)
    setSheet(null)
    setToast('Reported. A moderator will review it.')
  }

  return (
    <>
      <header className="topbar">
        <button className="iconbtn" onClick={() => navigate(-1)} aria-label="Back">
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <div className="row">
          <button className="iconbtn" onClick={toggleSave} aria-label={saved ? 'Remove from saved' : 'Save'}>
            <Bookmark size={22} fill={saved ? 'var(--accent)' : 'none'} aria-hidden="true" />
          </button>
          <button className="iconbtn" onClick={share} aria-label="Share">
            <Share2 size={22} aria-hidden="true" />
          </button>
          <button className="iconbtn" onClick={() => setSheet('report')} aria-label="Report">
            <Flag size={22} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="screen" style={{ paddingTop: 0, paddingBottom: '9rem' }}>
        <div className="stack stack--3">
          {post.posterUrl ? <img className="poster" src={post.posterUrl} alt="" /> : null}

          <div className="stack">
            <h1 className={post.posterUrl ? 'section-title' : 'large-title'}>{post.title}</h1>
            <VerifiedTick name={post.organiserName} />
            <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
              {post.audience.all ? (
                <span className="chip">All college</span>
              ) : (
                post.audience.departments.map((d) => <DepartmentTag key={d} id={d} />)
              )}
              {!post.audience.all &&
                post.audience.years.map((y) => (
                  <span className="chip" key={y}>
                    {y}
                  </span>
                ))}
            </div>
          </div>

          {post.body ? <p className="body" style={{ whiteSpace: 'pre-wrap' }}>{post.body}</p> : null}

          <div className="card stack" style={{ border: '1px solid var(--line)' }}>
            {post.eventDate ? (
              <div className="row between">
                <span className="small row" style={{ gap: '0.375rem' }}>
                  <MapPin size={15} aria-hidden="true" /> Event date
                </span>
                <span className="body">{formatDate(post.eventDate)}</span>
              </div>
            ) : null}
            {post.lastDate ? (
              <div className="row between">
                <span className="small">Last date</span>
                <span className="body" style={{ color: urgent ? 'var(--urgent)' : 'var(--text)', fontWeight: urgent ? 600 : 400 }}>
                  {formatShort(post.lastDate)} · {daysLeftLabel(post.lastDate)}
                </span>
              </div>
            ) : null}
            {goingCount > 0 ? (
              <div className="row between">
                <span className="small row" style={{ gap: '0.375rem' }}>
                  <Users size={15} aria-hidden="true" /> Going
                </span>
                <span className="body">{goingCount}</span>
              </div>
            ) : null}
          </div>

          {post.link ? (
            <a className="btn btn--outline" href={post.link} target="_blank" rel="noreferrer noopener">
              <LinkIcon size={18} aria-hidden="true" /> Register link
            </a>
          ) : null}
        </div>
      </div>

      {/* Main action stays at the bottom */}
      <div
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          maxWidth: 640,
          margin: '0 auto',
          padding: 'var(--sp-2) var(--margin) calc(env(safe-area-inset-bottom) + var(--sp-2))',
          background: 'color-mix(in srgb, var(--bg) 85%, transparent)',
          backdropFilter: 'var(--bar-blur)',
          WebkitBackdropFilter: 'var(--bar-blur)'
        }}
      >
        <div className="row" style={{ gap: 'var(--sp-1)' }}>
          <button className="btn" onClick={toggleGoing} style={{ flex: 2 }}>
            {going ? 'Going ✓' : 'I’m going'}
          </button>
          <button
            className="btn btn--outline"
            onClick={remind}
            style={{ flex: 2, color: reminded ? 'var(--accent)' : undefined }}
          >
            {reminded ? (
              <>
                <BellRing size={18} aria-hidden="true" /> Reminder set ✓
              </>
            ) : (
              'Remind me'
            )}
          </button>
        </div>
      </div>

      {toast ? (
        <div
          role="status"
          className="notice"
          style={{
            position: 'fixed',
            left: 'var(--margin)',
            right: 'var(--margin)',
            bottom: '5.5rem',
            maxWidth: 600,
            margin: '0 auto',
            zIndex: 60
          }}
        >
          {toast}
        </div>
      ) : null}

      <Sheet open={sheet === 'report'} onClose={() => setSheet(null)} title="Report this post">
        <div className="stack">
          {REPORT_REASONS.map((reason) => (
            <button key={reason} className="list-row" style={{ borderRadius: 'var(--radius-field)' }} onClick={() => report(reason)}>
              {reason}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === 'ios-notify'} onClose={() => setSheet(null)} title="Reminders on iPhone">
        <p className="body">
          iPhone sends web notifications only after you add Katta to the Home Screen (iOS 16.4 or
          later). Tap Share, then “Add to Home Screen”, then turn on reminders.
        </p>
        <button className="btn" style={{ marginTop: 'var(--sp-2)' }} onClick={() => setSheet(null)}>
          Got it
        </button>
      </Sheet>
    </>
  )
}
