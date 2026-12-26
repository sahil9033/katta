import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, MessageSquare, Settings as SettingsIcon, ShieldAlert, UserPlus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { SUGGESTED_SKILLS } from '../data/constants'
import { TopBar } from '../components/TopBar'
import { Avatar } from '../components/Avatar'
import { DepartmentTag } from '../components/DepartmentTag'
import { PostRow } from '../components/PostRow'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Sheet } from '../components/Sheet'
import { Button } from '../components/ui/button-clean'
import { IconButton } from '../components/ui/icon-button-clean'
import { Card, CardContent } from '../components/ui/card-clean'
import { Badge } from '../components/ui/badge-clean'
import { SegmentedControl } from '../components/ui/segmented-control-clean'
import { Switch } from '../components/ui/switch-clean'
import { TagInput } from '../components/ui/tag-input-clean'
import { TextField } from '../components/ui/text-field-clean'
import {
  blockUser,
  fetchSavedPosts,
  fetchUserPosts,
  getUserProfile,
  pairId,
  removeFriendship,
  respondFriendRequest,
  sendFriendRequest,
  subscribeFriendships,
  updateUserProfile
} from '../lib/firestore'
import { uploadAvatar } from '../lib/storage'
import type { Friendship, Post, UserProfile } from '../data/types'

function ProfileLoadError({
  title,
  error,
  onRetry
}: {
  title: string
  error: string
  onRetry: () => void
}) {
  return (
    <div className="profile-load-error">
      <EmptyState title={title} actionLabel="Retry" onAction={onRetry} />
      <details className="profile-load-error__details">
        <summary>Technical details</summary>
        <pre>{error}</pre>
      </details>
    </div>
  )
}

export function Profile() {
  const { uid } = useParams<{ uid: string }>()
  const { profile } = useAuth()
  if (uid && uid !== profile?.uid) return <OtherProfile uid={uid} />
  return <MyProfile />
}

function MyProfile() {
  const { profile, isModerator } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<'posts' | 'saved'>('posts')
  const [posts, setPosts] = useState<Post[]>([])
  const [saved, setSaved] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [skillsOpen, setSkillsOpen] = useState(false)
  const [editSkills, setEditSkills] = useState<string[]>([])

  useEffect(() => {
    if (!profile) return
    let active = true
    ;(async () => {
      setLoading(true)
      setLoadError(null)
      try {
        const [mine, savedList] = await Promise.all([
          fetchUserPosts(profile.uid),
          fetchSavedPosts(profile.uid)
        ])
        if (!active) return
        setPosts(mine)
        setSaved(savedList)
      } catch (err) {
        if (!active) return
        console.error('[Katta] Profile posts load failed:', err)
        setLoadError(err instanceof Error ? err.message : 'Could not load profile posts.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [profile, retry])

  const changePhoto = async (file?: File) => {
    if (!file || !profile) return
    setPhotoBusy(true)
    setPhotoError(null)
    try {
      const url = await uploadAvatar(profile.uid, file)
      await updateUserProfile(profile.uid, { photoUrl: url })
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Photo upload failed.')
    } finally {
      setPhotoBusy(false)
    }
  }

  const toggleOpenToTeam = async () => {
    if (!profile) return
    await updateUserProfile(profile.uid, { openToTeam: !profile.openToTeam })
  }

  const saveSkills = async () => {
    if (!profile) return
    await updateUserProfile(profile.uid, { skills: editSkills })
    setSkillsOpen(false)
  }

  const list = tab === 'posts' ? posts : saved

  return (
    <div>
      <TopBar
        title="Profile"
        actions={
          <IconButton
            icon={<SettingsIcon size={19} aria-hidden="true" />}
            label="Settings"
            onClick={() => navigate('/settings')}
          />
        }
      />

      <div className="card-stack">
        <Card>
          <CardContent>
            <div className="stack">
              <div className="row" style={{ gap: 14 }}>
                <label style={{ cursor: 'pointer' }} aria-label="Change profile photo">
                  <Avatar name={profile?.name} src={profile?.photoUrl} dept={profile?.dept} large />
                  <input
                    type="file"
                    accept="image/*"
                    className="visually-hidden"
                    onChange={(e) => void changePhoto(e.target.files?.[0])}
                  />
                </label>
                <div className="grow">
                  <h2 className="heading" style={{ fontSize: 20 }}>
                    {profile?.name}
                  </h2>
                  <div className="row">
                    <DepartmentTag id={profile?.dept} />
                    <span className="small">{profile?.year}</span>
                  </div>
                  <p className="small">{photoBusy ? 'Uploading photo…' : 'Tap photo to change'}</p>
                  {photoError ? <p className="error-text">{photoError}</p> : null}
                </div>
              </div>

              <Switch
                placement="end"
                checked={Boolean(profile?.openToTeam)}
                onChange={() => void toggleOpenToTeam()}
                label="Looking for a team"
              />

              <div className="stack--1">
                <div className="row between">
                  <span className="label" style={{ margin: 0 }}>
                    Skills
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditSkills(profile?.skills ?? [])
                      setSkillsOpen(true)
                    }}
                  >
                    Edit skills
                  </Button>
                </div>
                <p className="small">
                  {profile?.skills?.length ? profile.skills.join(' · ') : 'No skills added yet.'}
                </p>
              </div>

              {isModerator ? (
                <Link to="/moderation" className="link-action">
                  Moderation queue
                </Link>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="profile-tabs">
        <SegmentedControl<'posts' | 'saved'>
          aria-label="Profile tabs"
          options={[
            { value: 'posts', label: 'My posts' },
            { value: 'saved', label: 'Saved' }
          ]}
          value={tab}
          onChange={(v) => setTab(v)}
          variant="underline"
          kind="tabs"
          size="lg"
        />
      </div>

      {loading ? (
        <Spinner />
      ) : loadError ? (
        <ProfileLoadError
          title="Could not load your posts."
          error={loadError}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : list.length === 0 ? (
        <EmptyState
          title={tab === 'posts' ? 'You have not posted yet.' : 'Nothing saved yet.'}
          actionLabel={tab === 'posts' ? 'Write a post' : 'Browse Home'}
          onAction={() => navigate(tab === 'posts' ? '/create' : '/')}
        />
      ) : (
        <div className="feed-list">
          {list.map((post) => <PostRow key={post.id} post={post} />)}
        </div>
      )}

      <Sheet open={skillsOpen} onClose={() => setSkillsOpen(false)} title="Edit skills">
        <div className="stack">
          <TagInput
            label="Skills"
            value={editSkills}
            onChange={setEditSkills}
            placeholder="Add a skill"
          />
          <div className="row wrap">
            {SUGGESTED_SKILLS.map((s) => {
              const on = editSkills.includes(s)
              return (
                <Button
                  key={s}
                  type="button"
                  variant={on ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() =>
                    setEditSkills((prev) =>
                      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
                    )
                  }
                >
                  {s}
                </Button>
              )
            })}
          </div>
          <Button onClick={() => void saveSkills()}>Save skills</Button>
        </div>
      </Sheet>
    </div>
  )
}

function OtherProfile({ uid }: { uid: string }) {
  const { profile: me } = useAuth()
  const navigate = useNavigate()
  const [other, setOther] = useState<UserProfile | null>(null)
  const [friendship, setFriendship] = useState<Friendship | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const [note, setNote] = useState('')
  const [reqOpen, setReqOpen] = useState(false)

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoading(true)
      setLoadError(null)
      try {
        const user = await getUserProfile(uid)
        if (active) setOther(user)
      } catch (err) {
        if (!active) return
        console.error('[Katta] Student profile load failed:', err)
        setLoadError(err instanceof Error ? err.message : 'Could not load this profile.')
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [uid, retry])

  useEffect(() => {
    if (!me) return
    const id = pairId(me.uid, uid)
    return subscribeFriendships(me.uid, (list) => {
      setFriendship(list.find((f) => f.id === id) ?? null)
    })
  }, [me, uid])

  if (loading) return <Spinner />
  if (loadError) {
    return (
      <ProfileLoadError
        title="Could not load this profile."
        error={loadError}
        onRetry={() => setRetry((value) => value + 1)}
      />
    )
  }
  if (!other) {
    return <EmptyState title="Student not found." actionLabel="Back" onAction={() => navigate(-1)} />
  }

  const canSendRequest =
    other.requestPolicy === 'anyone' ||
    (other.requestPolicy === 'dept' && other.dept === me?.dept)

  const sendReq = async () => {
    if (!me) return
    await sendFriendRequest(me, other, note)
    setReqOpen(false)
    setNote('')
  }

  return (
    <div>
      <TopBar
        title={other.name}
        left={
          <IconButton icon={<ArrowLeft size={20} strokeWidth={2} />} label="Back" onClick={() => navigate(-1)} />
        }
      />

      <div className="card-stack">
        <Card>
          <CardContent>
            <div className="stack">
              <div className="row" style={{ gap: 14 }}>
                <Avatar name={other.name} src={other.photoUrl} dept={other.dept} large />
                <div>
                  <h2 className="heading" style={{ fontSize: 20 }}>
                    {other.name}
                  </h2>
                  <div className="row">
                    <DepartmentTag id={other.dept} />
                    <span className="small">{other.year}</span>
                  </div>
                  {other.openToTeam ? <Badge tone="neutral">Looking for a team</Badge> : null}
                </div>
              </div>

              {other.skills.length > 0 ? (
                <p className="small">Skills: {other.skills.join(' · ')}</p>
              ) : null}

              <div className="row wrap">
                {friendship?.status === 'accepted' ? (
                  <>
                    <Link to={`/chats/dm_${friendship.id}`} className="link-action">
                      <MessageSquare size={16} strokeWidth={2} aria-hidden="true" />
                      <span>Message</span>
                    </Link>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void removeFriendship(friendship.id)}
                    >
                      Remove friend
                    </Button>
                  </>
                ) : friendship?.status === 'pending' ? (
                  friendship.requestedBy === me?.uid ? (
                    <span className="small">Friend request sent</span>
                  ) : (
                    <>
                      <Button
                        size="sm"
                        onClick={() =>
                          me &&
                          void respondFriendRequest(
                            friendship.id,
                            true,
                            me,
                            other.uid,
                            other.name,
                            other.dept
                          )
                        }
                      >
                        Accept friend request
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          me &&
                          void respondFriendRequest(
                            friendship.id,
                            false,
                            me,
                            other.uid,
                            other.name,
                            other.dept
                          )
                        }
                      >
                        Decline
                      </Button>
                    </>
                  )
                ) : canSendRequest ? (
                  <Button
                    size="sm"
                    icon={<UserPlus size={16} strokeWidth={2} />}
                    onClick={() => setReqOpen(true)}
                  >
                    Add friend
                  </Button>
                ) : (
                  <span className="small">Not accepting friend requests</span>
                )}

                <Button
                  variant="destructive"
                  size="sm"
                  icon={<ShieldAlert size={16} strokeWidth={2} />}
                  onClick={async () => {
                    if (!me) return
                    await blockUser(me.uid, other.uid)
                    navigate(-1)
                  }}
                >
                  Block
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Sheet open={reqOpen} onClose={() => setReqOpen(false)} title={`Add ${other.name}`}>
        <div className="stack">
          <TextField
            placeholder="Optional note (e.g. Same AI&ML project batch)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button onClick={() => void sendReq()}>Send friend request</Button>
        </div>
      </Sheet>
    </div>
  )
}
