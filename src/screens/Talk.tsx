import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Bell,
  BellOff,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Pin,
  Plus,
  Reply as ReplyIcon,
  Search,
  Send,
  Trash2,
  X
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { ALL_SEMESTERS, DEPARTMENTS, YEARS, departmentById } from '../data/constants'
import { TopBar } from '../components/TopBar'
import { Avatar } from '../components/Avatar'
import { DepartmentTag } from '../components/DepartmentTag'
import { ChatThread } from '../components/ChatThread'
import { FindFriends } from '../components/FindFriends'
import { Bench } from '../components/Bench'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Button } from '../components/ui/button-clean'
import { IconButton } from '../components/ui/icon-button-clean'
import { Card, CardContent, CardHeader } from '../components/ui/card-clean'
import { Badge } from '../components/ui/badge-clean'
import { SegmentedControl } from '../components/ui/segmented-control-clean'
import { Select } from '../components/ui/select-clean'
import { TextField } from '../components/ui/text-field-clean'
import { TextArea } from '../components/ui/text-area-clean'
import { fetchOpenTeams, listUsers, subscribeChats } from '../lib/firestore'
import {
  CAMPUS_CHANNELS,
  acceptDoubtReply,
  addThreadReply,
  approveEventThread,
  createChannelThread,
  deleteChannelMessage,
  deptChannelsFor,
  ensureChannelDoc,
  fetchChannelReadStates,
  fetchChannelThreads,
  fetchOlderChannelMessages,
  fetchThreadReplies,
  markChannelRead,
  sendChannelMessage,
  setChannelMuted,
  subscribeChannelMessages,
  toggleChannelPin,
  toggleChannelReaction,
  type ChannelMeta,
  type ChannelReadState
} from '../lib/talk'
import { uploadPoster } from '../lib/storage'
import { formatShort } from '../lib/date'
import { notesDownloadUrl } from '../lib/notesDownload'
import type {
  ChannelMessage,
  Chat,
  Reply,
  Team,
  Thread,
  UserProfile
} from '../data/types'

type TalkSwitch = 'campus' | 'dept' | 'friends'

const QUICK_REACTIONS = ['👍', '❤️', '🔥', '😂', '👏']

export function Talk() {
  const { chatId } = useParams<{ chatId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const { profile, isModerator } = useAuth()
  const navigate = useNavigate()

  const initialTab = searchParams.get('tab') === 'friends' ? 'friends' : 'campus'
  const [section, setSection] = useState<TalkSwitch>(initialTab)
  const [findFriendsOpen, setFindFriendsOpen] = useState(searchParams.get('find') === '1')
  const [selectedDept, setSelectedDept] = useState<string>(profile?.dept || 'COMP')
  const [activeChannel, setActiveChannel] = useState<ChannelMeta | null>(null)
  const [readStates, setReadStates] = useState<Record<string, ChannelReadState>>({})
  const [chats, setChats] = useState<Chat[]>([])
  const [loadingChats, setLoadingChats] = useState(true)

  useEffect(() => {
    if (!profile) return
    if (profile.dept && !selectedDept) setSelectedDept(profile.dept)
    void fetchChannelReadStates(profile.uid).then(setReadStates).catch(() => {})
    const unsub = subscribeChats(profile.uid, (list) => {
      setChats(list.filter((c) => c.type === 'dm' || c.type === 'team'))
      setLoadingChats(false)
    })
    return () => unsub()
  }, [profile])

  const channels = useMemo(
    () => (section === 'campus' ? CAMPUS_CHANNELS : deptChannelsFor(selectedDept)),
    [section, selectedDept]
  )

  const chatTitle = (chat: Chat): string => {
    if (chat.type === 'team') return chat.title || 'Team chat'
    const otherUid = chat.memberUids.find((u) => u !== profile?.uid)
    return (otherUid && chat.memberNames?.[otherUid]) || 'Direct message'
  }

  const chatDept = (chat: Chat): string | null => {
    if (chat.type !== 'dm') return null
    const otherUid = chat.memberUids.find((u) => u !== profile?.uid)
    return (otherUid && chat.memberDepts?.[otherUid]) || null
  }

  if (chatId) {
    const active = chats.find((c) => c.id === chatId)
    return (
      <div className="chats-shell">
        <TopBar
          title={active ? chatTitle(active) : 'Chat'}
          actions={
            <IconButton
              icon={<ArrowLeft size={19} aria-hidden="true" />}
              label="Back to Talk"
              onClick={() => navigate('/chats')}
            />
          }
        />
        {active ? (
          <ChatThread chat={active} title={chatTitle(active)} hideHeader />
        ) : loadingChats ? (
          <Spinner label="Opening chat…" />
        ) : (
          <EmptyState
            title="Chat not found."
            actionLabel="Back to Talk"
            onAction={() => navigate('/chats')}
          />
        )}
      </div>
    )
  }

  if (activeChannel) {
    const state = readStates[activeChannel.id]
    return (
      <ChannelScreen
        meta={activeChannel}
        isModerator={isModerator}
        muted={state?.muted === true}
        onToggleMute={async () => {
          if (!profile) return
          const next = !(state?.muted === true)
          await setChannelMuted(profile.uid, activeChannel.id, next)
          setReadStates((prev) => ({
            ...prev,
            [activeChannel.id]: { lastReadAt: state?.lastReadAt ?? Date.now(), muted: next }
          }))
        }}
        onBack={() => setActiveChannel(null)}
      />
    )
  }

  const openChannel = (meta: ChannelMeta) => {
    setActiveChannel(meta)
    if (profile) {
      void markChannelRead(profile.uid, meta.id).then(() => {
        setReadStates((prev) => ({
          ...prev,
          [meta.id]: { lastReadAt: Date.now(), muted: prev[meta.id]?.muted === true }
        }))
      })
    }
  }

  if (section === 'friends' && findFriendsOpen) {
    return (
      <FindFriends
        onBack={() => {
          setFindFriendsOpen(false)
          if (searchParams.has('find')) {
            const next = new URLSearchParams(searchParams)
            next.delete('find')
            setSearchParams(next, { replace: true })
          }
        }}
      />
    )
  }

  return (
    <div>
      <TopBar
        title="Talk"
        actions={
          section === 'friends' ? (
            <Button size="sm" onClick={() => setFindFriendsOpen(true)}>
              Find friends
            </Button>
          ) : (
            <IconButton
              icon={<Plus size={19} aria-hidden="true" />}
              label="Find friends or teams"
              onClick={() => navigate('/teams')}
            />
          )
        }
      />

      <div className="chats-tabs">
        <SegmentedControl<TalkSwitch>
          aria-label="Talk sections"
          options={[
            { value: 'campus', label: 'Campus' },
            { value: 'dept', label: 'Department' },
            { value: 'friends', label: 'Friends' }
          ]}
          value={section}
          onChange={setSection}
          variant="underline"
          kind="tabs"
          size="lg"
        />
      </div>

      {section === 'dept' ? (
        <div className="pad" style={{ paddingBottom: 0 }}>
          <Select
            label="Department"
            value={selectedDept}
            options={DEPARTMENTS.map((d) => ({ value: d.id, label: `${d.short} — ${d.name}` }))}
            onChange={setSelectedDept}
            size="lg"
          />
          {selectedDept !== profile?.dept ? (
            <p className="small" style={{ marginTop: 8 }}>
              Browsing {departmentById(selectedDept)?.short}. You can read and reply; only{' '}
              {departmentById(selectedDept)?.short} students start notes threads here.
            </p>
          ) : null}
        </div>
      ) : null}

      {section === 'friends' ? (
        <div className="pad stack">
          <Button onClick={() => setFindFriendsOpen(true)}>
            Find friends
          </Button>
          {loadingChats ? (
            <Spinner />
          ) : chats.length === 0 ? (
            <EmptyState
              title="No friend or team chats yet."
              actionLabel="Find friends"
              onAction={() => setFindFriendsOpen(true)}
            />
          ) : (
            <div className="stack">
              {chats.map((c) => {
                const unread = profile ? c.unread?.[profile.uid] ?? 0 : 0
                return (
                  <Link key={c.id} to={`/chats/${c.id}`}>
                    <Card interactive>
                      <CardHeader
                        icon={
                          <Avatar
                            name={chatTitle(c)}
                            dept={chatDept(c) ?? undefined}
                          />
                        }
                        title={chatTitle(c)}
                        description={c.lastMessage}
                        action={
                          <div className="row" style={{ gap: 6 }}>
                            {unread > 0 ? <Badge className="badge--unread">{unread}</Badge> : null}
                            <span className="small">{formatShort(c.lastAt)}</span>
                          </div>
                        }
                      />
                    </Card>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="card-stack">
          {channels.map((ch) => {
            const st = readStates[ch.id]
            return (
              <button
                key={ch.id}
                type="button"
                style={{ textAlign: 'left', border: 0, background: 'transparent', padding: 0 }}
                onClick={() => openChannel(ch)}
              >
                <Card interactive>
                  <CardHeader
                    title={ch.name}
                    description={ch.description}
                    action={
                      <div className="row" style={{ gap: 6 }}>
                        {st?.muted ? <BellOff size={15} aria-label="Muted" /> : null}
                        <Badge tone="neutral">Open</Badge>
                      </div>
                    }
                  />
                </Card>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function ChannelScreen({
  meta,
  isModerator,
  muted,
  onToggleMute,
  onBack
}: {
  meta: ChannelMeta
  isModerator: boolean
  muted: boolean
  onToggleMute: () => Promise<void>
  onBack: () => void
}) {
  const { profile } = useAuth()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let active = true
    void ensureChannelDoc(meta).then(() => {
      if (active) setReady(true)
    })
    return () => {
      active = false
    }
  }, [meta])

  return (
    <div className="chats-shell">
      <TopBar
        title={meta.name}
        actions={
          <div className="row" style={{ gap: 6 }}>
            <IconButton
              icon={muted ? <BellOff size={18} aria-hidden="true" /> : <Bell size={18} aria-hidden="true" />}
              label={muted ? 'Unmute channel' : 'Mute channel'}
              onClick={() => void onToggleMute()}
            />
            <IconButton
              icon={<ArrowLeft size={19} aria-hidden="true" />}
              label="Back to Talk"
              onClick={onBack}
            />
          </div>
        }
      />
      {!ready ? (
        <Spinner label="Opening channel…" />
      ) : meta.type === 'chat' || meta.type === 'lost_found' ? (
        <ChannelChatView meta={meta} isModerator={isModerator} />
      ) : meta.type === 'doubts' ? (
        <DoubtsView meta={meta} />
      ) : meta.type === 'notes' ? (
        <NotesView meta={meta} myDept={profile?.dept ?? ''} />
      ) : meta.type === 'events' || meta.type === 'notices' ? (
        <EventsNoticesView meta={meta} isModerator={isModerator} />
      ) : (
        <SeatsView />
      )}
    </div>
  )
}

function ChannelChatView({
  meta,
  isModerator
}: {
  meta: ChannelMeta
  isModerator: boolean
}) {
  const { profile } = useAuth()
  const [messages, setMessages] = useState<ChannelMessage[]>([])
  const [older, setOlder] = useState<ChannelMessage[]>([])
  const [hasOlder, setHasOlder] = useState(true)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [users, setUsers] = useState<UserProfile[]>([])
  const [searchText, setSearchText] = useState('')
  const [text, setText] = useState('')
  const [replyTo, setReplyTo] = useState<ChannelMessage | null>(null)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void listUsers().then(setUsers).catch(() => {})
    return subscribeChannelMessages(meta.id, 30, (list) => {
      setMessages(list)
      setHasOlder(list.length >= 30)
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60)
    })
  }, [meta.id])

  const allMessages = useMemo(() => [...older, ...messages], [older, messages])
  const pinnedMsg = useMemo(() => allMessages.find((m) => m.pinned), [allMessages])

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase()
    if (!q) return allMessages
    return allMessages.filter(
      (m) => m.text.toLowerCase().includes(q) || m.fromName.toLowerCase().includes(q)
    )
  }, [allMessages, searchText])

  const loadOlder = async () => {
    const first = allMessages[0]
    if (!first || loadingOlder) return
    setLoadingOlder(true)
    try {
      const more = await fetchOlderChannelMessages(meta.id, first.at, 30)
      setOlder((prev) => [...more, ...prev])
      if (more.length < 30) setHasOlder(false)
    } finally {
      setLoadingOlder(false)
    }
  }

  const send = async (imageUrl?: string) => {
    if (!profile || (!text.trim() && !imageUrl) || sending) return
    setSending(true)
    setError(null)
    try {
      const mentionedUids = users
        .filter((u) => text.toLowerCase().includes(`@${u.name.toLowerCase()}`))
        .map((u) => u.uid)
      const urlMatch = text.match(/https?:\/\/\S+/)
      await sendChannelMessage(meta.id, profile, {
        text,
        imageUrl: imageUrl ?? null,
        link: urlMatch?.[0] ?? null,
        replyToId: replyTo?.id ?? null,
        mentionedUids
      })
      setText('')
      setReplyTo(null)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not send message.'
      setError(
        msg.includes('permission') || msg.includes('PERMISSION_DENIED')
          ? 'Please wait 3 seconds between messages (or check if you are muted).'
          : msg
      )
    } finally {
      setSending(false)
    }
  }

  const pickImage = async (file?: File) => {
    if (!file || !profile) return
    setError(null)
    try {
      const url = await uploadPoster(profile.uid, file)
      await send(url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.')
    }
  }

  return (
    <div className="chat-screen">
      <div className="pad" style={{ paddingBottom: 8 }}>
        <TextField
          id="channel-search"
          label="Search messages"
          placeholder="Search this channel…"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          prefix={<Search size={15} aria-hidden="true" />}
        />
        {pinnedMsg ? (
          <div className="row" style={{ gap: 8, marginTop: 8, padding: '8px 12px', borderRadius: 10, background: 'var(--surface)' }}>
            <Pin size={14} aria-hidden="true" />
            <span className="small">
              <strong>Pinned:</strong> {pinnedMsg.text}
            </span>
          </div>
        ) : null}
      </div>

      <div className="chat-messages">
        {hasOlder ? (
          <div className="row" style={{ justifyContent: 'center', marginBottom: 8 }}>
            <Button variant="ghost" size="sm" onClick={() => void loadOlder()} loading={loadingOlder}>
              Load older messages
            </Button>
          </div>
        ) : null}

        {filtered.length === 0 ? (
          <EmptyState title="No messages yet. Say hello." />
        ) : (
          filtered.map((m) => {
            const mine = m.from === profile?.uid
            return (
              <div key={m.id} className={`chat-bubble${mine ? ' chat-bubble--mine' : ''}`}>
                <div className="row between" style={{ gap: 8 }}>
                  <span className="small" style={{ fontWeight: 600 }}>{m.fromName}</span>
                  <span className="small">{formatShort(m.at)}</span>
                </div>
                {m.imageUrl ? (
                  <img
                    src={m.imageUrl}
                    alt="Attachment"
                    style={{ maxHeight: 220, borderRadius: 10, marginTop: 4 }}
                  />
                ) : null}
                {m.text ? <p>{m.text}</p> : null}
                {m.link ? (
                  <a href={m.link} target="_blank" rel="noreferrer" className="small" style={{ textDecoration: 'underline' }}>
                    {m.link}
                  </a>
                ) : null}

                <div className="row wrap" style={{ gap: 4, marginTop: 6 }}>
                  {QUICK_REACTIONS.map((emoji) => {
                    const count = m.reactions?.[emoji]?.length ?? 0
                    const active = profile ? m.reactions?.[emoji]?.includes(profile.uid) : false
                    if (count === 0 && !mine) {
                      return (
                        <button
                          key={emoji}
                          type="button"
                          className="badge"
                          style={{ opacity: 0.65, border: 0, background: 'transparent' }}
                          onClick={() => profile && void toggleChannelReaction(meta.id, m.id, profile.uid, emoji)}
                          aria-label={`React ${emoji}`}
                        >
                          {emoji}
                        </button>
                      )
                    }
                    if (count === 0) return null
                    return (
                      <button
                        key={emoji}
                        type="button"
                        className="badge"
                        style={{
                          border: active ? '1px solid var(--accent)' : '1px solid var(--line)',
                          background: 'var(--surface)'
                        }}
                        onClick={() => profile && void toggleChannelReaction(meta.id, m.id, profile.uid, emoji)}
                      >
                        {emoji} {count}
                      </button>
                    )
                  })}
                  <IconButton
                    icon={<ReplyIcon size={14} aria-hidden="true" />}
                    label="Reply"
                    size="sm"
                    onClick={() => setReplyTo(m)}
                  />
                  {isModerator ? (
                    <IconButton
                      icon={<Pin size={14} aria-hidden="true" />}
                      label={m.pinned ? 'Unpin' : 'Pin'}
                      size="sm"
                      onClick={() => void toggleChannelPin(meta.id, m.id, !m.pinned)}
                    />
                  ) : null}
                  {mine || isModerator ? (
                    <IconButton
                      icon={<Trash2 size={14} aria-hidden="true" />}
                      label="Delete message"
                      size="sm"
                      onClick={() => void deleteChannelMessage(meta.id, m.id)}
                    />
                  ) : null}
                </div>
              </div>
            )
          })
        )}
        <div ref={endRef} />
      </div>

      {replyTo ? (
        <div className="row between" style={{ padding: '6px 16px', background: 'var(--surface-2)' }}>
          <span className="small">Replying to {replyTo.fromName}: {replyTo.text.slice(0, 48)}</span>
          <IconButton icon={<X size={15} />} label="Cancel reply" size="sm" onClick={() => setReplyTo(null)} />
        </div>
      ) : null}

      {error ? (
        <p className="error-text" role="alert" style={{ padding: '4px 16px' }}>
          {error}
        </p>
      ) : null}

      <div className="chat-composer">
        <IconButton
          icon={<ImagePlus size={19} aria-hidden="true" />}
          label="Send image"
          onClick={() => fileRef.current?.click()}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="visually-hidden"
          onChange={(e) => {
            void pickImage(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <div className="grow" style={{ minWidth: 0 }}>
          <TextField
            id="channel-msg"
            aria-label="Message"
            placeholder="Message… (use @name to mention)"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void send()}
          />
        </div>
        <Button
          icon={<Send size={17} aria-hidden="true" />}
          onClick={() => void send()}
          loading={sending}
          disabled={!text.trim()}
          aria-label="Send"
        >
          Send
        </Button>
      </div>
    </div>
  )
}

function DoubtsView({ meta }: { meta: ChannelMeta }) {
  const { profile } = useAuth()
  const [threads, setThreads] = useState<Thread[]>([])
  const [tab, setTab] = useState<'open' | 'solved'>('open')
  const [loading, setLoading] = useState(true)
  const [askOpen, setAskOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('')
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [openThread, setOpenThread] = useState<Thread | null>(null)
  const [replies, setReplies] = useState<Reply[]>([])
  const [replyText, setReplyText] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    const list = await fetchChannelThreads(meta.id)
    setThreads(list.filter((t) => t.type === 'doubt'))
    setLoading(false)
  }, [meta.id])

  useEffect(() => {
    void load()
  }, [load])

  const submit = async () => {
    if (!profile || !title.trim() || !text.trim()) return
    setError(null)
    try {
      await createChannelThread(meta.id, profile, {
        type: 'doubt',
        title,
        subject,
        text
      })
      setTitle('')
      setSubject('')
      setText('')
      setAskOpen(false)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post doubt.')
    }
  }

  const openDetail = async (t: Thread) => {
    setOpenThread(t)
    setReplies(await fetchThreadReplies(meta.id, t.id))
  }

  const sendReply = async () => {
    if (!profile || !openThread || !replyText.trim()) return
    await addThreadReply(meta.id, openThread, profile, replyText)
    setReplyText('')
    setReplies(await fetchThreadReplies(meta.id, openThread.id))
    await load()
  }

  const visible = threads.filter((t) => (tab === 'solved' ? t.status === 'solved' : t.status !== 'solved'))

  if (openThread) {
    return (
      <div className="pad stack">
        <Button variant="ghost" size="sm" onClick={() => setOpenThread(null)}>
          ← All doubts
        </Button>
        <Card>
          <CardHeader
            title={openThread.title}
            description={`${openThread.authorName}${openThread.subject ? ` · ${openThread.subject}` : ''}`}
            action={<Badge tone={openThread.status === 'solved' ? 'success' : 'neutral'}>{openThread.status}</Badge>}
          />
          <CardContent>
            <p>{openThread.text}</p>
          </CardContent>
        </Card>

        {replies.map((r) => {
          const accepted = openThread.acceptedReplyId === r.id
          return (
            <Card key={r.id}>
              <CardHeader
                title={r.authorName}
                description={formatShort(r.createdAt)}
                action={
                  accepted ? (
                    <Badge tone="success">
                      <CheckCircle2 size={13} aria-hidden="true" /> Accepted
                    </Badge>
                  ) : openThread.authorUid === profile?.uid ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={async () => {
                        await acceptDoubtReply(meta.id, openThread.id, r.id)
                        setOpenThread({ ...openThread, acceptedReplyId: r.id, status: 'solved' })
                        await load()
                      }}
                    >
                      Accept answer
                    </Button>
                  ) : null
                }
              />
              <CardContent>
                <p>{r.text}</p>
              </CardContent>
            </Card>
          )
        })}

        <div className="row" style={{ gap: 8 }}>
          <div className="grow">
            <TextField
              id="doubt-reply"
              aria-label="Answer"
              placeholder="Write your answer…"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
            />
          </div>
          <Button onClick={() => void sendReply()} disabled={!replyText.trim()}>
            Reply
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="pad stack">
      <div className="row between">
        <SegmentedControl<'open' | 'solved'>
          aria-label="Doubt status"
          options={[
            { value: 'open', label: 'Open' },
            { value: 'solved', label: 'Solved' }
          ]}
          value={tab}
          onChange={setTab}
          variant="underline"
          kind="tabs"
        />
        <Button onClick={() => setAskOpen((v) => !v)}>Ask a doubt</Button>
      </div>

      {askOpen ? (
        <Card>
          <CardContent>
            <div className="stack">
              <TextField id="d-title" label="Question title" value={title} onChange={(e) => setTitle(e.target.value)} />
              <TextField id="d-subj" label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
              <TextArea id="d-body" label="Details" value={text} onChange={(e) => setText(e.target.value)} />
              {error ? <p className="error-text">{error}</p> : null}
              <Button onClick={() => void submit()}>Post doubt</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {loading ? (
        <Spinner />
      ) : visible.length === 0 ? (
        <EmptyState
          title={tab === 'open' ? 'No open doubts.' : 'No solved doubts yet.'}
          actionLabel="Ask a doubt"
          onAction={() => setAskOpen(true)}
        />
      ) : (
        visible.map((t) => (
          <button
            key={t.id}
            type="button"
            style={{ textAlign: 'left', border: 0, background: 'transparent', padding: 0 }}
            onClick={() => void openDetail(t)}
          >
            <Card interactive>
              <CardHeader
                title={t.title}
                description={`${t.authorName}${t.subject ? ` · ${t.subject}` : ''} · ${t.replyCount} replies`}
                action={<Badge tone={t.status === 'solved' ? 'success' : 'neutral'}>{t.status}</Badge>}
              />
            </Card>
          </button>
        ))
      )}
    </div>
  )
}

function NotesView({ meta, myDept }: { meta: ChannelMeta; myDept: string }) {
  const { profile } = useAuth()
  const [threads, setThreads] = useState<Thread[]>([])
  const [year, setYear] = useState('')
  const [semester, setSemester] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('')
  const [noteYear, setNoteYear] = useState(profile?.year || 'SE')
  const [noteSem, setNoteSem] = useState(3)
  const [link, setLink] = useState('')
  const [loading, setLoading] = useState(true)

  const canPostHere = !meta.deptId || meta.deptId === myDept

  const load = useCallback(async () => {
    setLoading(true)
    const list = await fetchChannelThreads(meta.id)
    setThreads(list.filter((t) => t.type === 'note'))
    setLoading(false)
  }, [meta.id])

  useEffect(() => {
    void load()
  }, [load])

  const filtered = threads.filter((t) => {
    if (year && t.year !== year) return false
    if (semester && String(t.semester ?? '') !== semester) return false
    return true
  })

  const submit = async () => {
    if (!profile || !title.trim() || !link.trim()) return
    await createChannelThread(meta.id, profile, {
      type: 'note',
      title,
      subject,
      year: noteYear,
      semester: noteSem,
      link,
      text: subject || 'Google Drive notes'
    })
    setTitle('')
    setSubject('')
    setLink('')
    setAddOpen(false)
    await load()
  }

  return (
    <div className="pad stack">
      <div className="row wrap between" style={{ gap: 8 }}>
        <div className="row" style={{ gap: 8 }}>
          <Select
            label="Year"
            value={year || 'all'}
            options={[{ value: 'all', label: 'All years' }, ...YEARS.map((y) => ({ value: y.id, label: y.id }))]}
            onChange={(v) => setYear(v === 'all' ? '' : v)}
          />
          <Select
            label="Semester"
            value={semester || 'all'}
            options={[
              { value: 'all', label: 'All sems' },
              ...ALL_SEMESTERS.map((s) => ({ value: String(s), label: `Sem ${s}` }))
            ]}
            onChange={(v) => setSemester(v === 'all' ? '' : v)}
          />
        </div>
        {canPostHere ? <Button onClick={() => setAddOpen((v) => !v)}>Add notes</Button> : null}
      </div>

      {addOpen ? (
        <Card>
          <CardContent>
            <div className="stack">
              <TextField id="n-title" label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
              <TextField id="n-subj" label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
              <TextField id="n-link" label="Google Drive link" placeholder="https://drive.google.com/…" value={link} onChange={(e) => setLink(e.target.value)} />
              <div className="row" style={{ gap: 8 }}>
                <Select
                  label="Year"
                  value={noteYear}
                  options={YEARS.map((y) => ({ value: y.id, label: y.id }))}
                  onChange={setNoteYear}
                />
                <Select
                  label="Semester"
                  value={String(noteSem)}
                  options={ALL_SEMESTERS.map((s) => ({ value: String(s), label: `Sem ${s}` }))}
                  onChange={(v) => setNoteSem(Number(v))}
                />
              </div>
              <Button onClick={() => void submit()}>Share notes</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {loading ? (
        <Spinner />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No notes shared for this filter."
          actionLabel={canPostHere ? 'Add notes' : undefined}
          onAction={canPostHere ? () => setAddOpen(true) : undefined}
        />
      ) : (
        filtered.map((n) => (
          <Card key={n.id}>
            <CardHeader
              title={n.title}
              description={`${n.subject || 'Notes'}${n.year ? ` · ${n.year}` : ''}${n.semester ? ` · Sem ${n.semester}` : ''}`}
              action={
                n.link ? (
                  <a href={notesDownloadUrl(n.link) ?? n.link} target="_blank" rel="noreferrer" className="feed-link">
                    <ExternalLink size={14} aria-hidden="true" /> Open
                  </a>
                ) : null
              }
            />
          </Card>
        ))
      )}
    </div>
  )
}

function EventsNoticesView({
  meta,
  isModerator
}: {
  meta: ChannelMeta
  isModerator: boolean
}) {
  const { profile } = useAuth()
  const [threads, setThreads] = useState<Thread[]>([])
  const [loading, setLoading] = useState(true)
  const [addOpen, setAddOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [link, setLink] = useState('')
  const [selectedEvent, setSelectedEvent] = useState<Thread | null>(null)
  const [eventTab, setEventTab] = useState<'info' | 'questions' | 'teams'>('info')

  const isNoticeOnly = meta.type === 'notices'

  const load = useCallback(async () => {
    setLoading(true)
    const list = await fetchChannelThreads(meta.id)
    setThreads(list)
    setLoading(false)
  }, [meta.id])

  useEffect(() => {
    void load()
  }, [load])

  const submit = async () => {
    if (!profile || !title.trim() || !text.trim()) return
    await createChannelThread(
      meta.id,
      profile,
      {
        type: isNoticeOnly ? 'notice' : 'event',
        title,
        text,
        link: link || null
      },
      isModerator
    )
    setTitle('')
    setText('')
    setLink('')
    setAddOpen(false)
    await load()
  }

  const visible = threads.filter((t) => t.status === 'live' || isModerator || t.authorUid === profile?.uid)

  if (selectedEvent) {
    const archived = Boolean(selectedEvent.lastDate && selectedEvent.lastDate < Date.now())
    return (
      <div className="pad stack">
        <Button variant="ghost" size="sm" onClick={() => setSelectedEvent(null)}>
          ← All events
        </Button>
        <Card>
          <CardHeader
            title={selectedEvent.title}
            description={archived ? 'Archived event' : 'Active event'}
            action={archived ? <Badge tone="neutral">Archived</Badge> : <Badge tone="success">Live</Badge>}
          />
          <CardContent>
            <SegmentedControl<'info' | 'questions' | 'teams'>
              aria-label="Event space tabs"
              options={[
                { value: 'info', label: 'Info' },
                { value: 'questions', label: 'Questions' },
                { value: 'teams', label: 'Find a team' }
              ]}
              value={eventTab}
              onChange={setEventTab}
              variant="underline"
              kind="tabs"
            />
            <div style={{ marginTop: 12 }}>
              {eventTab === 'info' ? (
                <div className="stack">
                  <p>{selectedEvent.text}</p>
                  {selectedEvent.link ? (
                    <a href={selectedEvent.link} target="_blank" rel="noreferrer" className="feed-link">
                      <ExternalLink size={14} aria-hidden="true" /> Registration link
                    </a>
                  ) : null}
                </div>
              ) : eventTab === 'questions' ? (
                <p className="small">Ask event questions in Doubts or reply on the event post.</p>
              ) : (
                <Link to={`/create?type=team&event=${encodeURIComponent(selectedEvent.title)}`}>
                  <Button>Start a team for this event</Button>
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="pad stack">
      {(!isNoticeOnly || isModerator) ? (
        <div className="row between">
          <span className="small">
            {isNoticeOnly
              ? 'Moderators publish pinned notices here.'
              : 'Events go live after moderator approval.'}
          </span>
          <Button onClick={() => setAddOpen((v) => !v)}>
            {isNoticeOnly ? 'Post notice' : 'Submit event'}
          </Button>
        </div>
      ) : null}

      {addOpen ? (
        <Card>
          <CardContent>
            <div className="stack">
              <TextField id="e-title" label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
              <TextArea id="e-body" label="Details" value={text} onChange={(e) => setText(e.target.value)} />
              {!isNoticeOnly ? (
                <TextField id="e-link" label="Registration link" value={link} onChange={(e) => setLink(e.target.value)} />
              ) : null}
              <Button onClick={() => void submit()}>Submit</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {loading ? (
        <Spinner />
      ) : visible.length === 0 ? (
        <EmptyState title={isNoticeOnly ? 'No notices pinned yet.' : 'No events yet.'} />
      ) : (
        visible.map((t) => (
          <Card key={t.id}>
            <CardHeader
              title={t.title}
              description={`${t.authorName} · ${formatShort(t.createdAt)}`}
              action={
                <div className="row" style={{ gap: 6 }}>
                  {t.status === 'pending' && isModerator ? (
                    <Button
                      size="sm"
                      onClick={async () => {
                        await approveEventThread(meta.id, t.id)
                        await load()
                      }}
                    >
                      Approve
                    </Button>
                  ) : null}
                  <Badge tone={t.status === 'pending' ? 'warning' : 'neutral'}>{t.status}</Badge>
                </div>
              }
            />
            <CardContent>
              <p>{t.text}</p>
              {!isNoticeOnly ? (
                <Button
                  variant="ghost"
                  size="sm"
                  style={{ marginTop: 8 }}
                  onClick={() => setSelectedEvent(t)}
                >
                  Open event space
                </Button>
              ) : null}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  )
}

function SeatsView() {
  const navigate = useNavigate()
  const [teams, setTeams] = useState<Team[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    void fetchOpenTeams().then((list) => {
      setTeams(list)
      setLoading(false)
    })
  }, [])

  if (loading) return <Spinner />
  if (teams.length === 0) {
    return (
      <EmptyState
        title="No open team seats right now."
        actionLabel="Start a team"
        onAction={() => navigate('/create?type=team')}
      />
    )
  }

  return (
    <div className="card-stack">
      {teams.map((t) => (
        <Link key={t.id} to={`/teams/${t.id}`}>
          <Card interactive>
            <CardHeader
              title={t.title}
              description={`${t.openCount} open seat${t.openCount === 1 ? '' : 's'} · ${t.ownerName}`}
              action={<DepartmentTag id={t.ownerDept} />}
            />
            <CardContent>
              <Bench seats={t.seats} />
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  )
}
