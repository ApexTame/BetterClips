import { useEffect, useState } from 'react'

export default function SearchProgress({ active, label, progress, complete = true }: {
  active: boolean
  label: string
  progress?: number
  complete?: boolean
}) {
  const [value, setValue] = useState(0)
  const [visible, setVisible] = useState(active)

  useEffect(() => {
    if (active) {
      const frame = requestAnimationFrame(() => {
        setVisible(true)
        setValue((current) => {
          const start = current === 100 || progress === 0
            ? 0
            : current
          return progress === undefined
            ? start
            : Math.max(start, Math.min(99, progress))
        })
      })
      // Cursor-based APIs do not report a total, so reserve 100% for completion.
      const timer = progress === undefined
        ? setInterval(() => {
            setValue(current => Math.min(95, current + (95 - current) * 0.08))
          }, 180)
        : undefined
      return () => {
        cancelAnimationFrame(frame)
        clearInterval(timer)
      }
    }
    if (!complete) {
      const hide = setTimeout(setVisible, 0, false)
      return () => clearTimeout(hide)
    }
    const completeTimer = setTimeout(setValue, 40, 100)
    const hide = setTimeout(setVisible, 700, false)
    return () => {
      clearTimeout(completeTimer)
      clearTimeout(hide)
    }
  }, [active, progress, complete])

  if (!visible)
    return null
  const percent = Math.round(value)
  return (
    <div
      className="search-progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={percent === 100
        ? 'Finished'
        : `Estimated ${percent}%`}
      title={percent === 100
        ? 'Finished'
        : 'Estimated progress'}
    >
      <div className="search-progress-label">
        <span>
          {percent === 100
            ? 'Finished'
            : label}
        </span>
        <span>{`${percent}%`}</span>
      </div>
      <div className="search-progress-track">
        <div
          className="search-progress-fill"
          style={{
            transform: `scaleX(${value / 100})`,
            transition: value === 0
              ? 'none'
              : undefined,
          }}
        />
      </div>
    </div>
  )
}
