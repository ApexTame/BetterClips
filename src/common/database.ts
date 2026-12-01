export async function databaseSetting(storeName: 'player' | 'settings', key: string, value?: unknown): Promise<unknown> {
  let database: IDBDatabase | undefined
  try {
    database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('betterclips', 2)
      request.onupgradeneeded = () => {
        for (const store of ['player', 'settings']) {
          if (!request.result.objectStoreNames.contains(store))
            request.result.createObjectStore(store)
        }
      }
      request.onsuccess = () => {
        request.result.onversionchange = () => request.result.close()
        resolve(request.result)
      }
      request.onerror = () => reject(request.error)
    })
    const connection = database
    return await new Promise((resolve) => {
      const transaction = connection.transaction(storeName, value === undefined
        ? 'readonly'
        : 'readwrite')
      const store = transaction.objectStore(storeName)
      const request = value === undefined
        ? store.get(key)
        : store.put(value, key)
      transaction.oncomplete = () => resolve(value === undefined
        ? request.result
        : value)
      transaction.onabort = transaction.onerror = () => resolve(undefined)
    })
  }
  catch {
    return undefined
  }
  finally {
    database?.close()
  }
}
