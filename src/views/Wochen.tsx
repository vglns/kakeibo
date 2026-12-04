import { useEffect, useRef, useState } from 'react'
import { calc, daysIn, num, pk, uid, type Entry } from '../lib/kakeibo'
import { cx, de, eur, sgn, wd } from '../lib/format'
import { app, commit, toast, TODAY } from '../store'
import { CatSelect, catCol } from '../components/ui'
import { PenIcon } from '../components/icons'

function AddForm({ n }: { n: number }) {
  const { cur } = app, mo = pk(cur)[1]
  const sel = app.lastDay && app.lastDay <= n ? app.lastDay : cur === TODAY.TK ? TODAY.TD : 1
  const [d, setD] = useState(sel)
  const [a, setA] = useState('')
  const [c, setC] = useState(app.lastCat)
  const [t, setT] = useState('')
  const aRef = useRef<HTMLInputElement>(null)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const v = num(a)
    if (!v) { aRef.current?.focus(); return }
    if (!c) { document.getElementById('fc')?.focus(); return }
    app.lastDay = d; app.lastCat = c
    app.S.months[cur].log.push({ id: uid(), d, a: v, c, t: t.trim().slice(0, 80) })
    setA(''); setT(''); commit(); aRef.current?.focus()
  }
  return (
    <form className="card addf" id="addf" onSubmit={submit}><h2>Ausgabe erfassen</h2><div className="fr">
      <label>Tag<select id="fd" value={d} onChange={e => setD(+e.target.value)}>
        {Array.from({ length: n }, (_, i) => i + 1).map(x => <option key={x} value={x}>{wd(cur, x)} {x}.{mo}.</option>)}</select></label>
      <label>Betrag<input id="fa" ref={aRef} inputMode="decimal" placeholder="0,00" required autoComplete="off" value={a} onChange={e => setA(e.target.value)} /></label>
      <label className="grow">Kategorie<CatSelect id="fc" required value={c} onChange={setC} /></label>
      <label className="grow">Notiz<input id="fn" placeholder="z. B. Wocheneinkauf" autoComplete="off" value={t} onChange={e => setT(e.target.value)} /></label>
      <button className="btn pri">Eintragen</button></div></form>
  )
}

/** Fenster zum Bearbeiten einer Ausgabe: oben Abbrechen / Speichern, unten Löschen */
function EditEntry({ e, k, onClose }: { e: Entry; k: string; onClose: () => void }) {
  const n = daysIn(k), mo = pk(k)[1]
  const [d, setD] = useState(e.d)
  const [a, setA] = useState(de(e.a))
  const [c, setC] = useState(e.c || '')
  const [t, setT] = useState(e.t || '')
  const [err, setErr] = useState('')
  const aRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onClose() }
    document.addEventListener('keydown', key)
    const ov = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ov }
  }, [onClose])
  const save = () => {
    const v = num(a)
    if (!v) { setErr('Bitte einen Betrag eingeben.'); aRef.current?.focus(); return }
    e.d = d; e.a = v; e.c = c; e.t = t.trim().slice(0, 80)
    app.lastCat = c || app.lastCat
    commit(); onClose(); toast('Ausgabe gespeichert')
  }
  const del = () => {
    const log = app.S.months[k].log, ix = log.indexOf(e)
    if (ix >= 0) log.splice(ix, 1)
    commit(); onClose()
    toast(`Ausgabe ${eur(e.a)} gelöscht`, () => { app.S.months[k].log.splice(ix, 0, e); commit() })
  }
  return (
    <div className="modal-bg" onClick={onClose}>
      <form className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-title" onClick={ev => ev.stopPropagation()} onSubmit={ev => { ev.preventDefault(); save() }}>
        <div className="modal-head">
          <button type="button" className="cancel" onClick={onClose}>Abbrechen</button>
          <h2 id="edit-title">Ausgabe bearbeiten</h2>
          <button type="submit" className="save">Speichern</button>
        </div>
        <label>Tag<select value={d} onChange={ev => setD(+ev.target.value)}>
          {Array.from({ length: n }, (_, i) => i + 1).map(x => <option key={x} value={x}>{wd(k, x)} {x}.{mo}.</option>)}</select></label>
        <label>Betrag<input ref={aRef} inputMode="decimal" placeholder="0,00" autoComplete="off" value={a} onChange={ev => { setA(ev.target.value); setErr('') }} /></label>
        {err && <p className="neg text-[13px] mt-1.5 mb-0">{err}</p>}
        <label>Kategorie<CatSelect value={c} onChange={setC} /></label>
        <label>Notiz<input placeholder="z. B. Wocheneinkauf" autoComplete="off" value={t} onChange={ev => setT(ev.target.value)} /></label>
        <button type="button" className="btn del" onClick={del}>Ausgabe löschen</button>
      </form>
    </div>
  )
}

export function Wochen() {
  const [editId, setEditId] = useState<string | null>(null)
  const { S, cur } = app, m = S.months[cur], c = calc(S, cur), n = c.n, ci = cur === TODAY.TK ? TODAY.TD : -1, mo = pk(cur)[1]
  const byDay: Record<number, Entry[]> = {}
  ;(m.log || []).forEach(e => (byDay[e.d] = byDay[e.d] || []).push(e))
  const editing = editId ? m.log.find(e => e.id === editId) : undefined
  return (<>
    <AddForm key={cur} n={n} />
    <div className="weeks">{c.weeks.map((w, i) => {
      const now = ci >= w.s && ci <= w.e, p = w.avail > 0 ? Math.min(100, (w.spent / w.avail) * 100) : w.spent > 0 ? 100 : 0
      const days = []
      for (let d = w.s; d <= w.e; d++) {
        const es = byDay[d] || [], sum = c.spentDay[d]
        days.push(<li key={d} className={d === ci ? 'today' : ''}><span className="dn">{wd(cur, d)} {d}.</span>
          <span className="ents">{es.map(e => <span key={e.id} className="ent"><i className="dot" style={{ background: catCol(e.c) }} />
            <span>{(e.t || 'Ausgabe') + (es.length > 1 ? ' · ' + eur(e.a) : '')}</span>
            <button type="button" className="edit" aria-label={`Ausgabe „${e.t || 'Ausgabe'}“ bearbeiten`} onClick={() => setEditId(e.id)}><PenIcon /></button></span>)}</span>
          <span className={cx('ds', sum > c.day && 'neg')}>{sum ? eur(sum) : '–'}</span></li>)
      }
      return <article key={i} className={cx('card wk', now && 'now')}>
        <header><h3>Woche {i + 1}</h3><span className="mute">{w.s === w.e ? '' : w.s + '.–'}{w.e}.{mo}.</span></header>
        <dl className="kv"><dt>Wochenbudget</dt><dd>{eur(w.budget)}</dd>
          {i ? <><dt>Übertrag</dt><dd className={w.carryIn < 0 ? 'neg' : ''}>{sgn(w.carryIn)}</dd></> : <><dt className="ph" aria-hidden="true">–</dt><dd className="ph" aria-hidden="true">–</dd></>}
          <dt className="b">Verfügbar</dt><dd>{eur(w.avail)}</dd><dt>Ausgegeben</dt><dd>{w.spent ? '−' + eur(w.spent) : eur(0)}</dd>
          <dt className="b">Rest</dt><dd className={w.rest < 0 ? 'neg' : 'pos'}>{eur(w.rest)}</dd></dl>
        <div className="meter"><i className={w.rest < 0 ? 'over' : ''} style={{ width: p + '%' }} /></div>
        <ul className="days">{days}</ul></article>
    })}</div>
    {editing && <EditEntry e={editing} k={cur} onClose={() => setEditId(null)} />}
  </>)
}
