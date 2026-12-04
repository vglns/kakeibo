import { useSyncExternalStore } from 'react'
import { ensureState, today, type State } from './lib/kakeibo'
import { loadState, requestPersist, saveState } from './lib/storage'

export type Tab = 'monat' | 'wochen' | 'abschluss' | 'ausw' | 'verm' | 'funds'
type Toast = { msg: string; undo?: () => void; id: number }

const { TK } = today()

/**
 * Bewusst einfach: ein veränderlicher Zustand S, nach jeder Änderung commit().
 * React rendert über useSyncExternalStore neu, gespeichert wird 700 ms verzögert.
 */
export const app = {
  S: ensureState({ funds: [], months: {} }) as State,
  demo: null as State | null,
  cur: TK,
  tab: 'monat' as Tab,
  amode: 'm' as 'm' | 'y',
  armed: null as string | null,
  lastDay: null as number | null,
  lastCat: '',
  status: 'Lädt…',
  toast: null as Toast | null,
  loaded: false,
}

let version = 0
const subs = new Set<() => void>()
const emit = () => { version++; subs.forEach(f => f()) }
export const useApp = () => useSyncExternalStore(cb => { subs.add(cb); return () => subs.delete(cb) }, () => version)

let saveT: ReturnType<typeof setTimeout> | undefined
let saving = false

/** Nach jeder Änderung aufrufen; save=false für reine Ansichtswechsel. */
export function commit(save = true) {
  if (save && !app.demo && app.loaded) {
    app.status = 'Ungespeichert…'
    clearTimeout(saveT)
    saveT = setTimeout(flush, 700)
  }
  emit()
}

export async function flush() {
  if (saving) { saveT = setTimeout(flush, 500); return }
  saving = true
  const r = await saveState(app.S)
  saving = false
  app.status = r === 'idb' ? 'Gespeichert' : r === 'local' ? 'Gespeichert (localStorage)' : 'Speichern fehlgeschlagen'
  if (r === 'fail') saveT = setTimeout(flush, 5000)
  emit()
}

/** Ausstehende Änderungen sofort sichern, wenn die App in den Hintergrund geht (iOS beendet PWAs ohne Vorwarnung). */
export function flushNow() {
  if (app.status === 'Ungespeichert…') { clearTimeout(saveT); void flush() }
}

let toastT: ReturnType<typeof setTimeout> | undefined
export function toast(msg: string, undo?: () => void) {
  app.toast = { msg, undo, id: Date.now() }
  clearTimeout(toastT)
  toastT = setTimeout(() => { app.toast = null; emit() }, 6000)
  emit()
}

export async function init() {
  const o = await loadState()
  if (o) app.S = ensureState(o)
  app.loaded = true
  app.status = o ? 'Gespeichert' : 'Bereit'
  emit()
  void requestPersist()
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushNow() })
    window.addEventListener('pagehide', flushNow)
  }
}

export const TODAY = today()
