interface AvatarProps {
  name?: string | null
  src?: string | null
  large?: boolean
  alt?: string
}

/** Circular avatar — photo if available, else first initial. */
export function Avatar({ name, src, large, alt }: AvatarProps) {
  const initial = (name ?? '').trim().charAt(0).toUpperCase()
  const size = large ? '76px' : '32px'
  const fontSize = large ? '1.75rem' : '0.875rem'

  const base: React.CSSProperties = {
    width: size,
    height: size,
    minWidth: size,
    borderRadius: '50%',
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    fontSize,
    flexShrink: 0,
    background: src ? 'transparent' : 'var(--field)',
    color: 'var(--muted)',
    // Instagram-style gradient ring
    outline: '2px solid transparent',
    outlineOffset: '2px',
  }

  if (src) {
    return (
      <img
        style={{ ...base, objectFit: 'cover' }}
        src={src}
        alt={alt ?? `${name ?? 'Student'} photo`}
      />
    )
  }

  return (
    <span
      style={base}
      role="img"
      aria-label={alt ?? `${name ?? 'Student'}'s avatar`}
    >
      {initial || '?'}
    </span>
  )
}
