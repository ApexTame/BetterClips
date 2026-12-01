export async function request<T>(url: string, signal?: AbortSignal): Promise<T> {
  const timeout = AbortSignal.timeout(15_000)
  const response = await fetch(url, {
    signal: signal
      ? AbortSignal.any([signal, timeout])
      : timeout,
  })
  if (!response.ok)
    throw new Error(`Request failed (${response.status}). Try again shortly.`)
  return response.json()
}
