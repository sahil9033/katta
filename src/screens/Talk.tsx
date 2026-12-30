import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, UserPlus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { DEPARTMENTS, departmentById } from '../data/constants'
import { TopBar } from '../components/TopBar'
import { Avatar } from '../components/Avatar'
import { ChatThread } from '../components/ChatThread'
import { FindFriends } from '../components/FindFriends'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Button } from '../components/ui/button-clean'
import { IconButton } from '../components/ui/icon-button-clean'
import { Card, CardHeader } from '../components/ui/card-clean'
import { Badge } from '../components/ui/badge-clean'
import { SegmentedControl } from '../components/ui/segmented-control-clean'
import { Select } from '../components/ui/select-clean'
import { ensurePublicRoom, subscribeChats } from '../lib/firestore'
import { formatShort } from '../lib/date'
import type { Chat } from '../data/types'

type TalkSlide = 'campus' | 'dept' | 'friends'

export function Talk() {
  const { chatId } = useParams<{ chatId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const { profile } = useAuth()
  const navigate = useNavigate()

  const initialTab: TalkSlide = searchParams.get('tab') === 'friends' ? 'friends' : searchParams.get('tab') === 'dept' ? 'dept' : 'campus'
  const [slide, setSlide] = useState<TalkSlide>(initialTab)
  const [findFriendsOpen, setFindFriendsOpen] = useState(searchParams.get('find') === '1')
  const [selectedDept, setSelectedDept] = useState<string>(profile?.dept || 'COMP')

  const [campusRoom, setCampusRoom] = useState<Chat | null>(null)
  const [deptRoom, setDeptRoom] = useState<Chat | null>(null)
  const [roomError, setRoomError] = useState<string | null>(null)
  const [roomRetry, setRoomRetry] = useState(0)

  const [chats, setChats] = useState<Chat[]>([])
  const [loadingChats, setLoadingChats] = useState(true)

  useEffect(() => {
    if (profile?.dept) setSelectedDept(profile.dept)
  }, [profile?.dept])

  useEffect(() => {
    if (!profile) return
    let active = true
    setRoomError(null)
    const dept = departmentById(selectedDept)
    const deptRoomId = `dept_${selectedDept || 'COMP'}`
    const deptTitle = `${dept?.short ?? selectedDept} Chat`

    void Promise.all([
      ensurePublicRoom('campus_all', 'campus', 'All Campus Chat'),
      ensurePublicRoom(deptRoomId, 'dept', deptTitle)
    ])
      .then(([cRoom, dRoom]) => {
        if (!active) return
        setCampusRoom(cRoom)
        setDeptRoom(dRoom)
      })
      .catch((err: unknown) => {
        if (!active) return
        console.error('[Katta] Chat rooms load failed:', err)
        setRoomError(err instanceof Error ? err.message : 'Could not open chat room.')
      })

    return () => {
      active = false
    }
  }, [profile, selectedDept, roomRetry])

  useEffect(() => {
    if (!profile) return
    const unsub = subscribeChats(profile.uid, (list) => {
      setChats(list.filter((c) => c.type === 'dm' || c.type === 'team'))
      setLoadingChats(false)
    })
    return () => unsub()
  }, [profile])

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
          left={
            <IconButton
              icon={<ArrowLeft size={19} aria-hidden="true" />}
              label="Back to Talk"
              onClick={() => navigate('/chats')}
            />
          }
        />
        {active ? (
          <ChatThread key={active.id} chat={active} title={chatTitle(active)} hideHeader />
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

  if (slide === 'friends' && findFriendsOpen) {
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
    <div className="chats-shell">
      <TopBar
        title="Talk"
        actions={
          <Button
            size="sm"
            icon={<UserPlus size={15} aria-hidden="true" />}
            onClick={() => {
              setSlide('friends')
              setFindFriendsOpen(true)
            }}
          >
            Find friends
          </Button>
        }
      />

      <div className="chats-tabs talk-tabs">
        <SegmentedControl<TalkSlide>
          aria-label="Talk"
          options={[
            { value: 'campus', label: 'Campus', controls: 'talk-panel' },
            { value: 'dept', label: 'Department', controls: 'talk-panel' },
            { value: 'friends', label: 'Friends', controls: 'talk-panel' }
          ]}
          value={slide}
          onChange={setSlide}
          variant="underline"
          kind="tabs"
        />
      </div>

      <div id="talk-panel" className="talk-panel" role="tabpanel" aria-label={slide === 'campus' ? 'Campus' : slide === 'dept' ? 'Department' : 'Friends'} tabIndex={0}>
      {slide === 'campus' ? (
        roomError ? (
          <EmptyState
            title={roomError}
            actionLabel="Retry"
            onAction={() => setRoomRetry((n) => n + 1)}
          />
        ) : campusRoom ? (
          <ChatThread key={campusRoom.id} chat={campusRoom} title="All Campus Chat" hideHeader />
        ) : (
          <Spinner label="Opening All Campus Chat…" />
        )
      ) : slide === 'dept' ? (
        <>
          <div className="pad talk-department-selector" style={{ paddingBottom: 8 }}>
            <Select
              label="Department"
              size="sm"
              value={selectedDept}
              options={DEPARTMENTS.map((d) => ({ value: d.id, label: `${d.short} — ${d.name}` }))}
              onChange={setSelectedDept}
            />
          </div>
          {roomError ? (
            <EmptyState
              title={roomError}
              actionLabel="Retry"
              onAction={() => setRoomRetry((n) => n + 1)}
            />
          ) : deptRoom ? (
            <ChatThread
              key={deptRoom.id}
              chat={deptRoom}
              title={deptRoom.title || `${selectedDept} Chat`}
              hideHeader
            />
          ) : (
            <Spinner label="Opening department chat…" />
          )}
        </>
      ) : (
        <div className="pad stack talk-friends-panel">
          <Button onClick={() => setFindFriendsOpen(true)}>Find friends</Button>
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
                        icon={<Avatar name={chatTitle(c)} dept={chatDept(c) ?? undefined} />}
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
      )}
      </div>
    </div>
  )
}
