import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Plus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { departmentById } from '../data/constants'
import { TopBar } from '../components/TopBar'
import { Avatar } from '../components/Avatar'
import { ChatThread } from '../components/ChatThread'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Button } from '../components/ui/button-clean'
import { IconButton } from '../components/ui/icon-button-clean'
import { Card, CardHeader } from '../components/ui/card-clean'
import { Badge } from '../components/ui/badge-clean'
import { SegmentedControl } from '../components/ui/segmented-control-clean'
import { ensurePublicRoom, subscribeChats } from '../lib/firestore'
import { formatShort } from '../lib/date'
import type { Chat } from '../data/types'

type ChatTab = 'campus' | 'dept' | 'friends'

export function Chats() {
  const { chatId } = useParams<{ chatId: string }>()
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<ChatTab>('campus')
  const [chats, setChats] = useState<Chat[]>([])
  const [campusRoom, setCampusRoom] = useState<Chat | null>(null)
  const [deptRoom, setDeptRoom] = useState<Chat | null>(null)
  const [loading, setLoading] = useState(true)
  const [roomError, setRoomError] = useState<string | null>(null)
  const [roomRetry, setRoomRetry] = useState(0)

  useEffect(() => {
    if (!profile) return
    let active = true
    setLoading(true)
    setRoomError(null)

    const dept = departmentById(profile.dept)
    const deptRoomId = `dept_${profile.dept || 'COMP'}`
    const deptTitle = `${dept?.short ?? profile.dept ?? 'Department'} Chat`

    void Promise.all([
      ensurePublicRoom('campus_all', 'campus', 'All Campus Chat'),
      ensurePublicRoom(deptRoomId, 'dept', deptTitle)
    ]).then(([cRoom, dRoom]) => {
      if (!active) return
      setCampusRoom(cRoom)
      setDeptRoom(dRoom)
    }).catch((err: unknown) => {
      if (!active) return
      console.error('[Katta] Public chat rooms load failed:', err)
      setRoomError(err instanceof Error ? err.message : 'Could not open campus chats.')
    })

    const unsub = subscribeChats(profile.uid, (list) => {
      setChats(list.filter((c) => c.type === 'dm' || c.type === 'team'))
      setLoading(false)
    })
    return () => {
      active = false
      unsub()
    }
  }, [profile, roomRetry])

  const chatTitle = (chat: Chat): string => {
    if (chat.type === 'team' || chat.type === 'campus' || chat.type === 'dept') {
      return chat.title || 'Chat'
    }
    const otherUid = chat.memberUids.find((u) => u !== profile?.uid)
    return (otherUid && chat.memberNames?.[otherUid]) || 'Direct message'
  }

  const chatDept = (chat: Chat): string | null => {
    if (chat.type !== 'dm') return null
    const otherUid = chat.memberUids.find((u) => u !== profile?.uid)
    return (otherUid && chat.memberDepts?.[otherUid]) || null
  }

  // If a specific friend/team chatId is in the URL, open that thread directly
  const directActive = chatId ? chats.find((c) => c.id === chatId) ?? null : null

  return (
    <div className="chat-page">
      <TopBar
        title="Chat"
        actions={
          <Button
            className="chat-create-action"
            size="sm"
            icon={<Plus size={16} strokeWidth={2} aria-hidden="true" />}
            onClick={() => navigate('/create')}
          >
            Create
          </Button>
        }
        left={
          directActive ? (
            <IconButton
              icon={<ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />}
              label="Back to chats"
              onClick={() => navigate('/chats')}
            />
          ) : null
        }
      />

      <div className="chat-workspace">
      <aside className="chat-workspace__sidebar" aria-label="Conversations">
        <h2>Conversations</h2>
        <button className={!directActive && tab === 'campus' ? 'is-selected' : ''} onClick={() => { navigate('/chats'); setTab('campus') }}>
          <Avatar name="Campus" /> <span>All campus</span>
        </button>
        <button className={!directActive && tab === 'dept' ? 'is-selected' : ''} onClick={() => { navigate('/chats'); setTab('dept') }}>
          <Avatar name="Department" dept={profile?.dept} /> <span>Department</span>
        </button>
        <p className="chat-workspace__label">People &amp; teams</p>
        {chats.map((c) => (
          <Link key={c.id} className={directActive?.id === c.id ? 'is-selected' : ''} to={`/chats/${c.id}`}>
            <Avatar name={chatTitle(c)} dept={chatDept(c)} />
            <span className="chat-workspace__name">{chatTitle(c)}<small>{c.lastMessage || 'Open conversation'}</small></span>
          </Link>
        ))}
        {!loading && chats.length === 0 ? <p className="small">No direct conversations yet.</p> : null}
      </aside>
      <div className="chat-workspace__main">
      {!directActive ? (
        <SegmentedControl
          variant="underline"
          kind="tabs"
          aria-label="Chat rooms"
          value={tab}
          onChange={(v) => setTab(v as ChatTab)}
          options={[
            { value: 'campus', label: 'All campus' },
            { value: 'dept', label: 'Department' },
            { value: 'friends', label: `Friends (${chats.length})` }
          ]}
        />
      ) : null}

      {directActive ? (
        <div className="chat-thread-shell">
          <ChatThread chat={directActive} title={chatTitle(directActive)} />
        </div>
      ) : roomError && (tab === 'campus' || tab === 'dept') ? (
        <EmptyState
          title={roomError}
          actionLabel="Retry"
          onAction={() => setRoomRetry((value) => value + 1)}
        />
      ) : tab === 'campus' ? (
        campusRoom ? (
          <div className="chat-thread-shell">
            <ChatThread chat={campusRoom} title="All Campus Chat" hideHeader />
          </div>
        ) : (
          <Spinner label="Joining All Campus Chat…" />
        )
      ) : tab === 'dept' ? (
        deptRoom ? (
          <div className="chat-thread-shell">
            <ChatThread chat={deptRoom} title={deptRoom.title || 'Department Chat'} hideHeader />
          </div>
        ) : (
          <Spinner label="Joining Department Chat…" />
        )
      ) : loading ? (
        <Spinner label="Loading chats…" />
      ) : chats.length === 0 ? (
        <EmptyState
          title="No friend or team chats yet."
          actionLabel="Find friends"
          onAction={() => navigate('/find')}
        />
      ) : (
        <div className="card-stack">
          {chats.map((c) => {
            const unread = (profile && c.unread?.[profile.uid]) || 0
            return (
              <Card key={c.id} interactive>
                <CardHeader
                  icon={<Avatar name={chatTitle(c)} dept={chatDept(c)} />}
                  title={
                    <Link to={`/chats/${c.id}`} style={{ fontWeight: unread > 0 ? 700 : 600 }}>
                      {chatTitle(c)}
                    </Link>
                  }
                  description={
                    <span className="chat-list-preview">
                      {c.lastMessage}
                    </span>
                  }
                  action={
                    <div className="stack--1" style={{ alignItems: 'flex-end' }}>
                      <span className="small">{formatShort(c.lastAt)}</span>
                      {unread > 0 ? <Badge tone="neutral" count={unread} /> : null}
                    </div>
                  }
                />
              </Card>
            )
          })}
        </div>
      )}
      </div>
      </div>
    </div>
  )
}
