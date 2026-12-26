import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Ban, MoreHorizontal } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { TopBar } from '../components/TopBar'
import { EmptyState, Spinner } from '../components/EmptyState'
import { Button } from '../components/ui/button-clean'
import { IconButton } from '../components/ui/icon-button-clean'
import { Card, CardContent, CardHeader } from '../components/ui/card-clean'
import { Badge } from '../components/ui/badge-clean'
import { Dialog } from '../components/ui/dialog-clean'
import { DropdownMenu } from '../components/ui/dropdown-menu-clean'
import { blockUser, fetchModerationItems, moderatePost, resolveReport } from '../lib/firestore'
import type { Post, Report } from '../data/types'

function PostMoreMenu({ post, onBlock }: { post: Post; onBlock: () => void }) {
  return (
    <DropdownMenu
      align="end"
      title="Post actions"
      items={[
        {
          label: 'Block author',
          icon: <Ban size={16} aria-hidden="true" />,
          danger: true,
          onSelect: onBlock
        }
      ]}
      trigger={({ triggerProps }) => (
        <IconButton
          icon={<MoreHorizontal size={17} aria-hidden="true" />}
          label={`More actions for ${post.authorName || 'post'}`}
          size="sm"
          {...triggerProps}
        />
      )}
    />
  )
}

export function Moderation() {
  const { isModerator, profile } = useAuth()
  const navigate = useNavigate()
  const [pendingEvents, setPendingEvents] = useState<Post[]>([])
  const [flaggedPosts, setFlaggedPosts] = useState<Post[]>([])
  const [openReports, setOpenReports] = useState<Report[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const [blockTarget, setBlockTarget] = useState<Post | null>(null)
  const [blockError, setBlockError] = useState<string | null>(null)
  const [blockBusy, setBlockBusy] = useState(false)

  const load = useCallback(async () => {
    if (!isModerator) return
    setLoading(true)
    setError(null)
    try {
      const data = await fetchModerationItems()
      setPendingEvents(data.pendingEvents)
      setFlaggedPosts(data.flaggedPosts)
      setOpenReports(data.openReports)
    } catch (err) {
      console.error('[Katta] Moderation queue load failed:', err)
      setError(err instanceof Error ? err.message : 'Could not load the moderation queue.')
    } finally {
      setLoading(false)
    }
  }, [isModerator])

  useEffect(() => {
    void load()
  }, [load, retry])

  const runModerationAction = async (action: () => Promise<void>) => {
    setActionError(null)
    try {
      await action()
      await load()
    } catch (err) {
      console.error('[Katta] Moderation action failed:', err)
      setActionError(err instanceof Error ? err.message : 'Could not update this item.')
    }
  }

  const confirmBlock = async () => {
    if (!profile || !blockTarget) return
    setBlockBusy(true)
    setBlockError(null)
    try {
      await blockUser(profile.uid, blockTarget.authorUid)
      setBlockTarget(null)
      await load()
    } catch (err) {
      console.error('[Katta] Blocking post author failed:', err)
      setBlockError(err instanceof Error ? err.message : 'Could not block this author.')
    } finally {
      setBlockBusy(false)
    }
  }

  if (!isModerator) {
    return (
      <EmptyState
        title="Only department moderators can open this screen."
        actionLabel="Home"
        onAction={() => navigate('/')}
      />
    )
  }

  return (
    <div className="moderation-page">
      <TopBar
        title="Moderation"
        left={
          <IconButton
            icon={<ArrowLeft size={20} aria-hidden="true" />}
            label="Back"
            onClick={() => navigate(-1)}
          />
        }
      />

      {loading ? (
        <Spinner label="Loading moderation queue…" />
      ) : error ? (
        <EmptyState
          title={error}
          actionLabel="Retry"
          onAction={() => setRetry((value) => value + 1)}
        />
      ) : (
        <div className="card-stack">
          {actionError ? <p className="error-text pad" role="alert">{actionError}</p> : null}

          <Card>
            <CardHeader
              title={`${pendingEvents.length} waiting for approval`}
              titleAs="h2"
              description="Review each pending post before it appears in the feed."
            />
            <CardContent>
              {pendingEvents.length === 0 ? (
                <p className="small">No posts are waiting for approval.</p>
              ) : (
                <div className="moderation-list">
                  {pendingEvents.map((post) => (
                    <div className="moderation-row" key={post.id}>
                      <div className="moderation-row__copy">
                        <strong>{post.title || post.text.slice(0, 80)}</strong>
                        <span>By {post.authorName} · {post.authorDept}</span>
                      </div>
                      <div className="moderation-row__actions">
                        <Button
                          size="sm"
                          onClick={() => void runModerationAction(() => moderatePost(post.id, 'live'))}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void runModerationAction(() => moderatePost(post.id, 'removed'))}
                        >
                          Reject
                        </Button>
                        {post.authorUid !== profile?.uid ? (
                          <PostMoreMenu post={post} onBlock={() => setBlockTarget(post)} />
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Hidden or reported posts" titleAs="h2" />
            <CardContent>
              {flaggedPosts.length === 0 ? (
                <p className="small">No hidden posts.</p>
              ) : (
                <div className="moderation-list">
                  {flaggedPosts.map((post) => (
                    <div className="moderation-row" key={post.id}>
                      <div className="moderation-row__copy">
                        <strong>{post.title || post.text.slice(0, 80)}</strong>
                        <span>{post.reportCount} reports</span>
                      </div>
                      <div className="moderation-row__actions">
                        <Badge tone="neutral">Reported</Badge>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void runModerationAction(() => moderatePost(post.id, 'live'))}
                        >
                          Restore
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => void runModerationAction(() => moderatePost(post.id, 'removed'))}
                        >
                          Remove
                        </Button>
                        {post.authorUid !== profile?.uid ? (
                          <PostMoreMenu post={post} onBlock={() => setBlockTarget(post)} />
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader title={`${openReports.length} open reports`} titleAs="h2" />
            <CardContent>
              {openReports.length === 0 ? (
                <p className="small">No open reports.</p>
              ) : (
                <div className="moderation-list">
                  {openReports.map((report) => (
                    <div className="moderation-row" key={report.id}>
                      <div className="moderation-row__copy">
                        <strong>{report.targetType} · {report.reason}</strong>
                        <span>{report.targetPath}</span>
                      </div>
                      <div className="moderation-row__actions">
                        <Badge tone="neutral">Open</Badge>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => void runModerationAction(() => resolveReport(report.id))}
                        >
                          Mark resolved
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <Dialog
        open={Boolean(blockTarget)}
        title="Block this author?"
        description="Their posts will no longer appear in your feed."
        onOpenChange={(open) => {
          if (!open && !blockBusy) {
            setBlockTarget(null)
            setBlockError(null)
          }
        }}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={blockBusy}
              onClick={() => setBlockTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={blockBusy}
              disabled={blockBusy}
              onClick={() => void confirmBlock()}
            >
              Block author
            </Button>
          </>
        }
      >
        {blockError ? <p className="error-text" role="alert">{blockError}</p> : null}
        {blockTarget ? <p>{blockTarget.authorName || 'This author'} will be blocked.</p> : null}
      </Dialog>
    </div>
  )
}
