import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Flag, ImagePlus, Plus, Reply, Send, ShieldAlert, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { departmentById } from '../data/constants'
import { TopBar } from '../components/TopBar'
import { Avatar } from '../components/Avatar'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import { Button } from '../components/ui/button-clean'
import { IconButton } from '../components/ui/icon-button-clean'
import { TextField } from '../components/ui/text-field-clean'
import { Select } from '../components/ui/select-clean'
import { Card, CardHeader } from '../components/ui/card-clean'
import { Badge } from '../components/ui/badge-clean'
import { SegmentedControl } from '../components/ui/segmented-control-clean'
import {
  blockUser,
  ensurePublicRoom,
  markChatRead,
  sendChatMessage,
  submitReport,
  subscribeChatMessages,
  subscribeChats
} from '../lib/firestore'
import { uploadPoster } from '../lib/storage'
import { formatShort } from '../lib/date'
import type { Chat, ChatMessage } from '../data/types'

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
        <div style={{ height: 'calc(100dvh - 118px)', display: 'flex', flexDirection: 'column' }}>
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
          <div style={{ height: 'calc(100dvh - 160px)', display: 'flex', flexDirection: 'column' }}>
            <ChatThread chat={campusRoom} title="All Campus Chat" hideHeader />
          </div>
        ) : (
          <Spinner label="Joining All Campus Chat…" />
        )
      ) : tab === 'dept' ? (
        deptRoom ? (
          <div style={{ height: 'calc(100dvh - 160px)', display: 'flex', flexDirection: 'column' }}>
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

function ChatThread({
  chat,
  title,
  hideHeader
}: {
  chat: Chat
  title: string
  hideHeader?: boolean
}) {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [messagesLoading, setMessagesLoading] = useState(true)
  const [text, setText] = useState('')
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState('Harassment')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [reportError, setReportError] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (profile && (chat.type === 'dm' || chat.type === 'team')) {
      void markChatRead(chat.id, profile.uid)
    }
    setMessagesLoading(true)
    return subscribeChatMessages(chat.id, (list) => {
      setMessages(list)
      setMessagesLoading(false)
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60)
    })
  }, [chat.id, chat.type, profile])

  const send = async (imageUrl?: string) => {
    if (!profile || (!text.trim() && !imageUrl)) return
    setSending(true)
    setSendError(null)
    try {
      await sendChatMessage(chat, profile, text, {
        imageUrl: imageUrl ?? null,
        replyToId: replyTo?.id ?? null,
        replyToText: replyTo?.text ?? null
      })
      setText('')
      setReplyTo(null)
    } catch (err) {
      console.error('[Katta] Chat message send failed:', err)
      setSendError(err instanceof Error ? err.message : 'Could not send your message.')
    } finally {
      setSending(false)
    }
  }

  const pickImage = async (file?: File) => {
    if (!file || !profile) return
    setSendError(null)
    try {
      const url = await uploadPoster(profile.uid, file)
      await send(url)
    } catch (err) {
      console.error('[Katta] Chat image upload failed:', err)
      setSendError(err instanceof Error ? err.message : 'Could not upload this image.')
    }
  }

  const otherUid =
    chat.type === 'dm' ? chat.memberUids.find((u) => u !== profile?.uid) : undefined

  const submitChatReport = async () => {
    if (!profile) return
    const last10 = messages.slice(-10).map((m) => ({
      from: m.fromName,
      text: m.text,
      at: m.at
    }))
    setReportError(null)
    try {
      await submitReport(chat.id, `chats/${chat.id}`, 'chat', profile.uid, reportReason, {
        last10Messages: last10
      })
      setReportOpen(false)
    } catch (err) {
      console.error('[Katta] Chat report failed:', err)
      setReportError(err instanceof Error ? err.message : 'Could not report this chat.')
    }
  }

  return (
    <>
      {!hideHeader ? (
        <div
          className="row between"
          style={{
            padding: '8px 16px',
            borderBottom: '1px solid var(--line)',
            background: 'var(--surface)'
          }}
        >
          <p style={{ fontWeight: 600 }}>{title}</p>
          <div className="row">
            {otherUid ? (
              <IconButton
                icon={<ShieldAlert size={18} strokeWidth={2} aria-hidden="true" />}
                label="Block user"
                onClick={async () => {
                  if (!profile) return
                  await blockUser(profile.uid, otherUid)
                  navigate('/chats')
                }}
              />
            ) : null}
            <IconButton
              icon={<Flag size={18} strokeWidth={2} aria-hidden="true" />}
              label="Report chat"
              onClick={() => setReportOpen(true)}
            />
          </div>
        </div>
      ) : null}

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px' }} className="stack--1">
        {messagesLoading ? (
          <Spinner label="Loading messages…" />
        ) : messages.length === 0 ? (
          <div className="empty">
            <p className="small">No messages yet in {title}. Say hello!</p>
          </div>
        ) : (
          messages.map((m) => {
            const mine = m.from === profile?.uid
            return (
              <div
                key={m.id}
                style={{
                  alignSelf: mine ? 'flex-end' : 'flex-start',
                  maxWidth: '82%',
                  padding: '8px 12px',
                  borderRadius: 10,
                  boxShadow: 'var(--shadow-card)',
                  background: mine ? 'var(--surface-subtle)' : 'var(--surface)'
                }}
              >
                {!mine ? (
                  <p className="small" style={{ fontWeight: 600, color: 'var(--strong)' }}>
                    {m.fromName}
                  </p>
                ) : null}
                {m.replyToText ? (
                  <p
                    className="small"
                    style={{
                      borderLeft: '2px solid var(--strong)',
                      paddingLeft: 6,
                      marginBottom: 4
                    }}
                  >
                    {m.replyToText.slice(0, 60)}
                  </p>
                ) : null}
                {m.imageUrl ? (
                  <img
                    className="post-image"
                    src={m.imageUrl}
                    alt="Chat attachment"
                    style={{ marginBottom: 4 }}
                  />
                ) : null}
                {m.text ? <p>{m.text}</p> : null}
                <div className="row between" style={{ marginTop: 2 }}>
                  <span className="small" style={{ fontSize: 11 }}>
                    {formatShort(m.at)}
                  </span>
                  <IconButton
                    icon={<Reply size={14} aria-hidden="true" />}
                    label="Reply to message"
                    size="sm"
                    onClick={() => setReplyTo(m)}
                  />
                </div>
              </div>
            )
          })
        )}
        <div ref={endRef} />
      </div>

      {replyTo ? (
        <div
          className="row between"
          style={{
            padding: '6px 14px',
            borderTop: '1px solid var(--line)',
            background: 'var(--surface-subtle)'
          }}
        >
          <span className="small">Replying to: {replyTo.text.slice(0, 50)}</span>
          <IconButton
            icon={<X size={16} strokeWidth={2} aria-hidden="true" />}
            label="Cancel reply"
            size="sm"
            onClick={() => setReplyTo(null)}
          />
        </div>
      ) : null}

      <div
        className="row"
        style={{
          padding: '8px 14px',
          borderTop: '1px solid var(--line)',
          background: 'var(--surface)'
        }}
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="visually-hidden"
          onChange={(e) => void pickImage(e.target.files?.[0])}
        />
        <IconButton
          icon={<ImagePlus size={19} strokeWidth={2} aria-hidden="true" />}
          label="Attach image"
          onClick={() => fileRef.current?.click()}
        />
        <div className="grow">
          <TextField
            placeholder={`Message ${title}…`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void send()}
          />
        </div>
        <IconButton
          icon={<Send size={16} strokeWidth={2} aria-hidden="true" />}
          label="Send"
          variant="primary"
          onClick={() => void send()}
          disabled={sending || !text.trim()}
        />
      </div>
      {sendError ? <p className="error-text chat-error" role="alert">{sendError}</p> : null}

      <Sheet open={reportOpen} onClose={() => setReportOpen(false)} title="Report chat">
        <div className="stack">
          <p className="small">
            Reporting this chat attaches the last 10 messages so a moderator can review what
            happened.
          </p>
          <Select
            label="Reason"
            value={reportReason}
            onChange={setReportReason}
            options={[
              { value: 'Harassment', label: 'Harassment' },
              { value: 'Spam', label: 'Spam' },
              { value: 'Fake information', label: 'Fake information' },
              { value: 'Other', label: 'Other' }
            ]}
            size="lg"
          />
          {reportError ? <p className="error-text" role="alert">{reportError}</p> : null}
          <Button variant="destructive" onClick={() => void submitChatReport()}>
            Send report with last 10 messages
          </Button>
        </div>
      </Sheet>
    </>
  )
}
