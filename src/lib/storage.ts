import { createStore, get, set } from 'idb-keyval'
import { parseBackup, type RawState, type State } from './kakeibo'

export const KEY = 'kakeibo-v1'
const store = typeof indexedDB !== 'undefined' ? createStore('kakeibo', 'state') : null

export type SaveResult = 'idb' | 'local' | 'fail'

export async function loadState(): Promise<RawState | null> {
  if (store) {
    try {
      const t = await get<string>(KEY, store)
      const o = t ? parseBackup(t) : null
      if (o) return o
    } catch { /* IndexedDB nicht verfügbar → localStorage */ }
  }
  try {
    const t = localStorage.getItem(KEY)
    return t ? parseBackup(t) : null
  } catch { return null }
}

export async function saveState(S: State): Promise<SaveResult> {
  const t = JSON.stringify(S)
  let local = false
  try { localStorage.setItem(KEY, t); local = true } catch { /* voll oder gesperrt */ }
  if (store) {
    try { await set(KEY, t, store); return 'idb' } catch { /* fällt auf localStorage zurück */ }
  }
  return local ? 'local' : 'fail'
}

/** Bittet den Browser, die Daten nicht bei Speicherknappheit zu löschen. */
export async function requestPersist(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch { return false }
}
