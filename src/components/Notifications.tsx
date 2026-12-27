import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { AtSign, Bell, Heart, MessageSquareReply, UserPlus, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { fetchNotifications, markNotificationsRead } from '../lib/firestore'
import { formatShort } from '../lib/date'
import type { AppNotification, NotificationKind } from '../data/types'

const ICONS: Record<NotificationKind, ReactNode> = {
  mention: <AtSign size={15} aria-hidden="true" />,
  reply: <MessageSquareReply size={15} aria-hidden="true" />,
  join_request: <UserPlus size={15} aria-hidden="true" />,
  friend_request: <Heart size={15} aria-hidden="true" />
}

export function NotificationsStrip() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [items, setItems] = useState<AppNotification[]>([])
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    if (!profile) return
    let active = true
    void fetchNotifications(profile.uid)
      .then((list) => {
        if (active) setItems(list)
      })
      .catch(() => {
        /* notifications are best-effort; never block the feed */
      })
    return () => {
      active = false
    }
  }, [profile])

  const unread = items.filter((n) => !n.read)
  if (dismissed || unread.length === 0) return null

  const open = async (n: AppNotification) => {
    setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)))
    if (profile) await markNotificationsRead(profile.uid, [n.id]).catch(() => undefined)
    navigate(n.href)
  }

  return (
    <section className="notif-strip" aria-label="Notifications">
      <div className="row between" style={{ padding: '0 2px' }}>
        <span className="row" style={{ gap: 6, fontWeight: 600, color: 'var(--strong)' }}>
          <Bell size={15} aria-hidden="true" />
          {unread.length} new
        </span>
        <button
          type="button"
          className="notif-strip__close"
          aria-label="Hide notifications"
          onClick={() => setDismissed(true)}
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      {unread.slice(0, 3).map((n) => (
        <button key={n.id} type="button" className="notif-item" onClick={() => void open(n)}>
          {ICONS[n.kind]}
          <span className="grow" style={{ minWidth: 0 }}>
            <strong style={{ fontWeight: 600 }}>{n.title}</strong>
            {n.body ? <span className="small" style={{ display: 'block' }}>{n.body}</span> : null}
          </span>
          <span className="notif-item__time">{formatShort(n.createdAt)}</span>
        </button>
      ))}
    </section>
  )
}
