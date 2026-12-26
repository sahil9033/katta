import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Flag, ImagePlus, Reply, Send, ShieldAlert, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { departmentById } from '../data/constants'
import { TopBar } from '../components/TopBar'
import { Avatar } from '../components/Avatar'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import { Button } from '../components/ui/button'
import { IconButton } from '../components/ui/icon-button'
import { TextField } from '../components/ui/text-field'
import { Card, CardHeader } from '../components/ui/card'
import { Badge } from '../components/ui/badge'
import { SegmentedControl } from '../components/ui/segmented-control'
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

  useEffect(() => {
    if (!profile) return
    let active = true
    setLoading(true)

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
    })

    const unsub = subscribeChats(profile.uid, (list) => {
      setChats(list.filter((c) => c.type === 'dm' || c.type === 'team'))
      setLoading(false)
    })
    return () => {
      active = false
      unsub()
    }
  }, [profile])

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
    <div>
      <TopBar
        title="Chat"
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
        chats.map((c) => {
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
                  <span
                    style={{
                      display: 'block',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {c.lastMessage}
                  </span>
                }
                action={
                  <div className="stack--1" style={{ alignItems: 'flex-end' }}>
                    <span className="small">{formatShort(c.lastAt)}</span>
                    {unread > 0 ? <Badge tone="warning" count={unread} /> : null}
                  </div>
                }
              />
            </Card>
          )
        })
      )}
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
  const [text, setText] = useState('')
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState('Harassment')
  const [sending, setSending] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (profile && (chat.type === 'dm' || chat.type === 'team')) {
      void markChatRead(chat.id, profile.uid)
    }
    return subscribeChatMessages(chat.id, (list) => {
      setMessages(list)
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60)
    })
  }, [chat.id, chat.type, profile])

  const send = async (imageUrl?: string) => {
    if (!profile || (!text.trim() && !imageUrl)) return
    setSending(true)
    try {
      await sendChatMessage(chat, profile, text, {
        imageUrl: imageUrl ?? null,
        replyToId: replyTo?.id ?? null,
        replyToText: replyTo?.text ?? null
      })
      setText('')
      setReplyTo(null)
    } finally {
      setSending(false)
    }
  }

  const pickImage = async (file?: File) => {
    if (!file || !profile) return
    const url = await uploadPoster(profile.uid, file)
    await send(url)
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
    await submitReport(chat.id, `chats/${chat.id}`, 'chat', profile.uid, reportReason, {
      last10Messages: last10
    })
    setReportOpen(false)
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
        {messages.length === 0 ? (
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
                  <button
                    className="action-btn"
                    style={{ minHeight: 24, padding: '0 4px' }}
                    onClick={() => setReplyTo(m)}
                    aria-label="Reply to message"
                  >
                    <Reply size={13} strokeWidth={2} aria-hidden="true" />
                  </button>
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

      <Sheet open={reportOpen} onClose={() => setReportOpen(false)} title="Report chat">
        <div className="stack">
          <p className="small">
            Reporting this chat attaches the last 10 messages so a moderator can review what
            happened.
          </p>
          <select
            className="field"
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
          >
            <option value="Harassment">Harassment</option>
            <option value="Spam">Spam</option>
            <option value="Fake information">Fake information</option>
            <option value="Other">Other</option>
          </select>
          <Button variant="destructive" onClick={() => void submitChatReport()}>
            Send report with last 10 messages
          </Button>
        </div>
      </Sheet>
    </>
  )
}
