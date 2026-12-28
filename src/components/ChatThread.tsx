import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Flag, ImagePlus, Reply, Send, ShieldAlert, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Spinner } from './EmptyState'
import { Sheet } from './Sheet'
import { Button } from './ui/button-clean'
import { IconButton } from './ui/icon-button-clean'
import { TextField } from './ui/text-field-clean'
import { Select } from './ui/select-clean'
import {
  blockUser,
  getBlockedIds,
  markChatRead,
  sendChatMessage,
  submitReport,
  subscribeChatMessages
} from '../lib/firestore'
import { uploadPoster } from '../lib/storage'
import { formatShort } from '../lib/date'
import type { Chat, ChatMessage } from '../data/types'

export function ChatThread({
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
  const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set())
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
    if (profile) {
      void getBlockedIds(profile.uid).then((ids) => setBlockedIds(new Set(ids))).catch(() => {})
    }
    setMessagesLoading(true)
    return subscribeChatMessages(chat.id, (list) => {
      setMessages(list)
      setMessagesLoading(false)
      setTimeout(() => {
        const panel = endRef.current?.closest('.chat-messages')
        if (panel) panel.scrollTo({ top: panel.scrollHeight, behavior: 'smooth' })
      }, 60)
    })
  }, [chat.id, chat.type, profile])

  const visibleMessages = messages.filter((m) => !blockedIds.has(m.from))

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

      <div className="chat-messages">
        <div className="chat-messages__inner">
          {messagesLoading ? (
            <Spinner label="Loading messages…" />
          ) : visibleMessages.length === 0 ? (
            <div className="empty">
              <p className="small">No messages yet in {title}. Say hello!</p>
            </div>
          ) : (
            visibleMessages.map((m) => {
              const mine = m.from === profile?.uid
              return (
                <div
                  key={m.id}
                  className={`chat-bubble${mine ? ' chat-bubble--mine' : ''}`}
                >
                  {!mine ? (
                    <p className="small chat-bubble__sender">{m.fromName}</p>
                  ) : null}
                  {m.replyToText ? (
                    <p className="small chat-bubble__reply">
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
                  {m.text ? <p className="chat-bubble__text">{m.text}</p> : null}
                  <div className="chat-bubble__footer">
                    <span className="small chat-bubble__time">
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
      </div>

      {replyTo ? (
        <div className="chat-reply-bar">
          <span className="small">Replying to: {replyTo.text.slice(0, 50)}</span>
          <IconButton
            icon={<X size={16} strokeWidth={2} aria-hidden="true" />}
            label="Cancel reply"
            size="sm"
            onClick={() => setReplyTo(null)}
          />
        </div>
      ) : null}

      <div className="chat-composer">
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
        <div className="grow chat-composer__input">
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
