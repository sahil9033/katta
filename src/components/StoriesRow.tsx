import { useRef, useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { DepartmentTag } from './DepartmentTag'
import { Sheet } from './Sheet'
import { IconButton } from './ui/icon-button-clean'
import { createStory, deleteStory } from '../lib/stories'
import { uploadStoryImage } from '../lib/storage'
import { formatShort } from '../lib/date'
import type { Story } from '../data/types'

export function StoriesRow({
  stories,
  onChanged
}: {
  stories: Story[]
  onChanged: () => void
}) {
  const { profile, isModerator } = useAuth()
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState<number>(0)
  const [error, setError] = useState<string | null>(null)
  const [active, setActive] = useState<Story | null>(null)

  const handleFile = async (file?: File) => {
    if (!file || !profile) return
    setUploading(true)
    setProgress(0)
    setError(null)
    try {
      const url = await uploadStoryImage(profile.uid, file, setProgress)
      await createStory(profile, url)
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post story.')
    } finally {
      setUploading(false)
      setProgress(0)
    }
  }

  const removeActive = async () => {
    if (!active) return
    await deleteStory(active.id)
    setActive(null)
    onChanged()
  }

  return (
    <section className="stories-strip" aria-label="24-hour stories">
      <div className="stories-row">
        <button
          type="button"
          className="story-tile story-tile--add"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          aria-label="Add a 24-hour photo story"
        >
          <span className="story-tile__thumb story-tile__thumb--add">
            <Plus size={20} strokeWidth={2} aria-hidden="true" />
          </span>
          <span className="story-tile__name">
            {uploading ? `${progress}%` : 'Your story'}
          </span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="visually-hidden"
          onChange={(e) => {
            void handleFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />

        {stories.map((story) => (
          <button
            key={story.id}
            type="button"
            className="story-tile"
            onClick={() => setActive(story)}
          >
            <span className="story-tile__thumb">
              <img src={story.imageUrl} alt={`${story.authorName}'s story`} loading="lazy" />
            </span>
            <span className="story-tile__name">{story.authorName.split(' ')[0]}</span>
          </button>
        ))}
      </div>

      {error ? (
        <p className="error-text" role="alert" style={{ padding: '4px 16px 0' }}>
          {error}
        </p>
      ) : null}

      <Sheet open={Boolean(active)} onClose={() => setActive(null)} title={active?.authorName ?? 'Story'}>
        {active ? (
          <div className="stack">
            <div className="row between">
              <div className="row" style={{ gap: 8 }}>
                <DepartmentTag id={active.authorDept} />
                <span className="small">{formatShort(active.createdAt)} · expires in 24h</span>
              </div>
              <div className="row" style={{ gap: 4 }}>
                {active.authorUid === profile?.uid || isModerator ? (
                  <IconButton
                    icon={<Trash2 size={18} aria-hidden="true" />}
                    label="Delete story"
                    onClick={() => void removeActive()}
                  />
                ) : null}
                <IconButton
                  icon={<X size={18} aria-hidden="true" />}
                  label="Close story"
                  onClick={() => setActive(null)}
                />
              </div>
            </div>
            <img
              src={active.imageUrl}
              alt={`${active.authorName}'s story`}
              style={{
                width: '100%',
                maxHeight: '65dvh',
                objectFit: 'contain',
                borderRadius: 12,
                background: 'var(--page)'
              }}
            />
          </div>
        ) : null}
      </Sheet>
    </section>
  )
}
