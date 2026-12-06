import { useEffect, useRef, useState } from 'react'
import { calc, daysIn, num, pk, uid, type Entry } from '../lib/kakeibo'
import { cx, de, eur, sgn, wd } from '../lib/format'
import { app, commit, toast, TODAY } from '../store'
import { CatSelect, catCol } from '../components/ui'
import { PenIcon } from '../components/icons'

type Kind = 'log' | 'ausgl'
const listOf = (k: string, kind: Kind) => {
  const m = app.S.months[k]
  if (kind === 'ausgl') return (m.ausgl ||= [])
  return m.log
}

function AddForm({ n }: { n: number }) {
  const { cur } = app, mo = pk(cur)[1]
  const sel = app.lastDay && app.lastDay <= n ? app.lastDay : cur === TODAY.TK ? TODAY.TD : 1
  const [kind, setKind] = useState<Kind>('log')
  const [d, setD] = useState(sel)
  const [a, setA] = useState('')
  const [c, setC] = useState(app.lastCat)
  const [t, setT] = useState('')
  const aRef = useRef<HTMLInputElement>(null)
  const isA = kind === 'ausgl'
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const v = Math.abs(num(a))
    if (!v) { aRef.current?.focus(); return }
    if (!isA && !c) { document.getElementById('fc')?.focus(); return }
    app.lastDay = d
    if (isA) listOf(cur, 'ausgl').push({ id: uid(), d, a: v, t: t.trim().slice(0, 80) })
    else { app.lastCat = c; listOf(cur, 'log').push({ id: uid(), d, a: v, c, t: t.trim().slice(0, 80) }) }
    setA(''); setT(''); commit(); aRef.current?.focus()
    if (isA) toast(`Ausgleich ${eur(v)} gebucht`)
  }
  return (
    <form className="card addf" id="addf" onSubmit={submit}>
      <div className="ahead mb-2.5"><h2 className="m-0!">{isA ? 'Ausgleich buchen' : 'Ausgabe erfassen'}</h2>
        <div className="seg-toggle" role="group" aria-label="Art der Buchung">
          <button type="button" aria-pressed={!isA} onClick={() => setKind('log')}>Ausgabe</button>
          <button type="button" aria-pressed={isA} onClick={() => setKind('ausgl')}>Ausgleich</button></div></div>
      {isA && <p className="mute text-[13px] mt-0 mb-2.5">Zusätzliches Geld, zum Beispiel Kleingeld aus dem Geldbeutel. Es erhöht den Rest der Woche und zählt nicht als Ausgabe.</p>}
      <div className={cx('fr', isA && 'nocat')}>
      <label>Tag<select id="fd" value={d} onChange={e => setD(+e.target.value)}>
        {Array.from({ length: n }, (_, i) => i + 1).map(x => <option key={x} value={x}>{wd(cur, x)} {x}.{mo}.</option>)}</select></label>
      <label>Betrag<input id="fa" ref={aRef} inputMode="decimal" placeholder="0,00" required autoComplete="off" value={a} onChange={e => setA(e.target.value)} /></label>
      {!isA && <label className="grow">Kategorie<CatSelect id="fc" required value={c} onChange={setC} /></label>}
      <label className="grow">Notiz<input id="fn" placeholder={isA ? 'z. B. Kleingeld' : 'z. B. Wocheneinkauf'} autoComplete="off" value={t} onChange={e => setT(e.target.value)} /></label>
      <button className="btn pri">{isA ? 'Buchen' : 'Eintragen'}</button></div></form>
  )
}

/** Fenster zum Bearbeiten einer Ausgabe oder eines Ausgleichs: oben Abbrechen / Speichern, unten Löschen */
function EditEntry({ e, k, kind, onClose }: { e: Entry; k: string; kind: Kind; onClose: () => void }) {
  const n = daysIn(k), mo = pk(k)[1], isA = kind === 'ausgl', what = isA ? 'Ausgleich' : 'Ausgabe'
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
    const v = Math.abs(num(a))
    if (!v) { setErr('Bitte einen Betrag eingeben.'); aRef.current?.focus(); return }
    e.d = d; e.a = v; e.t = t.trim().slice(0, 80)
    if (!isA) { e.c = c; app.lastCat = c || app.lastCat }
    commit(); onClose(); toast(`${what} gespeichert`)
  }
  const del = () => {
    const list = listOf(k, kind), ix = list.indexOf(e)
    if (ix >= 0) list.splice(ix, 1)
    commit(); onClose()
    toast(`${what} ${eur(e.a)} gelöscht`, () => { listOf(k, kind).splice(ix, 0, e); commit() })
  }
  return (
    <div className="modal-bg" onClick={onClose}>
      <form className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-title" onClick={ev => ev.stopPropagation()} onSubmit={ev => { ev.preventDefault(); save() }}>
        <div className="modal-head">
          <button type="button" className="cancel" onClick={onClose}>Abbrechen</button>
          <h2 id="edit-title">{what} bearbeiten</h2>
          <button type="submit" className="save">Speichern</button>
        </div>
        <label>Tag<select value={d} onChange={ev => setD(+ev.target.value)}>
          {Array.from({ length: n }, (_, i) => i + 1).map(x => <option key={x} value={x}>{wd(k, x)} {x}.{mo}.</option>)}</select></label>
        <label>Betrag<input ref={aRef} inputMode="decimal" placeholder="0,00" autoComplete="off" value={a} onChange={ev => { setA(ev.target.value); setErr('') }} /></label>
        {err && <p className="neg text-[13px] mt-1.5 mb-0">{err}</p>}
        {!isA && <label>Kategorie<CatSelect value={c} onChange={setC} /></label>}
        <label>Notiz<input placeholder={isA ? 'z. B. Kleingeld' : 'z. B. Wocheneinkauf'} autoComplete="off" value={t} onChange={ev => setT(ev.target.value)} /></label>
        <button type="button" className="btn del" onClick={del}>{what} löschen</button>
      </form>
    </div>
  )
}

export function Wochen() {
  const [edit, setEdit] = useState<{ id: string; kind: Kind } | null>(null)
  const { S, cur } = app, m = S.months[cur], c = calc(S, cur), n = c.n, ci = cur === TODAY.TK ? TODAY.TD : -1, mo = pk(cur)[1]
  type Item = { e: Entry; kind: Kind }
  const byDay: Record<number, Item[]> = {}
  ;(m.log || []).forEach(e => (byDay[e.d] = byDay[e.d] || []).push({ e, kind: 'log' }))
  ;(m.ausgl || []).forEach(e => (byDay[e.d] = byDay[e.d] || []).push({ e, kind: 'ausgl' }))
  const editing = edit ? listOf(cur, edit.kind).find(e => e.id === edit.id) : undefined
  const anyAusgl = c.ausgl > 0
  return (<>
    <AddForm key={cur} n={n} />
    <div className="weeks">{c.weeks.map((w, i) => {
      const now = ci >= w.s && ci <= w.e, base = w.avail + w.ausgl
      const p = base > 0 ? Math.min(100, (w.spent / base) * 100) : w.spent > 0 ? 100 : 0
      const days = []
      for (let d = w.s; d <= w.e; d++) {
        const es = byDay[d] || [], sum = c.spentDay[d], multi = es.length > 1
        days.push(<li key={d} className={d === ci ? 'today' : ''}><span className="dn">{wd(cur, d)} {d}.</span>
          <span className="ents">{es.map(({ e, kind }) => {
            const isA = kind === 'ausgl', name = isA ? e.t || 'Ausgleich' : e.t || 'Ausgabe'
            return <span key={e.id} className={cx('ent', isA && 'ausgl')}>
              {isA ? <i className="plus" aria-hidden="true">+</i> : <i className="dot" style={{ background: catCol(e.c) }} />}
              <span>{name + (isA ? ' · +' + eur(e.a) : multi ? ' · ' + eur(e.a) : '')}</span>
              <button type="button" className="edit" aria-label={`${isA ? 'Ausgleich' : 'Ausgabe'} „${e.t || (isA ? 'Ausgleich' : 'Ausgabe')}“ bearbeiten`} onClick={() => setEdit({ id: e.id, kind })}><PenIcon /></button></span>
          })}</span>
          <span className={cx('ds', sum > c.day && 'neg')}>{sum ? eur(sum) : '–'}</span></li>)
      }
      return <article key={i} className={cx('card wk', now && 'now')}>
        <header><h3>Woche {i + 1}</h3><span className="mute">{w.s === w.e ? '' : w.s + '.–'}{w.e}.{mo}.</span></header>
        <dl className="kv"><dt>Wochenbudget{w.up > 0 && <small className="upn"> aufgerundet</small>}</dt><dd>{eur(w.budget)}</dd>
          {i ? <><dt>Übertrag</dt><dd className={w.carryIn < 0 ? 'neg' : ''}>{sgn(w.carryIn)}</dd></> : <><dt className="ph" aria-hidden="true">–</dt><dd className="ph" aria-hidden="true">–</dd></>}
          <dt className="b">Verfügbar</dt><dd>{eur(w.avail)}</dd><dt>Ausgegeben</dt><dd>{w.spent ? '−' + eur(w.spent) : eur(0)}</dd>
          {anyAusgl && <><dt>Ausgleich</dt><dd className={w.ausgl ? 'pos' : 'mute'}>{w.ausgl ? '+' + eur(w.ausgl) : '–'}</dd></>}
          <dt className="b">Rest</dt><dd className={w.rest < 0 ? 'neg' : 'pos'}>{eur(w.rest)}</dd></dl>
        <div className="meter"><i className={w.rest < 0 ? 'over' : ''} style={{ width: p + '%' }} /></div>
        <ul className="days">{days}</ul></article>
    })}</div>
    {editing && edit && <EditEntry e={editing} k={cur} kind={edit.kind} onClose={() => setEdit(null)} />}
  </>)
}
