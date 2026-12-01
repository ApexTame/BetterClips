export function readStorage<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(`betterclips:${key}`)
    return value
      ? JSON.parse(value)
      : fallback
  }
  catch {
    return fallback
  }
}

export function writeStorage(key: string, value: unknown) {
  try {
    localStorage.setItem(`betterclips:${key}`, JSON.stringify(value))
  }
  catch {}
}
