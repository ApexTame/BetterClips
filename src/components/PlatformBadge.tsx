import type { Platform } from '~/types'
import { siKick, siTwitch } from 'simple-icons'

export default function PlatformBadge({
  platform,
  iconOnly = false,
}: {
  platform: Platform
  iconOnly?: boolean
}) {
  const icon = platform === 'twitch'
    ? siTwitch
    : siKick
  return (
    <span
      className={`platform ${platform}`}
      title={icon.title}
      aria-label={iconOnly ? icon.title : undefined}
      role={iconOnly ? 'img' : undefined}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d={icon.path} />
      </svg>
      {!iconOnly && icon.title}
    </span>
  )
}
