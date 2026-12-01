import { useCallback, useEffect, useRef, useState } from 'react'
import { databaseSetting } from '~/common/database'

const usernamePattern = /^[\w-]{1,40}$/

export function useKickNames() {
  const [names, setNames] = useState(() => new Map<string, string>())
  const [ready, setReady] = useState(false)
  const namesRef = useRef(names)
  const writesRef = useRef<Promise<unknown>>(Promise.resolve())

  useEffect(() => {
    let disposed = false
    void databaseSetting('settings', 'kick-names').then((value) => {
      if (disposed)
        return
      const saved = new Map<string, string>()
      if (value instanceof Map) {
        for (const [channel, name] of value) {
          if (typeof channel === 'string' && usernamePattern.test(channel)
            && typeof name === 'string' && usernamePattern.test(name)) {
            saved.set(channel.toLowerCase(), name)
          }
        }
      }
      namesRef.current = saved
      setNames(saved)
      setReady(true)
    })
    return () => {
      disposed = true
    }
  }, [])

  const save = useCallback(async (channel: string, name: string) => {
    const key = channel.toLowerCase()
    if (!usernamePattern.test(key) || (name && !usernamePattern.test(name)))
      return false
    const next = new Map(namesRef.current)
    if (name)
      next.set(key, name)
    else next.delete(key)
    namesRef.current = next
    setNames(next)
    writesRef.current = writesRef.current.then(() => databaseSetting('settings', 'kick-names', next))
    return await writesRef.current !== undefined
  }, [])

  return { names, ready, save }
}
