/** Opens a database whose object stores are keyed by `id`, or by `at` for time-ordered records. */
export function openDatabase(
  name: string,
  stores: Readonly<Record<string, 'id' | 'at'>>,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    request.onupgradeneeded = () => {
      for (const [store, keyPath] of Object.entries(stores)) {
        request.result.createObjectStore(store, { keyPath })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error(`Database ${name} is blocked by another tab`))
  })
}

export function readAll<T>(db: IDBDatabase, store: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const request = db.transaction(store).objectStore(store).getAll()
    request.onsuccess = () => resolve(request.result as T[])
    request.onerror = () => reject(request.error)
  })
}

export function readLast<T>(db: IDBDatabase, store: string): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const request = db.transaction(store).objectStore(store).openCursor(null, 'prev')
    request.onsuccess = () => resolve((request.result?.value as T | undefined) ?? null)
    request.onerror = () => reject(request.error)
  })
}

/** Runs all writes in one transaction, so a reader never sees half a change. */
export function write(
  db: IDBDatabase,
  stores: string[],
  work: (store: (name: string) => IDBObjectStore) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
    work((name) => tx.objectStore(name))
  })
}
