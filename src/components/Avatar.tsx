import { departmentById } from '../data/constants'

interface AvatarProps {
  name?: string | null
  src?: string | null
  dept?: string | null
  large?: boolean
  alt?: string
}

function initials(name?: string | null): string {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function Avatar({ name, src, dept, large, alt }: AvatarProps) {
  const color = departmentById(dept ?? undefined)?.cssVar ?? 'var(--ink)'
  const cls = large ? 'avatar avatar--lg' : 'avatar'

  if (src) {
    return <img className={cls} src={src} alt={alt ?? name ?? 'Avatar'} />
  }

  return (
    <span className={cls} style={{ background: color }} aria-label={alt ?? name ?? 'Avatar'}>
      {initials(name)}
    </span>
  )
}
