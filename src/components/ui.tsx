import { useEffect, useRef, useState, type InputHTMLAttributes } from 'react'
import { num, type State } from '../lib/kakeibo'
import { de, MN } from '../lib/format'
import { app, commit } from '../store'

/* ===== Kategorien ===== */
export const catI = (id?: string) => (id ? app.S.cats.findIndex(c => c.id === id) : -1)
export const catCol = (id?: string) => { const i = catI(id); return i >= 0 && i < 8 ? `var(--c${i + 1})` : 'var(--cx)' }
export const catName = (id?: string) => { const i = catI(id); return i >= 0 ? app.S.cats[i].n || 'Ohne Namen' : 'Ohne Kategorie' }
export const idxCol = (i: number) => (i < 8 ? `var(--c${i + 1})` : 'var(--cx)')

export function CatSelect({ value, onChange, required, id }: { value?: string; onChange: (v: string) => void; required?: boolean; id?: string }) {
  return (
    <select className="cat" id={id} required={required} value={value || ''} style={{ borderLeftColor: catCol(value) }}
      aria-label="Kategorie" onChange={e => onChange(e.target.value)}>
      <option value="">Kategorie…</option>
      {app.S.cats.map(c => <option key={c.id} value={c.id}>{c.n || 'Ohne Namen'}</option>)}
    </select>
  )
}

/* ===== Betragsfeld: Eingabe frei, beim Verlassen deutsch formatiert ===== */
type AmtProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & { value: number; onValue: (v: number) => void; keepZero?: boolean }
export function Amount({ value, onValue, className, keepZero, ...rest }: AmtProps) {
  const fmt = (v: number) => (v || keepZero ? de(v) : '')
  const [txt, setTxt] = useState(fmt(value))
  const focused = useRef(false)
  useEffect(() => { if (!focused.current) setTxt(fmt(value)) }, [value])
  return (
    <input {...rest} className={'amt ' + (className || '')} inputMode="decimal" placeholder={rest.placeholder ?? '0,00'} autoComplete="off"
      value={txt}
      onFocus={() => (focused.current = true)}
      onChange={e => { setTxt(e.target.value); onValue(num(e.target.value)) }}
      onBlur={e => { focused.current = false; setTxt(fmt(num(e.target.value))) }} />
  )
}

/* ===== Monat/Jahr-Auswahl ===== */
const yrs = Array.from({ length: 21 }, (_, i) => 2018 + i)
export function MonthSel({ m, y, optional, onChange }: { m: number | ''; y: number | ''; optional?: boolean; onChange: (m: number | '', y: number | '') => void }) {
  return (
    <span className="pair">
      <select aria-label="Monat" value={m} onChange={e => onChange(e.target.value ? +e.target.value : '', y)}>
        {optional && <option value="">offen</option>}
        {MN.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
      </select>
      <select aria-label="Jahr" value={y} onChange={e => onChange(m, e.target.value ? +e.target.value : '')}>
        {optional && <option value="">–</option>}
        {yrs.map(v => <option key={v} value={v}>{v}</option>)}
      </select>
    </span>
  )
}

/* ===== Zeilen verschieben: ziehen am Griff oder Pfeiltasten ===== */
type Listed = { id: string }
export function Handle<T extends Listed>({ list, item, group }: { list: T[]; item: T; group: string }) {
  const move = (to: number) => {
    const ix = list.indexOf(item)
    if (ix < 0 || to < 0 || to >= list.length || to === ix) return false
    list.splice(ix, 1); list.splice(to, 0, item); return true
  }
  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button > 0) return
    e.preventDefault()
    const row = e.currentTarget.closest('.row') as HTMLElement
    const box = row.parentElement!
    row.classList.add('drag'); document.body.classList.add('dragging')
    let moved = false
    const pm = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return
      ev.preventDefault()
      const rows = [...box.querySelectorAll<HTMLElement>(`.row[data-rl="${group}"]`)]
      for (const r of rows) {
        if (r.dataset.rid === item.id) continue
        const b = r.getBoundingClientRect()
        if (ev.clientY >= b.top && ev.clientY <= b.bottom) {
          const to = list.findIndex(x => x.id === r.dataset.rid)
          if (move(to)) { moved = true; commit(false) }
          break
        }
      }
    }
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return
      window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up)
      document.body.classList.remove('dragging')
      box.querySelector(`.row[data-rid="${CSS.escape(item.id)}"]`)?.classList.remove('drag')
      row.classList.remove('drag')
      if (moved) commit()
    }
    window.addEventListener('pointermove', pm, { passive: false })
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up)
  }
  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    e.preventDefault()
    const el = e.currentTarget
    if (move(list.indexOf(item) + (e.key === 'ArrowUp' ? -1 : 1))) { commit(); requestAnimationFrame(() => el.focus()) }
  }
  return <button type="button" className="hd" aria-label="Zeile verschieben (Pfeiltasten oder ziehen)" onPointerDown={onPointerDown} onKeyDown={onKeyDown}>⠿</button>
}

/* ===== Zwei-Klick-Löschen ("Wirklich …?") ===== */
export function arm(key: string) {
  if (app.armed !== key) { app.armed = key; commit(false); return false }
  app.armed = null
  return true
}

/* ===== Zur zuletzt angelegten Karte springen und deren erstes Feld fokussieren ===== */
export function jumpTo(selector: string) {
  const cards = document.querySelectorAll<HTMLElement>(selector)
  const card = cards[cards.length - 1]
  if (!card) return
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  card.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' })
  card.querySelector<HTMLInputElement>('.fhead input')?.focus({ preventScroll: true })
}

/* ===== Elementgröße für SVG-Diagramme ===== */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [s, setS] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setS({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, s] as const
}

export const curMonth = () => app.S.months[app.cur]
export type { State }
