import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BellRing,
  CheckCircle2,
  Megaphone,
  MessageCircle,
  Users,
  type LucideIcon
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { EmptyState, Spinner } from '../components/EmptyState'
import {
  markAllNotificationsRead,
  markNotificationRead,
  subscribeNotifications
} from '../lib/db'
import { timeAgo } from '../lib/date'
import type { AppNotification, NotificationType } from '../data/types'

const ICONS: Record<NotificationType, LucideIcon> = {
  reply: MessageCircle,
  accepted: CheckCircle2,
  team: Users,
  notice: Megaphone,
  reminder: BellRing
}

/** Everything that needs the student's attention: replies, accepted answers, teams, notices. */
export function Alerts() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [alerts, setAlerts] = useState<AppNotification[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile) return
    setLoading(true)
    const unsub = subscribeNotifications(profile.uid, (list) => {
      setAlerts(list)
      setLoading(false)
    })
    return unsub
  }, [profile])

  const unread = alerts.filter((a) => !a.read)

  const open = async (alert: AppNotification) => {
    if (!profile) return
    if (!alert.read) {
      setAlerts((prev) => prev.map((a) => (a.id === alert.id ? { ...a, read: true } : a)))
      await markNotificationRead(profile.uid, alert.id)
    }
    if (alert.link) navigate(alert.link)
  }

  const markAll = async () => {
    if (!profile || unread.length === 0) return
    setAlerts((prev) => prev.map((a) => ({ ...a, read: true })))
    await markAllNotificationsRead(profile.uid, unread.map((a) => a.id))
  }

  return (
    <>
      <TopBar
        eyebrow="What you missed"
        title="Alerts"
        actions={
          unread.length > 0 ? (
            <button className="btn btn--ghost btn--sm" onClick={() => void markAll()}>
              Mark all read
            </button>
          ) : undefined
        }
      />

      <div className="screen" style={{ paddingTop: 0 }}>
        {loading ? (
          <Spinner label="Loading alerts…" />
        ) : alerts.length === 0 ? (
          <EmptyState title="No alerts yet.">
            <p className="small">Replies, accepted answers and event reminders show up here.</p>
          </EmptyState>
        ) : (
          <div className="list-group">
            {alerts.map((alert) => {
              const Icon = ICONS[alert.type] ?? Megaphone
              return (
                <button
                  key={alert.id}
                  className="list-row"
                  onClick={() => void open(alert)}
                  style={{ alignItems: 'flex-start' }}
                >
                  <span
                    className="iconbtn"
                    style={{ color: alert.read ? 'var(--muted)' : 'var(--primary)' }}
                    aria-hidden="true"
                  >
                    <Icon size={20} />
                  </span>
                  <span className="grow stack stack--1" style={{ textAlign: 'left' }}>
                    <span className="body" style={{ fontWeight: alert.read ? 500 : 600 }}>
                      {alert.text}
                    </span>
                    <span className="caption">{timeAgo(alert.createdAt)}</span>
                  </span>
                  {!alert.read ? (
                    <span
                      aria-label="Unread"
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 999,
                        background: 'var(--marigold)',
                        marginTop: '0.5rem',
                        flexShrink: 0
                      }}
                    />
                  ) : null}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}
