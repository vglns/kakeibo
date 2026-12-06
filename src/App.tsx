import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { addM, uid } from './lib/kakeibo'
import { cx, lab } from './lib/format'
import { sample } from './lib/sample'
import { app, commit, TODAY, useApp } from './store'
import { TabBar } from './components/Nav'
import { Backup } from './components/Backup'
import { Monat } from './views/Monat'
import { Wochen } from './views/Wochen'
import { Abschluss } from './views/Abschluss'
import { Auswertung } from './views/Auswertung'
import { Vermoegen } from './views/Vermoegen'
import { Funds } from './views/Funds'
import { Sicherung } from './views/Sicherung'
import { Cats } from './views/Auswertung'

function newMonth() {
  const { S, cur } = app
  const prev = Object.keys(S.months).filter(k => k < cur).sort().pop(), p = prev && S.months[prev]
  S.months[cur] = {
    income: p ? p.income.map(r => ({ ...r, id: uid() })) : [{ id: uid(), n: 'Gehalt', a: 0 }],
    fixed: p ? p.fixed.map(r => ({ ...r, id: uid() })) : [{ id: uid(), n: 'Miete', a: 0 }],
    goal: p ? p.goal : 0, log: [], note: '',
  }
  app.tab = 'monat'; commit()
}

function Empty() {
  const { S, cur } = app
  const prev = Object.keys(S.months).filter(k => k < cur).sort().pop()
  const none = !Object.keys(S.months).length && !S.funds.length
  return (
    <div className="card empty"><h2>{lab(cur)} ist noch leer</h2>
      <p>{prev ? `Einnahmen, Fixkosten und Zielsparsumme werden aus ${lab(prev)} übernommen – du kannst sie danach anpassen.`
        : 'Lege die Monatsseite an und trage deine festen Einnahmen und Ausgaben ein. Sinking Funds pflegst du im eigenen Reiter; ihre Monatsrate fließt automatisch in die Fixkosten.'}</p>
      <div className="acts"><button type="button" className="btn pri" onClick={newMonth}>Monatsseite anlegen</button>
        {none && <button type="button" className="btn" onClick={() => { app.demo = app.S; app.S = sample(TODAY.TK, TODAY.TD); app.cur = TODAY.TK; app.tab = 'monat'; commit(false) }}>Beispiel ansehen</button>}</div>
      {none && !app.demo && <div className="text-left max-w-xl mx-auto mt-8 pt-5 border-t border-line">
        <h3 className="text-[17px] mb-1.5">Schon eine Sicherung?</h3>
        <p className="text-sm! m-0! mb-3! max-w-none!">Eine kopierte Sicherung hier einfügen oder eine gesicherte .json-Datei einspielen.</p>
        <Backup compact /></div>}
    </div>
  )
}

function UpdatePrompt() {
  const { needRefresh: [need, setNeed], offlineReady: [ready, setReady], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (!reg) return
      // Nach Updates suchen: beim Öffnen bzw. Zurückholen der App (iOS startet PWAs selten neu),
      // sobald wieder eine Verbindung besteht und zusätzlich stündlich.
      // Ohne Verbindung schlägt die Prüfung still fehl; geladen wird nur die kleine Datei sw.js.
      const check = () => { if (navigator.onLine) reg.update().catch(() => { /* offline oder Server nicht erreichbar */ }) }
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
      window.addEventListener('online', check)
      window.addEventListener('pageshow', check)
      setInterval(check, 60 * 60 * 1000)
    },
  })
  useEffect(() => { if (ready) { const t = setTimeout(() => setReady(false), 4000); return () => clearTimeout(t) } }, [ready, setReady])
  if (!need && !ready) return null
  return <div className="toast update" role="status">
    <span>{need ? 'Neue Version' : 'App ist jetzt offline nutzbar.'}</span>
    {need && <><button type="button" onClick={() => updateServiceWorker(true)}>Aktualisieren</button><button type="button" onClick={() => setNeed(false)}>Später</button></>}
  </div>
}

export default function App() {
  useApp()
  useEffect(() => {
    const click = (e: MouseEvent) => { if (app.armed && !(e.target as Element).closest?.('[data-arm]')) { app.armed = null; commit(false) } }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && app.armed) { app.armed = null; commit(false) } }
    document.addEventListener('click', click, true); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('click', click, true); document.removeEventListener('keydown', key) }
  }, [])
  const { S, cur, tab, amode, demo, toast } = app
  const m = S.months[cur]
  const view = tab === 'sich' ? <Sicherung /> : tab === 'kats' ? <Cats /> : tab === 'funds' ? <Funds /> : tab === 'verm' ? <Vermoegen /> : tab === 'ausw' && amode === 'y' ? <Auswertung />
    : !m ? <Empty /> : tab === 'ausw' ? <Auswertung /> : tab === 'monat' ? <Monat /> : tab === 'wochen' ? <Wochen /> : <Abschluss />
  const nav = (n: number) => { app.cur = addM(app.cur, n); app.lastDay = null; commit(false) }
  return (<>
    <div className="wrap">
      <header className="top">
        <div className="brand"><div className="seal" aria-hidden="true">家</div><div><h1>Kakeibo</h1><p>Haushaltsbuch mit Sinking Funds und Wochenumschlägen</p></div></div>
        <div className="mnav">
          <button type="button" className="ib" aria-label="Vorheriger Monat" onClick={() => nav(-1)}>‹</button>
          <h2>{lab(cur)}</h2>
          <button type="button" className="ib" aria-label="Nächster Monat" onClick={() => nav(1)}>›</button>
        </div>
        <span className="st">{demo ? 'Beispielansicht' : app.status}</span>
      </header>
      {demo && <div className="banner"><span>Beispielansicht mit erfundenen Zahlen – nichts davon wird gespeichert.</span>
        <button type="button" className="btn" onClick={() => { app.S = app.demo!; app.demo = null; commit(false) }}>Beispiel beenden</button></div>}
      <main>{app.loaded ? view : null}</main>
      <p className="foot">Alle Beträge in Euro. Wochenbudgets werden auf volle 10 € aufgerundet; der Aufschlag geht vom Monatsrest ab. Ein Ausgleich (z. B. Kleingeld) erhöht den Rest der Woche. Alle Daten bleiben auf diesem Gerät.</p>
    </div>
    {toast && <div className="toast" key={toast.id} role="status"><span>{toast.msg}</span>
      {toast.undo && <button type="button" onClick={() => { const u = toast.undo!; app.toast = null; u() }}>Rückgängig</button>}</div>}
    <TabBar />
    <UpdatePrompt />
  </>)
}
