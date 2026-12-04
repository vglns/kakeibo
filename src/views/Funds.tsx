import { addM, fundBase, fundInfo, mk, pk, r2, sfTotal, uid, type Fund } from '../lib/kakeibo'
import { eur, lab, MN } from '../lib/format'
import { app, commit, toast } from '../store'
import { Amount, arm, CatSelect, jumpTo, MonthSel } from '../components/ui'
import { goTab } from '../components/Nav'

const PRE: [number, string][] = [[3, 'vierteljährlich'], [6, 'halbjährlich'], [12, 'jährlich'], [24, 'alle 2 Jahre'], [36, 'alle 3 Jahre'], [48, 'alle 4 Jahre'], [60, 'alle 5 Jahre']]
const isCu = (f: Fund) => !!f.custom || !PRE.some(p => p[0] === (+f.interval || 12))

function FundCard({ f }: { f: Fund }) {
  const { S, cur } = app, i = fundInfo(f, cur), n = +f.interval || 12, cu = isCu(f)
  const set = () => commit()
  let stat = '', plan = null
  if (i.state === 'before') stat = `Beginnt im ${lab(f.start)}.`
  else if (i.state === 'ended') stat = `Beendet – letzter Sparmonat ${lab(f.end)}.`
  else if (i.state === 'none') stat = 'Zahlungsmonat fehlt.'
  else if (i.state === 'active') {
    stat = `Monat ${i.pos + 1} von ${n} · angespart ${eur(i.saved)} von ${eur(f.amount)} · nächste Zahlung ${lab(i.next)}`
    const b = fundBase(f), rows = []
    let cum = 0
    for (let j = 0; j < n; j++) {
      const k = addM(i.cycle, j), r = j === n - 1 ? r2((+f.amount || 0) - b * (n - 1)) : b
      cum = r2(cum + r)
      rows.push(<tr key={k} className={k === cur ? 'cur' : ''}><td>{lab(k)}</td><td className="n">{eur(r)}</td><td className="n">{eur(cum)}</td></tr>)
    }
    plan = <details><summary>Ansparplan {lab(i.cycle)} – {lab(addM(i.cycle, n - 1))}</summary><div className="scroll"><table><thead><tr><th>Monat</th><th className="n">Rate</th><th className="n">Stand</th></tr></thead><tbody>{rows}</tbody></table></div></details>
  }
  const [sy, sm] = f.start ? pk(f.start) : [0, 0]
  const [ey, em] = f.end ? pk(f.end) : [+(f.endY || 0), +(f.endM || 0)]
  const del = () => {
    if (!arm('f' + f.id)) return
    const ix = S.funds.indexOf(f)
    S.funds.splice(ix, 1); commit()
    toast(`„${f.name || 'Sinking Fund'}“ entfernt`, () => { app.S.funds.splice(ix, 0, f); commit() })
  }
  return (
    <article className="card fund">
      <div className="fhead"><input value={f.name} placeholder="Name, z. B. Kfz-Versicherung" aria-label="Name" onChange={e => { f.name = e.target.value.slice(0, 80); set() }} /><span className="rate">{eur(i.rate)}/Monat</span></div>
      <div className="fg">
        <label>Betrag pro Zahlung<Amount value={f.amount} onValue={v => { f.amount = v; set() }} /></label>
        <label>Rhythmus<span className={'pair' + (cu ? '' : ' one')}>
          <select value={cu ? 'c' : n} onChange={e => { const v = e.target.value; if (v === 'c') f.custom = true; else { f.custom = false; f.interval = +v || 12 } set() }}>
            {PRE.map(([v, t]) => <option key={v} value={v}>{t}</option>)}<option value="c">individuell…</option></select>
          {cu && <input className="amt" type="number" min={1} max={240} step={1} defaultValue={n} aria-label="Rhythmus in Monaten"
            onChange={e => { const v = Math.round(+e.target.value); if (v >= 1) { f.interval = Math.min(240, v); set() } }} />}</span></label>
        <label>Kategorie<CatSelect value={f.cat} onChange={v => { f.cat = v; set() }} /></label><span />
        <label>Sparbeginn = Zahlungsmonat<MonthSel m={sm || ''} y={sy || ''} onChange={(m, y) => { f.start = mk(+(y || pk(app.cur)[0]), +(m || 1)); set() }} /></label>
        <label>Fund beenden nach<MonthSel optional m={em || ''} y={ey || ''} onChange={(m, y) => { f.endM = m ? String(m) : ''; f.endY = y ? String(y) : ''; f.end = m && y ? mk(+y, +m) : ''; set() }} /></label>
      </div>
      {f.end && f.end < f.start && <p className="neg text-[13px] mt-2 mb-0">Das Ende liegt vor dem Sparbeginn.</p>}
      {f.end && f.end >= f.start && i.state === 'active' && <p className="mute text-[13px] mt-2 mb-0">Läuft aus: letzter Sparmonat {lab(f.end)}</p>}
      {f.start && <p className="mute text-[13px] mt-2 mb-0">Ansparen {lab(i.cycle || f.start)} bis {lab(addM(i.cycle || f.start, n - 1))} · {n} {n === 1 ? 'Monat' : 'Monate'}</p>}
      <div className="meter"><i style={{ width: (i.state === 'active' ? Math.min(100, (i.saved / (f.amount || 1)) * 100) : 0) + '%' }} /></div>
      <p className="fstat">{stat}</p>{i.due && <span className="due">Zahlung diesen Monat fällig: {eur(f.amount)}</span>}{plan}
      <div className="text-right mt-2"><button type="button" className="btn warn" data-arm onClick={del}>{app.armed === 'f' + f.id ? 'Wirklich entfernen?' : 'Entfernen'}</button></div>
    </article>
  )
}

export function Funds() {
  const { S, cur } = app
  const tot = sfTotal(S.funds, cur), bal = r2(S.funds.reduce((a, f) => { const i = fundInfo(f, cur); return a + (i.state === 'active' ? i.saved : 0) }, 0))
  return (<>
    <section className="card"><div className="sumhead"><div><div className="mute">Ansparsumme {lab(cur)}</div><div className="big">{eur(tot)}</div></div>
      <div><div className="mute">Bestand Ende {MN[pk(cur)[1] - 1]}</div><div className="big">{eur(bal)}</div></div></div>
      <p className="mute text-[13px] mt-3.5 mb-0">Die Ansparsumme fließt als Zeile „Sinking Funds“ in (2) Feste Ausgaben. Jeder Fund beginnt im Zahlungsmonat und spart bis zum Monat davor – zum Beispiel Zahlung im März: Ansparen März bis Februar. Ältere Monate kannst du rückwirkend eintragen.</p>
      <div className="acts justify-start! mt-3.5">
        <button type="button" className="btn pri" onClick={() => {
          S.funds.push({ id: uid(), name: '', amount: 0, start: cur, interval: 12, end: '' }); commit()
          requestAnimationFrame(() => jumpTo('.fund'))
        }}>+ Neuer Sinking Fund</button>
        {S.months[cur] && <button type="button" className="btn" onClick={() => goTab('monat')}>Zur Monatsseite</button>}</div></section>
    <div className="funds">{S.funds.map(f => <FundCard key={f.id} f={f} />)}</div>
  </>)
}
