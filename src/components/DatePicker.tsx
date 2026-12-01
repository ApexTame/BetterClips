import type { Modifiers } from 'react-day-picker'
import type { DateRange } from '~/types'
import { differenceInCalendarDays, format } from 'date-fns'
import { CalendarDays, ChevronDown } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { DayPicker } from 'react-day-picker'
import { dateInput, firstClipDate, getDateRange } from '~/common/clips'
import Button from '~/components/ui/Button'

export default function DatePicker({ range, onChange }: {
  range: DateRange
  onChange: (range: DateRange) => void
}) {
  const id = useId()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const [today] = useState(() => new Date())
  const [month, setMonth] = useState(today)
  const [start, setStart] = useState<Date | null>(null)
  const [hoveredDay, setHoveredDay] = useState<Date | null>(null)
  const [open, setOpen] = useState(false)
  const preview = start && hoveredDay
    ? [start, hoveredDay].sort((a, b) => a.getTime() - b.getTime())
    : null
  const days = preview
    ? differenceInCalendarDays(preview[1], preview[0]) + 1
    : 0
  const selected = start
    ? { from: preview?.[0] || start, to: preview?.[1] }
    : {
        from: new Date(`${range.from}T00:00:00`),
        to: new Date(`${range.to}T00:00:00`),
      }
  const years = Array.from({ length: today.getFullYear() - 2015 }, (_, index) => String(today.getFullYear() - index))

  function position() {
    const button = triggerRef.current?.getBoundingClientRect()
    const panel = popoverRef.current
    if (!button || !panel)
      return
    const width = Math.min(444, innerWidth - 24)
    const height = panel.offsetHeight || 332
    panel.style.left = `${Math.max(12, Math.min(button.left + (button.width - width) / 2, innerWidth - width - 12))}px`
    panel.style.top = `${button.bottom + height + 8 < innerHeight - 12
      ? button.bottom + 8
      : Math.max(12, button.top - height - 8)}px`
  }

  useEffect(() => {
    if (!open)
      return
    position()
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
    }
  }, [open, month])

  function apply(value: DateRange) {
    setStart(null)
    setHoveredDay(null)
    onChange(value)
    popoverRef.current?.hidePopover()
  }

  function previewDay(day: Date, modifiers: Modifiers) {
    if (start)
      setHoveredDay(modifiers.disabled ? null : day)
  }

  return (
    <>
      <Button
        ref={triggerRef}
        className="date-trigger"
        popoverTarget={id}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={`${range.from} – ${range.to}`}
        onClick={() => {
          setStart(null)
          setHoveredDay(null)
          setMonth(range.label === 'All time'
            ? today
            : new Date(`${range.to}T00:00:00`))
          position()
        }}
      >
        <CalendarDays size={15} />
        {`${format(new Date(`${range.from}T00:00:00`), 'dd/MMM/yyyy')} ➟ ${format(new Date(`${range.to}T00:00:00`), 'dd/MMM/yyyy')}`}
        <ChevronDown size={13} />
      </Button>
      <div
        id={id}
        ref={popoverRef}
        popover="auto"
        className="date-popover"
        role="dialog"
        aria-label="Select clip dates"
        onToggle={(event) => {
          setOpen(event.newState === 'open')
          if (event.newState === 'open')
            position()
        }}
      >
        <div className="date-presets">
          {[
            'All time',
            'Last 30 days',
            ...years,
          ].map(label => (
            <button type="button" key={label} aria-pressed={range.label === label} onClick={() => apply(getDateRange(label))}>
              {label === 'All time'
                ? 'All Time'
                : label}
            </button>
          ))}
        </div>
        <div className="date-calendar" onMouseLeave={() => setHoveredDay(null)}>
          <DayPicker
            mode="range"
            month={month}
            onMonthChange={(month) => {
              setMonth(month)
              setHoveredDay(null)
            }}
            captionLayout="dropdown"
            navLayout="around"
            reverseYears
            startMonth={firstClipDate}
            endMonth={today}
            weekStartsOn={1}
            formatters={{
              formatWeekdayName: day => format(day, 'EEE'),
            }}
            selected={selected}
            disabled={{ before: firstClipDate, after: today }}
            onDayMouseEnter={previewDay}
            onDayFocus={previewDay}
            onSelect={(_range, day, modifiers) => {
              if (modifiers.disabled)
                return
              if (!start) {
                setStart(day)
                setHoveredDay(null)
                return
              }
              const [from, to] = [start, day].sort((a, b) => a.getTime() - b.getTime())
              apply({
                from: dateInput(from),
                to: dateInput(to),
                label: `${format(from, 'd MMM yy')} – ${format(to, 'd MMM yy')}`,
              })
            }}
          />
          <p className="date-hint" aria-live="polite">
            {preview
              ? `${format(preview[0], 'd MMM')} – ${format(preview[1], 'd MMM')} · ${days} ${days === 1
                ? 'day'
                : 'days'}`
              : start
                ? `${format(start, 'd MMM')} · choose an end date`
                : 'Choose a start and end date'}
          </p>
        </div>
      </div>
    </>
  )
}
