import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Flag, ImagePlus, Reply, Send, ShieldAlert, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { Avatar } from '../components/Avatar'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import {
  blockUser,
  markChatRead,
  sendChatMessage,
  submitReport,
  subscribeChatMessages,
  subscribeChats
} from '../lib/firestore'
import { uploadPoster } from '../lib/storage'
import { formatShort } from '../lib/date'
import type { Chat, ChatMessage } from '../data/types'

export function Chats() {
  const { chatId } = useParams<{ chatId: string }>()
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [chats, setChats] = useState<Chat[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!profile) return
    setLoading(true)
    const unsub = subscribeChats(profile.uid, (list) => {
      setChats(list)
      setLoading(false)
    })
    return unsub
  }, [profile])

  const activeChat = chats.find((c) => c.id === chatId) ?? null

  const chatTitle = (chat: Chat): string => {
    if (chat.type === 'team') return chat.title || 'Team chat'
    const otherUid = chat.memberUids.find((u) => u !== profile?.uid)
    return (otherUid && chat.memberNames?.[otherUid]) || 'Direct message'
  }

  const chatDept = (chat: Chat): string | null => {
    if (chat.type === 'team') return null
    const otherUid = chat.memberUids.find((u) => u !== profile?.uid)
    return (otherUid && chat.memberDepts?.[otherUid]) || null
  }

  if (loading) return <Spinner label="Loading chats…" />

  return (
    <div className="chat-split">
      {/* Left list (hidden on mobile when a chat is open) */}
      <div
        style={{
          borderRight: '1px solid var(--line)',
          display: chatId ? 'none' : 'block',
          overflowY: 'auto'
        }}
        className="chat-list-pane"
      >
        <TopBar
          title="Chats"
          actions={
            <Link to="/search" className="btn btn--secondary btn--sm">
              Find friends
            </Link>
          }
        />

        {chats.length === 0 ? (
          <EmptyState
            title="No chats yet. Add a friend or join a team."
            actionLabel="Find people"
            onAction={() => navigate('/search')}
          />
        ) : (
          chats.map((c) => {
            const unread = (profile && c.unread?.[profile.uid]) || 0
            return (
              <Link
                key={c.id}
                to={`/chats/${c.id}`}
                className="feed-row"
                style={{
                  background: c.id === chatId ? 'var(--page)' : 'transparent'
                }}
              >
                <div className="row between">
                  <div className="row grow" style={{ minWidth: 0 }}>
                    <Avatar name={chatTitle(c)} dept={chatDept(c)} />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <p style={{ fontWeight: unread > 0 ? 750 : 600 }}>{chatTitle(c)}</p>
                      <p className="small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {c.lastMessage}
                      </p>
                    </div>
                  </div>
                  <div className="stack--1" style={{ alignItems: 'flex-end' }}>
                    <span className="small">{formatShort(c.lastAt)}</span>
                    {unread > 0 ? (
                      <span
                        style={{
                          background: 'var(--yellow)',
                          color: 'var(--yellow-ink)',
                          borderRadius: 6,
                          padding: '1px 6px',
                          fontSize: 11,
                          fontWeight: 700
                        }}
                      >
                        {unread}
                      </span>
                    ) : null}
                  </div>
                </div>
              </Link>
            )
          })
        )}
      </div>

      {/* Right thread */}
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        {activeChat ? (
          <ChatThread chat={activeChat} title={chatTitle(activeChat)} />
        ) : (
          <div className="empty" style={{ margin: 'auto' }}>
            <p>Select a chat to start messaging.</p>
          </div>
        )}
      </div>
    </div>
  )
}

function ChatThread({ chat, title }: { chat: Chat; title: string }) {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [text, setText] = useState('')
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState('Harassment')
  const [sending, setSending] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (profile) void markChatRead(chat.id, profile.uid)
    return subscribeChatMessages(chat.id, (list) => {
      setMessages(list)
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60)
    })
  }, [chat.id, profile])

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
    await submitReport(
      chat.id,
      `chats/${chat.id}`,
      'chat',
      profile.uid,
      reportReason,
      { last10Messages: last10 }
    )
    setReportOpen(false)
  }

  return (
    <>
      <TopBar
        title={title}
        left={
          <button className="iconbtn" onClick={() => navigate('/chats')} aria-label="All chats">
            <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        }
        actions={
          <div className="row">
            {otherUid ? (
              <button
                className="iconbtn"
                aria-label="Block user"
                onClick={async () => {
                  if (!profile) return
                  await blockUser(profile.uid, otherUid)
                  navigate('/chats')
                }}
              >
                <ShieldAlert size={18} strokeWidth={2} aria-hidden="true" />
              </button>
            ) : null}
            <button
              className="iconbtn"
              aria-label="Report chat"
              onClick={() => setReportOpen(true)}
            >
              <Flag size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        }
      />

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px' }} className="stack--1">
        {messages.map((m) => {
          const mine = m.from === profile?.uid
          return (
            <div
              key={m.id}
              style={{
                alignSelf: mine ? 'flex-end' : 'flex-start',
                maxWidth: '80%',
                padding: '8px 12px',
                borderRadius: 10,
                border: '1px solid var(--line)',
                background: mine ? 'var(--page)' : 'var(--surface)'
              }}
            >
              {!mine ? <p className="small" style={{ fontWeight: 700 }}>{m.fromName}</p> : null}
              {m.replyToText ? (
                <p
                  className="small"
                  style={{
                    borderLeft: '2px solid var(--ink)',
                    paddingLeft: 6,
                    marginBottom: 4
                  }}
                >
                  {m.replyToText.slice(0, 60)}
                </p>
              ) : null}
              {m.imageUrl ? (
                <img className="post-image" src={m.imageUrl} alt="Chat attachment" style={{ marginBottom: 4 }} />
              ) : null}
              {m.text ? <p>{m.text}</p> : null}
              <div className="row between" style={{ marginTop: 2 }}>
                <span className="small" style={{ fontSize: 11 }}>{formatShort(m.at)}</span>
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
        })}
        <div ref={endRef} />
      </div>

      {replyTo ? (
        <div
          className="row between"
          style={{ padding: '6px 16px', borderTop: '1px solid var(--line)', background: 'var(--page)' }}
        >
          <span className="small">Replying to: {replyTo.text.slice(0, 50)}</span>
          <button className="iconbtn" onClick={() => setReplyTo(null)} aria-label="Cancel reply">
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <div
        className="row"
        style={{
          padding: '8px 16px',
          borderTop: '1px solid var(--line)',
          background: 'var(--surface)'
        }}
      >
        <label className="iconbtn" aria-label="Attach image" style={{ cursor: 'pointer' }}>
          <ImagePlus size={20} strokeWidth={2} aria-hidden="true" />
          <input
            type="file"
            accept="image/*"
            className="visually-hidden"
            onChange={(e) => void pickImage(e.target.files?.[0])}
          />
        </label>
        <input
          className="field"
          placeholder="Write a message…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void send()}
        />
        <button
          className="btn btn--sm"
          onClick={() => void send()}
          disabled={sending || !text.trim()}
          aria-label="Send"
        >
          <Send size={16} strokeWidth={2} aria-hidden="true" />
        </button>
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
          <button className="btn btn--danger" onClick={() => void submitChatReport()}>
            Send report with last 10 messages
          </button>
        </div>
      </Sheet>
    </>
  )
}
