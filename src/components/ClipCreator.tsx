import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import Button from '~/components/ui/Button'

export default function ClipCreator({ creator, login, onCopy }: {
  creator: string
  login?: string
  onCopy: (username: string) => Promise<boolean>
}) {
  const [copyCount, setCopyCount] = useState(0)
  const username = login || creator
  const label = login
    ? `Copy username ${login}`
    : `Copy creator name ${creator}`

  useEffect(() => {
    if (!copyCount)
      return
    const timeout = setTimeout(setCopyCount, 1500, 0)
    return () => clearTimeout(timeout)
  }, [copyCount])

  return (
    <span className="creator-credit">
      <span className="creator-credit-name">{`Clipped by ${creator || 'Unknown'}`}</span>
      {username && (
        <Button
          variant="icon"
          aria-label={label}
          title={label}
          onClick={async () => {
            if (await onCopy(username))
              setCopyCount(count => count + 1)
          }}
        >
          {copyCount
            ? <Check size={13} />
            : <Copy size={13} />}
        </Button>
      )}
    </span>
  )
}
