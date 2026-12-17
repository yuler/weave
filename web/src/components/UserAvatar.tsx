import { useState, useEffect } from 'react'
import { resolveAvatarUrl } from '../api'

interface UserAvatarProps {
  user: {
    name: string
    avatar?: string
    color?: string
  }
  className?: string
}

export function UserAvatar({ user, className = '' }: UserAvatarProps) {
  const [imgError, setImgError] = useState(false)
  const avatarUrl = resolveAvatarUrl(user.avatar)

  useEffect(() => {
    setImgError(false)
  }, [avatarUrl])

  if (avatarUrl && !imgError) {
    return (
      <img
        src={avatarUrl}
        alt=""
        onError={() => setImgError(true)}
        className={`rounded-full bg-slate-100 object-cover ${className}`}
      />
    )
  }

  return (
    <span
      className={`rounded-full inline-flex items-center justify-center text-white font-medium leading-none select-none ${className}`}
      style={{ backgroundColor: user.color || '#6366f1' }}
      aria-hidden
    >
      {(user.name || '?').slice(0, 1)}
    </span>
  )
}
