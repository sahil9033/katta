import { Avatar as AuiAvatar } from './ui/avatar-clean'

interface AvatarProps {
  name?: string | null
  src?: string | null
  dept?: string | null
  large?: boolean
  alt?: string
}

export function Avatar({ name, src, dept, large, alt }: AvatarProps) {
  return (
    <AuiAvatar
      name={name ?? undefined}
      src={src ?? undefined}
      size={large ? 40 : 32}
      shape="circle"
      seed={(name ?? dept ?? undefined) || undefined}
      aria-label={alt ?? name ?? undefined}
    />
  )
}
