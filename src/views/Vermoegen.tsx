import { useEffect, useState } from 'react'
import { addM, calc, ensureState, restAcc, mk, mvVal, num, pk, r2, restMove, uid, type Account, type Move, type MoveType, type VermRow, vermRows } from '../lib/kakeibo'
import { cx, eur, lab, MN, sgn } from '../lib/format'
import { app, commit, toast, TODAY } from '../store'
import { Amount, arm, jumpTo, MonthSel, useSize } from '../components/ui'
import { bookRest } from './Abschluss'

const MT = { in: 'Einzahlung', out: 'Entnahme', int: 'Zinsen', rest: 'Restbudget' }

/** Farben: Gesamt in Indigo, Konten in gut unterscheidbaren Farben aus der Palette */
const ACC_COLS = ['var(--c3)', 'var(--c2)', 'var(--c7)']
type Series = { id: string; name: string; col: string; vals: (number | null)[]; main?: boolean }

function VermChart({ rows, startTot }: { rows: VermRow[]; startTot: number }) {
  const [ref, { w: W, h: H }] = useSize<HTMLDivElement>()
  const S = app.S
  const keys = [null as string | null, ...rows.map(r => r.k)]
  const first = S.accs.map(a => a.since).filter(Boolean).sort()[0]
  const series: Series[] = [{ id: 'tot', name: 'Gesamt', col: 'var(--ai)', main: true, vals: [startTot, ...rows.map(r => r.tot)] }]
  // Einzelne Konten nur, wenn es mehr als eines gibt (sonst deckt sich die Linie mit „Gesamt“) – höchstens drei
  if (S.accs.length > 1) S.accs.slice(0, 3).forEach((a, i) => series.push({
    id: a.id, name: a.n || 'Konto', col: ACC_COLS[i],
    vals: [a.since === first ? +a.open || 0 : null, ...rows.map(r => r.acc[a.id] ?? null)],
  }))
  let body = null
  if (W > 0) {
    const L = W < 520 ? 44 : 72, B = 24, T = 12, pw = W - L - 12, ph = H - B - T
    const vs = series.flatMap(s => s.vals.filter((v): v is number => v != null))
    let lo = Math.min(...vs), hi = Math.max(...vs)
    if (hi === lo) { hi += 100; lo = Math.max(0, lo - 100) }
    const span = hi - lo
    const st = [1, 2, 2.5, 5].map(f => f * 10 ** Math.floor(Math.log10(span / 3))).find(x => span / x <= 5) || 10 ** Math.ceil(Math.log10(span / 3))
    lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st
    const n = keys.length
    const X = (i: number) => L + (n === 1 ? pw / 2 : (i / (n - 1)) * pw), Y = (v: number) => T + ph - ((v - lo) / (hi - lo)) * ph
    const g = []
    for (let v = lo; v <= hi + 1e-6; v += st) g.push(<g key={'g' + v}><line x1={L} x2={W - 4} y1={Y(v)} y2={Y(v)} stroke="var(--rule)" />
      <text x={L - 8} y={Y(v) + 4} textAnchor="end">{W < 520 && Math.abs(v) >= 1000 ? (v / 1000).toLocaleString('de-DE') + 'k' : v.toLocaleString('de-DE') + (W < 520 ? '' : ' €')}</text></g>)
    const every = Math.max(1, Math.ceil(n / (W < 520 ? 5 : 10)))
    keys.forEach((k, i) => {
      if (i % every === 0 || i === n - 1) g.push(<text key={'x' + i} x={X(i)} y={H - 6} textAnchor="middle">
        {k ? MN[pk(k)[1] - 1].slice(0, 3) + (pk(k)[1] === 1 || i === 1 ? ' ' + String(pk(k)[0]).slice(2) : '') : 'Start'}</text>)
    })
    /** Linie mit Lücken, wo ein Konto noch nicht existiert */
    const pathOf = (vals: (number | null)[]) => {
      let d = '', pen = false
      vals.forEach((v, i) => { if (v == null) { pen = false; return } d += `${pen ? 'L' : 'M'}${X(i)},${Y(v)}`; pen = true })
      return d
    }
    const tot = series[0], li = n - 1
    // Gesamtlinie breit darunter, Konten schmal obendrauf – so bleiben auch deckungsgleiche Linien sichtbar
    const lines = [tot, ...series.slice(1)].map(s => {
      const d = pathOf(s.vals), last = s.vals[li]
      return <g key={s.id}>
        {s.main && <path d={`${d}L${X(li)},${T + ph}L${X(0)},${T + ph}Z`} fill={s.col} opacity=".1" />}
        <path d={d} fill="none" stroke={s.col} strokeWidth={s.main ? (series.length > 1 ? 5 : 2) : 2} strokeLinejoin="round" strokeLinecap="round" />
        {last != null && <circle cx={X(li)} cy={Y(last)} r={s.main ? 5 : 3.5} fill={s.col} stroke="var(--paper)" strokeWidth="2" />}
      </g>
    })
    body = <>{g}{lines}</>
  }
  return (<>
    {series.length > 1 && <div className="lkey vkey">{series.map(s => <span key={s.id}><i style={{ background: s.col, height: 4 }} />{s.name}</span>)}</div>}
    <div className="vfig" ref={ref}><svg role="img" aria-label={'Verlauf des Vermögens: ' + series.map(s => s.name).join(', ')}>{body}</svg></div>
  </>)
}

function MoveForm({ rows }: { rows: VermRow[] }) {
  const S = app.S, cur = app.cur
  const defK = cur <= (rows[rows.length - 1]?.k ?? '') ? cur : TODAY.TK
  const [acc, setAcc] = useState((S.accs.find(a => a.sav) || S.accs[0]).id)
  const [k, setK] = useState(defK)
  const [type, setType] = useState<MoveType>('int')
  const [v, setV] = useState('')
  const [t, setT] = useState('')
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const a = num(v)
    if (!a) { document.getElementById('mvv')?.focus(); return }
    S.moves.push({ id: uid(), acc: S.accs.some(x => x.id === acc) ? acc : S.accs[0].id, k, type, a: Math.abs(a), t: t.trim().slice(0, 80) })
    setV(''); setT(''); commit(); toast('Buchung eingetragen')
  }
  return (
    <form id="mvf" className="fr mvf" onSubmit={submit}>
      <label>Konto<select id="mva" value={acc} onChange={e => setAcc(e.target.value)}>{S.accs.map(a => <option key={a.id} value={a.id}>{a.n || 'Konto'}</option>)}</select></label>
      <label>Monat<select id="mvk" value={k} onChange={e => setK(e.target.value)}>{rows.map(r => <option key={r.k} value={r.k}>{MN[pk(r.k)[1] - 1].slice(0, 3)} {pk(r.k)[0]}</option>)}</select></label>
      <label>Art<select id="mvt" value={type} onChange={e => setType(e.target.value as MoveType)}><option value="int">Zinsen</option><option value="in">Einzahlung</option><option value="out">Entnahme</option></select></label>
      <label>Betrag<input id="mvv" inputMode="decimal" placeholder="0,00" required autoComplete="off" value={v} onChange={e => setV(e.target.value)} /></label>
      <label className="grow">Notiz<input id="mvn" placeholder="z. B. Zinsgutschrift" autoComplete="off" value={t} onChange={e => setT(e.target.value)} /></label>
      <button className="btn pri">Buchen</button></form>
  )
}

/** Fenster mit allen Buchungen: Monate eingeklappt, darin nach Konten sortiert */
function MovesSheet({ onClose }: { onClose: () => void }) {
  const S = app.S
  useEffect(() => {
    const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onClose() }
    document.addEventListener('keydown', key)
    const ov = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ov }
  }, [onClose])
  const months = [...new Set(S.moves.map(m => m.k))].sort().reverse()
  const remove = (mv: Move) => {
    const i = S.moves.indexOf(mv); if (i < 0) return
    S.moves.splice(i, 1); commit()
    toast('Buchung entfernt', () => { app.S.moves.splice(i, 0, mv); commit() })
  }
  const accOrder = (id: string) => { const i = S.accs.findIndex(a => a.id === id); return i < 0 ? 999 : i }
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="mvs-title" onClick={ev => ev.stopPropagation()}>
        <div className="modal-head"><span /><h2 id="mvs-title">Buchungen</h2>
          <button type="button" className="save" onClick={onClose}>Fertig</button></div>
        {!months.length && <p className="mute">Noch keine Buchungen eingetragen.</p>}
        <div className="mvs">{months.map(k => {
          const list = S.moves.filter(m => m.k === k)
          const sum = r2(list.reduce((s, m) => s + mvVal(m), 0))
          const accs = [...new Set(list.map(m => m.acc))].sort((a, b) => accOrder(a) - accOrder(b))
          return <details key={k} className="mvm">
            <summary><span className="nm">{lab(k)}</span><span className="mute">{list.length} {list.length === 1 ? 'Buchung' : 'Buchungen'}</span><b className={sum < 0 ? 'neg' : ''}>{sgn(sum)}</b></summary>
            {accs.map(id => <div key={id} className="mva">
              <h3>{S.accs.find(a => a.id === id)?.n || 'Konto'}</h3>
              {list.filter(m => m.acc === id).map(m => <div key={m.id} className="mvl">
                <span><span>{m.t || MT[m.type]}</span>{m.t && m.t !== MT[m.type] && <small>{MT[m.type]}</small>}</span>
                <b className={mvVal(m) < 0 ? 'neg' : ''}>{sgn(mvVal(m))}</b>
                <button type="button" className="x" aria-label={`Buchung „${m.t || MT[m.type]}“ löschen`} onClick={() => remove(m)}>×</button></div>)}
            </div>)}
          </details>
        })}</div>
      </div>
    </div>
  )
}

function AccCard({ a, bal }: { a: Account; bal: number | null }) {
  const S = app.S
  const [sy, sm] = pk(a.since)
  const del = () => {
    if (!arm('a' + a.id)) return
    const ix = S.accs.indexOf(a), mvs = S.moves.filter(m => m.acc === a.id)
    S.accs.splice(ix, 1); S.moves = S.moves.filter(m => m.acc !== a.id); ensureState(S); commit()
    toast(`Konto „${a.n || 'Konto'}“ entfernt`, () => {
      app.S.accs.splice(ix, 0, a); app.S.moves.push(...mvs)
      if (a.sav) app.S.accs.forEach(x => (x.sav = x === a))
      if (a.rst) app.S.accs.forEach(x => (x.rst = x === a))
      commit()
    })
  }
  return (
    <article className="card acc">
      <div className="fhead"><input value={a.n} placeholder="Kontoname" aria-label="Kontoname" onChange={e => { a.n = e.target.value.slice(0, 40); commit() }} /><span className="rate">{bal == null ? '–' : eur(bal)}</span></div>
      <div className="fg"><label>Anfangssaldo<Amount value={a.open} onValue={v => { a.open = v; commit() }} /></label>
        <label>Stand am Ende von<MonthSel m={sm} y={sy} onChange={(m, y) => { a.since = mk(+y, +m); commit() }} /></label></div>
      <label className="savl"><input type="radio" name="sav" checked={a.sav} onChange={() => { S.accs.forEach(x => (x.sav = x === a)); commit() }} /> Zielsparsumme geht auf dieses Konto</label>
      <label className="savl"><input type="radio" name="rst" checked={restAcc(S) === a} onChange={() => { S.accs.forEach(x => (x.rst = x === a)); commit() }} /> Restbudget geht auf dieses Konto</label>
      {S.accs.length > 1 && <div className="text-right mt-4"><button type="button" className="btn warn" data-arm onClick={del}>{app.armed === 'a' + a.id ? 'Wirklich entfernen?' : 'Konto entfernen'}</button></div>}
    </article>
  )
}

/** Salden der einzelnen Konten unter dem Gesamtsaldo (nur bei mehreren Konten) */
function AccBalances({ bal }: { bal: Record<string, number | null> }) {
  const accs = app.S.accs
  if (accs.length < 2) return null
  return <span className="vaccs">{accs.filter(a => bal[a.id] != null).map(a =>
    <span key={a.id}><span>{a.n || 'Konto'}</span><span>{eur(bal[a.id]!)}</span></span>)}</span>
}

export function Vermoegen() {
  const { S, cur } = app, TK = TODAY.TK
  const [showMoves, setShowMoves] = useState(false)
  const rows = vermRows(S, cur, TK), ref = rows.filter(r => r.k <= cur).pop() || null, ix = ref ? rows.indexOf(ref) : -1, prev = ix > 0 ? rows[ix - 1] : null
  const startTot = r2(S.accs.reduce((s, a) => s + (+a.open || 0), 0))
  const removeMove = (mv: Move) => {
    const i = S.moves.indexOf(mv); if (i < 0) return
    S.moves.splice(i, 1); commit()
    toast('Buchung entfernt', () => { app.S.moves.splice(i, 0, mv); commit() })
  }
  return (<>
    <section className="card"><div className="sumhead">
      <div><div className="mute">Vermögen Ende {lab(ref ? ref.k : cur)}</div><div className="big">{eur(ref ? ref.tot : startTot)}</div></div>
      {prev && ref && <div><div className="mute">zum Vormonat</div><div className={cx('big', ref.tot - prev.tot < 0 ? 'neg' : 'pos')}>{sgn(r2(ref.tot - prev.tot))}</div></div>}
      {ref && <div><div className="mute">seit Start</div><div className={cx('big', ref.tot - startTot < 0 ? 'neg' : 'pos')}>{sgn(r2(ref.tot - startTot))}</div></div>}</div>
      <VermChart rows={rows} startTot={startTot} />
      <p className="mute text-[13px] mt-1.5 mb-0">Ohne Sinking Funds. Die Zielsparsumme wird am Monatsanfang gebucht, sobald die Monatsseite existiert.</p></section>
    <section className="card mt-5"><h2 className="text-xl">Sonstige Buchung</h2><MoveForm key={S.accs.length + cur} rows={rows} />
      <button type="button" className="btn mvshow" onClick={() => setShowMoves(true)}>Buchungen anzeigen</button></section>
    {showMoves && <MovesSheet onClose={() => setShowMoves(false)} />}
    <section className="card mt-5"><div className="ahead"><h2 className="text-xl">Monatsbuchungen</h2></div>
      <div className="vlist"><div className="vr vh"><span>Monat</span><span>Zielsparsumme</span><span>Restbudget</span><span>Sonstiges</span><span>Saldo</span></div>
        {rows.slice(-6).reverse().map(r => {
          const m = S.months[r.k], rm = restMove(S, r.k)
          return <div key={r.k} className={cx('vr', r.k === cur && 'cur')}><span className="vm">{lab(r.k)}</span>
            <span className="vg"><small>Zielsparsumme</small>{r.goal ? '+' + eur(r.goal) : <span className="mute">–</span>}</span>
            <span className="vre"><small>Restbudget</small>{rm
              ? <span className="rin"><Amount keepZero value={rm.a} aria-label={`Restbudget ${lab(r.k)}`} onValue={v => { rm.a = v; commit() }} /><button type="button" className="x" aria-label="Buchung entfernen" onClick={() => removeMove(rm)}>×</button></span>
              : m && r.k <= TK ? <button type="button" className="link" onClick={() => bookRest(r.k)}>übernehmen ({eur(calc(S, r.k).rest)})</button> : <span className="mute">–</span>}</span>
            <span className="vo"><small>Sonstiges</small>{r.notes.length ? r.notes.map(n => <span key={n.id} className="mv"><span>{n.t || MT[n.type]}</span><b className={mvVal(n) < 0 ? 'neg' : ''}>{sgn(mvVal(n))}</b>
              <button type="button" className="x" aria-label="Buchung löschen" onClick={() => removeMove(n)}>×</button></span>) : <span className="mute">–</span>}</span>
            <span className="vs"><small>Saldo</small><b>{eur(r.tot)}</b><AccBalances bal={r.acc} /></span></div>
        })}
        {rows.length <= 6 && <div className="vr vstart"><span className="vm">Start</span><span /><span /><span /><span className="vs"><small>Anfangssaldo</small><b>{eur(startTot)}</b><AccBalances bal={Object.fromEntries(S.accs.map(a => [a.id, +a.open || 0]))} /></span></div>}</div></section>
    <div className="accs">{S.accs.map(a => <AccCard key={a.id} a={a} bal={ref ? ref.acc[a.id] : +a.open || 0} />)}</div>
    <div className="acts justify-start! mt-4"><button type="button" className="btn" onClick={() => {
      S.accs.push({ id: uid(), n: '', open: 0, since: addM(TK, -1), sav: false }); commit()
      requestAnimationFrame(() => jumpTo('.acc'))
    }}>+ Konto hinzufügen</button></div>
  </>)
}

