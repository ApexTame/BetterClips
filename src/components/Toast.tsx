import { X } from 'lucide-react'
import { useEffect } from 'react'
import Button from '~/components/ui/Button'

export default function Toast({ message, onDismiss }: {
  message: string
  onDismiss: () => void
}) {
  useEffect(() => {
    if (!message)
      return
    const timer = setTimeout(onDismiss, 4000)
    return () => clearTimeout(timer)
  }, [message, onDismiss])

  if (!message)
    return null
  return (
    <div className="toast" role="status">
      {message}
      <Button variant="icon" aria-label="Dismiss message" onClick={onDismiss}>
        <X size={14} />
      </Button>
    </div>
  )
}
