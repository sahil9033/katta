import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CalendarPlus,
  House,
  MessageSquare,
  Search,
  Settings,
  ShieldCheck,
  UserRound,
  UsersRound
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Sheet } from './Sheet'
import { TextField } from './ui/text-field-clean'

interface JumpItem {
  id: string
  label: string
  hint: string
  path: string
  icon: typeof House
  keywords: string
}

export function CommandPalette({
  open,
  onClose
}: {
  open: boolean
  onClose: () => void
}) {
  const { isModerator } = useAuth()
  const navigate = useNavigate()
  const [queryText, setQueryText] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) {
      setQueryText('')
      return
    }
    const id = window.setTimeout(() => inputRef.current?.focus(), 20)
    return () => window.clearTimeout(id)
  }, [open])

  const items = useMemo<JumpItem[]>(() => {
    const base: JumpItem[] = [
      { id: 'home', label: 'Home', hint: 'Photo feed and notifications', path: '/', icon: House, keywords: 'feed photos stories' },
      { id: 'talk', label: 'Talk', hint: 'Campus, department and friends', path: '/chats', icon: MessageSquare, keywords: 'chat doubts notes notices events' },
      { id: 'post', label: 'Post', hint: 'Share a photo, doubt, team or event', path: '/create', icon: CalendarPlus, keywords: 'create new compose' },
      { id: 'teams', label: 'Teams', hint: 'Open seats, people and my teams', path: '/teams', icon: UsersRound, keywords: 'find people bench' },
      { id: 'search', label: 'Search people & teams', hint: 'Filter by department, year, skill', path: '/find', icon: Search, keywords: 'find friends skills' },
      { id: 'me', label: 'Me', hint: 'Profile, photo grid and skills', path: '/me', icon: UserRound, keywords: 'profile account' },
      { id: 'settings', label: 'Settings', hint: 'Theme, notifications and privacy', path: '/settings', icon: Settings, keywords: 'theme dark light mute privacy' }
    ]
    if (isModerator) {
      base.push({
        id: 'mod',
        label: 'Moderation',
        hint: 'Pending events and flagged posts',
        path: '/moderation',
        icon: ShieldCheck,
        keywords: 'reports approve mute'
      })
    }
    return base
  }, [isModerator])

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    )
  }, [items, queryText])

  const go = (path: string) => {
    onClose()
    navigate(path)
  }

  return (
    <Sheet open={open} onClose={onClose} title="Quick jump">
      <div className="stack">
        <TextField
          ref={inputRef}
          id="cmd-jump"
          label="Jump to screen"
          placeholder="Type Home, Talk, Teams, Notes, Settings…"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && filtered[0]) {
              e.preventDefault()
              go(filtered[0].path)
            }
          }}
        />
        <div className="stack--1" role="listbox" aria-label="Destinations">
          {filtered.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                className="rail__item"
                style={{ width: '100%', justifyContent: 'space-between', padding: '10px 12px', minHeight: 44 }}
                onClick={() => go(item.path)}
              >
                <span className="row" style={{ gap: 10 }}>
                  <Icon size={18} aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                <span className="small">{item.hint}</span>
              </button>
            )
          })}
          {filtered.length === 0 ? (
            <p className="small" style={{ padding: '12px 4px' }}>
              No matching screen. Press Esc to close.
            </p>
          ) : null}
        </div>
      </div>
    </Sheet>
  )
}
