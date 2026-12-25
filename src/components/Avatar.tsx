interface AvatarProps {
  name?: string | null
  src?: string | null
  large?: boolean
  alt?: string
  ring?: boolean  // show Instagram gradient ring
}

/** Photo, or the person's first initial when there is no photo. */
export function Avatar({ name, src, large, alt, ring }: AvatarProps) {
  const initial = (name ?? '').trim().charAt(0).toUpperCase()
  const cls = ['avatar', large ? 'avatar--lg' : '', ring ? 'avatar--ring' : ''].filter(Boolean).join(' ')

  if (src) {
    return (
      <span
        className={cls}
        style={{ padding: ring ? 2 : 0 }}
        aria-label={alt}
        role="img"
      >
        <img
          src={src}
          alt={alt ?? `${name ?? 'Student'} photo`}
          style={{
            width: '100%',
            height: '100%',
            borderRadius: '999px',
            objectFit: 'cover',
            display: 'block',
            border: ring ? '2px solid var(--bg)' : 'none'
          }}
        />
      </span>
    )
  }

  return (
    <span className={cls} aria-hidden={alt ? undefined : true} role="img" aria-label={alt}>
      {initial || '?'}
    </span>
  )
}
