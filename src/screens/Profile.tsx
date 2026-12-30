import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Camera, MoreHorizontal, MessageSquare, Settings as SettingsIcon, ShieldAlert, UserPlus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { SUGGESTED_SKILLS, YEARS } from '../data/constants'
import { TopBar } from '../components/TopBar'
import { Avatar } from '../components/Avatar'
import { Bench } from '../components/Bench'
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
  deletePost,
  fetchMyTeams,
  fetchSavedPosts,
  fetchUserPosts,
  getUserProfile,
  getSavedPostIds,
  isPostLiked,
  togglePostLike,
  toggleSavedPost,
  pairId,
  removeFriendship,
  respondFriendRequest,
  sendFriendRequest,
  subscribeFriendships,
  updateUserProfile
} from '../lib/firestore'
import { uploadAvatar } from '../lib/storage'
import type { Friendship, Post, Team, UserProfile } from '../data/types'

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

function ProfilePostList({
  posts,
  onPostsChange,
  onSavedChange,
  onPostDeleted
}: {
  posts: Post[]
  onPostsChange: (posts: Post[]) => void
  onSavedChange?: (post: Post, saved: boolean) => void
  onPostDeleted?: (postId: string) => void
}) {
  const { profile, isModerator } = useAuth()
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set())
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Post | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!profile) return
    let active = true
    void Promise.all([
      getSavedPostIds(profile.uid),
      Promise.all(posts.map(async (post) => [post.id, await isPostLiked(post.id, profile.uid)] as const))
    ]).then(([saved, likes]) => {
      if (!active) return
      setSavedIds(new Set(saved))
      setLikedIds(new Set(likes.filter(([, liked]) => liked).map(([id]) => id)))
    }).catch((err) => {
      if (active) setError(err instanceof Error ? err.message : 'Could not load post actions.')
    })
    return () => { active = false }
  }, [profile?.uid, posts])

  const act = async (post: Post, action: 'like' | 'save' | 'share') => {
    if (!profile || busy) return
    setBusy(true)
    setError(null)
    setFeedback(null)
    try {
      if (action === 'like') {
        const liked = await togglePostLike(post.id, profile.uid)
        setLikedIds((prev) => {
          const next = new Set(prev)
          if (liked) next.add(post.id)
          else next.delete(post.id)
          return next
        })
        onPostsChange(posts.map((item) => item.id === post.id
          ? { ...item, likeCount: Math.max(0, item.likeCount + (liked ? 1 : -1)) }
          : item))
      } else if (action === 'save') {
        const saved = !savedIds.has(post.id)
        await toggleSavedPost(profile.uid, post.id, saved)
        setSavedIds((prev) => {
          const next = new Set(prev)
          if (saved) next.add(post.id)
          else next.delete(post.id)
          return next
        })
        onSavedChange?.(post, saved)
        setFeedback(saved ? 'Post saved.' : 'Post removed from saved.')
      } else {
        const url = `${window.location.origin}/post/${post.id}`
        if (navigator.share) await navigator.share({ title: post.title ?? 'Katta post', url })
        else {
          await navigator.clipboard.writeText(url)
          setFeedback('Post link copied.')
        }
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        setError(err instanceof Error ? err.message : 'Could not complete post action.')
      }
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget || deleteBusy) return
    setDeleteBusy(true)
    setError(null)
    setFeedback(null)
    try {
      await deletePost(deleteTarget.id)
      const deletedId = deleteTarget.id
      onPostsChange(posts.filter((item) => item.id !== deletedId))
      onPostDeleted?.(deletedId)
      setDeleteTarget(null)
      setFeedback('Post deleted.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete post.')
      setDeleteTarget(null)
    } finally {
      setDeleteBusy(false)
    }
  }

  return (
    <div className="feed-list" aria-busy={busy}>
      {error ? <p className="error-text" role="alert">{error}</p> : null}
      {feedback ? <p className="small" role="status">{feedback}</p> : null}
      {posts.map((post) => (
        <PostRow
          key={post.id}
          post={post}
          liked={likedIds.has(post.id)}
          saved={savedIds.has(post.id)}
          onLike={() => void act(post, 'like')}
          onSave={() => void act(post, 'save')}
          onShare={() => void act(post, 'share')}
          onDelete={
            profile && (post.authorUid === profile.uid || isModerator)
              ? () => setDeleteTarget(post)
              : undefined
          }
        />
      ))}
      <Sheet open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Delete post">
        <div className="stack">
          <p className="small">Delete this post permanently? This cannot be undone.</p>
          <div className="row">
            <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleteBusy}>
              Cancel
            </Button>
            <Button variant="destructive" loading={deleteBusy} onClick={() => void handleDelete()}>
              Delete post
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}

function MyProfile() {
  const { profile, isModerator } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<'posts' | 'photos' | 'saved'>('posts')
  const [posts, setPosts] = useState<Post[]>([])
  const [saved, setSaved] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [skillsOpen, setSkillsOpen] = useState(false)
  const [editSkills, setEditSkills] = useState<string[]>([])
  const [photoPreviewOpen, setPhotoPreviewOpen] = useState(false)
  const [editProfileOpen, setEditProfileOpen] = useState(false)
  const [editName, setEditName] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  const [editBusy, setEditBusy] = useState(false)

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

  const photoPosts = posts.filter((p) => Boolean(p.imageUrl))
  const list = tab === 'posts' ? posts : tab === 'photos' ? photoPosts : saved

  return (
    <div className="profile-screen me-profile">
      <TopBar
        title="Me"
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<SettingsIcon size={16} aria-hidden="true" />}
            onClick={() => navigate('/settings')}
          >
            Settings
          </Button>
        }
      />

      <div className="card-stack">
        <Card className="me-profile-hero me-profile-banner">
          <CardContent className="me-profile-banner-content">
            <details className="me-profile-menu">
              <summary aria-label="Profile options"><MoreHorizontal size={24} aria-hidden="true" /></summary>
              <div className="me-profile-menu-actions">
                <Button variant="secondary" onClick={() => { setEditName(profile?.name ?? ''); setEditError(null); setEditProfileOpen(true) }}>Edit profile</Button>
                <Button variant="secondary" onClick={() => { setEditSkills(profile?.skills ?? []); setSkillsOpen(true) }}>Edit skills</Button>
              </div>
            </details>
            <div className="stack">
              <div className="profile-identity">
                <div className="me-profile-avatar-wrap">
                  <button type="button" className="ig-profile-avatar-btn me-profile-avatar" aria-label="View profile photo" disabled={!profile?.photoUrl} onClick={() => setPhotoPreviewOpen(true)}>
                    <Avatar name={profile?.name} src={profile?.photoUrl} dept={profile?.dept} large />
                  </button>
                  <label className="me-profile-camera" title="Change profile photo">
                    <Camera size={20} aria-hidden="true" />
                  <input
                    type="file"
                    accept="image/*"
                    className="visually-hidden"
                    aria-label="Change profile photo"
                    disabled={photoBusy}
                    onChange={(e) => {
                      void changePhoto(e.target.files?.[0])
                      e.target.value = ''
                    }}
                  />
                  </label>
                </div>
                <div className="grow">
                  <h2 className="heading" style={{ fontSize: 20 }}>
                    {profile?.name}
                  </h2>
                  <div className="row wrap profile-identity-meta">
                    <DepartmentTag id={profile?.dept} />
                    <span className="small">{YEARS.find((year) => year.id === profile?.year)?.name ?? profile?.year}</span>
                  </div>
                  {photoBusy ? <p className="small" role="status">Uploading photo…</p> : null}
                  {photoError ? <p className="error-text">{photoError}</p> : null}
                </div>
              </div>

            </div>
          </CardContent>
        </Card>
        <Card className="me-profile-stats-card" aria-label="Your activity counts" aria-busy={loading}>
          <CardContent className="me-profile-stats">
            {[
              ['Posts', posts.length],
              ['Photos', photoPosts.length],
              ['Skills', profile?.skills.length ?? 0]
            ].map(([label, count]) => (
              <div className="ig-profile-stat me-profile-stat" key={label}>
                <span>{label}</span>
                <strong>{(loading || loadError) && label !== 'Skills' ? '—' : count}</strong>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="me-profile-team"><CardContent>
              <div className="stack--1">
                <Switch
                  placement="end"
                  checked={Boolean(profile?.openToTeam)}
                  onChange={() => void toggleOpenToTeam()}
                  label="Open to joining a team"
                />
                <p className="small">Show classmates that you are looking for teammates.</p>
                <Button className="me-profile-team-action" variant="secondary" onClick={() => navigate('/teams')}>Find and manage teams</Button>
              </div>
        </CardContent></Card>
        <Card className="me-profile-skills"><CardContent>
              <div className="stack--1">
                <div className="row between">
                  <h2 className="heading" style={{ fontSize: 16, margin: 0 }}>
                    My skills
                  </h2>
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
                {profile?.skills?.length ? (
                  <div className="row wrap" aria-label="My skills">
                    {profile.skills.map((skill) => <Badge key={skill} tone="neutral">{skill}</Badge>)}
                  </div>
                ) : (
                  <p className="small">Add skills so teammates know what you can help with.</p>
                )}
              </div>

              {isModerator ? (
                <Link to="/moderation" className="link-action">
                  Moderation queue
                </Link>
              ) : null}
          </CardContent>
        </Card>
      </div>

      <div style={{ padding: '16px 16px 0' }} className="stack--1">
        <h2 className="heading" style={{ fontSize: 18 }}>My activity</h2>
        <p className="small">Your posts, photos and saved posts in one place.</p>
      </div>
      <div className="profile-tabs">
        <SegmentedControl<'posts' | 'photos' | 'saved'>
          aria-label="My activity"
          options={[
            { value: 'posts', label: `Posts (${posts.length})`, controls: 'my-profile-panel' },
            { value: 'photos', label: `Photos (${photoPosts.length})`, controls: 'my-profile-panel' },
            { value: 'saved', label: `Saved (${saved.length})`, controls: 'my-profile-panel' }
          ]}
          value={tab}
          onChange={(v) => setTab(v)}
          variant="underline"
          kind="tabs"
          size="lg"
        />
      </div>

      <div id="my-profile-panel" role="tabpanel" aria-label={`${tab} activity`} tabIndex={0}>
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
          title={
            tab === 'posts'
              ? 'You have not posted yet.'
              : tab === 'photos'
                ? 'No photo posts yet.'
                : 'Nothing saved yet.'
          }
          actionLabel={tab === 'saved' ? 'Browse Home' : 'Write a post'}
          onAction={() => navigate(tab === 'saved' ? '/' : '/create')}
        />
      ) : tab === 'photos' ? (
        <div className="me-photo-collage" data-count={photoPosts.length} aria-label="Photo posts collage">
          {photoPosts.map((post) => (
            <Link key={post.id} to={`/post/${post.id}`} className="photo-grid__item">
              <img src={post.imageUrl!} alt={post.title ?? post.text.slice(0, 60)} loading="lazy" />
            </Link>
          ))}
        </div>
      ) : (
        <ProfilePostList
          posts={list}
          onPostsChange={(updated) => {
            const byId = new Map(updated.map((post) => [post.id, post]))
            const removedIds = new Set(list.filter((post) => !byId.has(post.id)).map((post) => post.id))
            setPosts((prev) => prev.filter((post) => !removedIds.has(post.id)).map((post) => byId.get(post.id) ?? post))
            setSaved((prev) => prev.filter((post) => !removedIds.has(post.id)).map((post) => byId.get(post.id) ?? post))
          }}
          onSavedChange={(post, isSaved) => setSaved((prev) => isSaved
            ? prev.some((item) => item.id === post.id) ? prev : [...prev, post]
            : prev.filter((item) => item.id !== post.id))}
          onPostDeleted={(deletedId) => {
            setPosts((prev) => prev.filter((post) => post.id !== deletedId))
            setSaved((prev) => prev.filter((post) => post.id !== deletedId))
          }}
        />
      )}
      </div>

      <Sheet open={photoPreviewOpen && Boolean(profile?.photoUrl)} onClose={() => setPhotoPreviewOpen(false)} title="Profile photo">
        {profile?.photoUrl ? <img src={profile.photoUrl} alt={`${profile.name} profile photo`} style={{ display: 'block', width: '100%', maxHeight: '70dvh', objectFit: 'contain', borderRadius: 16 }} /> : null}
      </Sheet>
      <Sheet open={editProfileOpen} onClose={() => setEditProfileOpen(false)} title="Edit profile">
        <form className="stack" onSubmit={async (e) => {
          e.preventDefault()
          if (!profile || !editName.trim() || editBusy) return
          setEditBusy(true)
          setEditError(null)
          try {
            await updateUserProfile(profile.uid, { name: editName.trim() })
            setEditProfileOpen(false)
          } catch (err) {
            setEditError(err instanceof Error ? err.message : 'Could not save your profile.')
          } finally { setEditBusy(false) }
        }}>
          <TextField label="Name" value={editName} onChange={(e) => setEditName(e.target.value)} required maxLength={80} />
          {editError ? <p className="error-text" role="alert">{editError}</p> : null}
          <Button type="submit" disabled={editBusy || !editName.trim()}>{editBusy ? 'Saving…' : 'Save profile'}</Button>
        </form>
      </Sheet>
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
                    aria-pressed={on}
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
  const [posts, setPosts] = useState<Post[]>([])
  const [teams, setTeams] = useState<Team[]>([])
  const [tab, setTab] = useState<'posts' | 'teams'>('posts')
  const [friendship, setFriendship] = useState<Friendship | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const [note, setNote] = useState('')
  const [reqOpen, setReqOpen] = useState(false)
  const [photoPreviewOpen, setPhotoPreviewOpen] = useState(false)

  useEffect(() => {
    let active = true
    ;(async () => {
      setLoading(true)
      setLoadError(null)
      try {
        const [user, userPosts, userTeams] = await Promise.all([
          getUserProfile(uid),
          fetchUserPosts(uid).catch(() => [] as Post[]),
          fetchMyTeams(uid).catch(() => [] as Team[])
        ])
        if (!active) return
        setOther(user)
        setPosts(userPosts.filter((p) => p.status === 'live'))
        setTeams(userTeams)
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
    <div className="profile-screen me-profile other-profile">
      <TopBar
        title={other.name}
        left={
          <IconButton icon={<ArrowLeft size={20} strokeWidth={2} />} label="Back" onClick={() => navigate(-1)} />
        }
      />

      <div className="card-stack">
        <Card className="me-profile-hero me-profile-banner">
          <CardContent className="me-profile-banner-content">
            <div className="profile-identity">
              <div className="me-profile-avatar-wrap">
                {other.photoUrl ? (
                  <button
                    type="button"
                    className="ig-profile-avatar-btn me-profile-avatar"
                    onClick={() => setPhotoPreviewOpen(true)}
                    aria-label={`View ${other.name} profile photo`}
                  >
                    <Avatar name={other.name} src={other.photoUrl} dept={other.dept} large />
                  </button>
                ) : (
                  <div className="me-profile-avatar">
                    <Avatar name={other.name} dept={other.dept} large />
                  </div>
                )}
              </div>
              <div className="grow">
                <h2 className="heading">{other.name}</h2>
                <div className="row wrap profile-identity-meta">
                  <DepartmentTag id={other.dept} />
                  <span className="small">{YEARS.find((year) => year.id === other.year)?.name ?? other.year}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="me-profile-stats-card" aria-label="Student activity counts">
          <CardContent className="me-profile-stats">
            {[
              ['Posts', posts.length],
              ['Skills', other.skills.length],
              ['Teams', teams.length]
            ].map(([label, count]) => (
              <div className="ig-profile-stat me-profile-stat" key={label}>
                <span>{label}</span>
                <strong>{count}</strong>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="other-profile-actions-card">
          <CardContent>
            <div className="stack">
              {other.openToTeam ? <p className="small">Open to joining a team</p> : null}
              <div className="ig-profile-actions">
                {friendship?.status === 'accepted' ? (
                  <>
                    <Button
                      size="sm"
                      icon={<MessageSquare size={16} strokeWidth={2} />}
                      onClick={() => navigate(`/chats/dm_${friendship.id}`)}
                    >
                      Message
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void removeFriendship(friendship.id)}
                    >
                      Friends
                    </Button>
                  </>
                ) : friendship?.status === 'pending' ? (
                  friendship.requestedBy === me?.uid ? (
                    <Button variant="secondary" size="sm" disabled>
                      Requested
                    </Button>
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
                        Accept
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
                  <Button variant="secondary" size="sm" disabled>
                    Private
                  </Button>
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

        {other.skills.length > 0 ? (
          <Card className="other-profile-skills-card">
            <CardContent>
              <div className="stack--1">
                <h2 className="heading" style={{ fontSize: 18 }}>Skills</h2>
                <div className="row wrap" aria-label={`${other.name} skills`}>
                  {other.skills.map((skill) => <Badge key={skill} tone="neutral">{skill}</Badge>)}
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </div>

      <div className="profile-tabs">
        <SegmentedControl<'posts' | 'teams'>
          variant="underline"
          kind="tabs"
          aria-label="Student activity"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'posts', label: 'Posts', count: posts.length, controls: 'student-profile-panel' },
            { value: 'teams', label: 'Teams', count: teams.length, controls: 'student-profile-panel' }
          ]}
        />
      </div>

      <div id="student-profile-panel" role="tabpanel" aria-label={`${other.name} ${tab}`} tabIndex={0}>
      {tab === 'posts' ? (
        posts.length === 0 ? (
          <EmptyState title={`${other.name} has not posted yet.`} />
        ) : (
          <ProfilePostList posts={posts} onPostsChange={setPosts} />
        )
      ) : teams.length === 0 ? (
        <EmptyState title={`${other.name} is not in any teams yet.`} />
      ) : (
        <div className="card-stack">
          {teams.map((t) => (
            <Card as="article" key={t.id}>
              <CardContent>
                <div className="stack">
                  <div className="row between">
                    <Link to={`/teams/${t.id}`} className="heading" style={{ fontSize: 16 }}>
                      {t.title}
                    </Link>
                    <Badge tone="neutral">{t.openCount} open</Badge>
                  </div>
                  <p className="small">{t.note}</p>
                  <Bench seats={t.seats} disabled />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      </div>

      <Sheet open={reqOpen} onClose={() => setReqOpen(false)} title={`Add ${other.name}`}>
        <div className="stack">
          <TextField
            label="Friend request note"
            placeholder="Optional note (e.g. Same AI&ML project batch)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button onClick={() => void sendReq()}>Send friend request</Button>
        </div>
      </Sheet>

      <Sheet
        open={photoPreviewOpen && Boolean(other.photoUrl)}
        onClose={() => setPhotoPreviewOpen(false)}
        title={other.name}
      >
        {other.photoUrl ? (
          <img
            src={other.photoUrl}
            alt={other.name}
            style={{
              width: '100%',
              maxHeight: '70dvh',
              objectFit: 'contain',
              borderRadius: 12
            }}
          />
        ) : null}
      </Sheet>
    </div>
  )
}
