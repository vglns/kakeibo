import { useEffect, useRef, useState } from 'react'
import { cx } from '../lib/format'
import { app, commit, type Tab } from '../store'
import { BackupIcon, CalIcon, ChartIcon, CheckListIcon, CoinsIcon, MenuIcon, SafeIcon, TagIcon } from './icons'

export function goTab(t: Tab) {
  if (app.tab !== t) { app.tab = t; window.scrollTo(0, 0) }
  commit(false)
}

const MAIN: [Tab, string, JSX.Element][] = [
  ['monat', 'Monat', <CalIcon n="31" />],
  ['wochen', 'Wochen', <CalIcon n="7" />],
  ['verm', 'Vermögen', <CoinsIcon />],
  ['funds', 'Sinking Funds', <SafeIcon />],
]
const MENU: [Tab, string, JSX.Element][] = [
  ['abschluss', 'Abschluss', <CheckListIcon />],
  ['ausw', 'Auswertung', <ChartIcon />],
  ['kats', 'Kategorien', <TagIcon />],
  ['sich', 'Sicherung', <BackupIcon />],
]

/** Untere Leiste wie in nativen iPhone-Apps, Abschluss, Auswertung, Kategorien und Sicherung in der Seitenleiste */
export function TabBar() {
  const [open, setOpen] = useState(false)
  const inMenu = MENU.some(([t]) => t === app.tab)
  return (<>
    <nav className="tabbar" aria-label="Bereiche">
      <div className="tabbar-in" role="tablist">
        {MAIN.map(([t, n, ic]) => (
          <button key={t} type="button" role="tab" aria-selected={app.tab === t} onClick={() => goTab(t)}>
            {ic}<span>{n}</span>
          </button>
        ))}
        <button type="button" className={cx(inMenu && 'on')} aria-label="Menü" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
          <MenuIcon /><span>{inMenu ? MENU.find(([t]) => t === app.tab)![1] : 'Mehr'}</span>
        </button>
      </div>
    </nav>
    {open && <Drawer onClose={() => setOpen(false)} />}
  </>)
}

function Drawer({ onClose }: { onClose: () => void }) {
  const first = useRef<HTMLButtonElement>(null)
  const [closing, setClosing] = useState(false)
  const close = () => { setClosing(true); setTimeout(onClose, 180) }
  useEffect(() => {
    first.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', key)
    const ov = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ov }
  }, [])
  return (
    <div className={cx('drawer-bg', closing && 'closing')} onClick={close}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Weitere Bereiche" onClick={e => e.stopPropagation()}>
        <div className="drawer-head"><h2>Weitere Bereiche</h2><button type="button" className="x" aria-label="Seitenleiste schließen" onClick={close}>×</button></div>
        {MENU.map(([t, n, ic], i) => (
          <button key={t} ref={i === 0 ? first : undefined} type="button" className={cx('drawer-item', app.tab === t && 'on')}
            onClick={() => { goTab(t); close() }}>{ic}<span>{n}</span></button>
        ))}
      </aside>
    </div>
  )
}
