import type { PlatformFilter } from '~/types'

const options = [
  { value: 'all', label: 'Both' },
  { value: 'twitch', label: 'Twitch' },
  { value: 'kick', label: 'Kick' },
] as const

export default function PlatformSwitch({ value, onChange }: {
  value: PlatformFilter
  onChange: (value: PlatformFilter) => void
}) {
  return (
    <div className="platform-tabs" data-platform={value} role="group" aria-label="Platforms">
      {options.map(option => (
        <button
          type="button"
          key={option.value}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
