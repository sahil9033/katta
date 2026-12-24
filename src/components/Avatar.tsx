interface AvatarProps {
  name?: string | null
  src?: string | null
  large?: boolean
  alt?: string
}

/** Photo, or the person's first initial when there is no photo. */
export function Avatar({ name, src, large, alt }: AvatarProps) {
  const initial = (name ?? '').trim().charAt(0).toUpperCase()
  const cls = `avatar${large ? ' avatar--lg' : ''}`
  if (src) {
    return <img className={cls} src={src} alt={alt ?? `${name ?? 'Student'} photo`} />
  }
  return (
    <span className={cls} aria-hidden={alt ? undefined : true} role="img" aria-label={alt}>
      {initial || '?'}
    </span>
  )
}
