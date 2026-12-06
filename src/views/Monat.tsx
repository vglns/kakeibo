import { calc, fundInfo, pk, uid, type Row } from '../lib/kakeibo'
import { cx, eur, lab, MN } from '../lib/format'
import { app, commit, toast, TODAY } from '../store'
import { Amount, CatSelect, Handle } from '../components/ui'
import { goTab } from '../components/Nav'

type L = 'income' | 'fixed'

function Rows({ l }: { l: L }) {
  const m = app.S.months[app.cur], list = m[l]
  const del = (r: Row) => {
    const ix = list.indexOf(r), k = app.cur
    list.splice(ix, 1); commit()
    toast(`„${r.n || 'Zeile'}“ entfernt`, () => { app.S.months[k][l].splice(ix, 0, r); commit() })
  }
  return <>{list.map(r => (
    <div key={r.id} className={cx('row', l === 'fixed' && 'fx')} data-rl={l} data-rid={r.id}>
      <Handle list={list} item={r} group={l} />
      <input className="nm" data-l={l} value={r.n} placeholder="Bezeichnung" aria-label="Bezeichnung"
        onChange={e => { r.n = e.target.value.slice(0, 80); commit() }} />
      {l === 'fixed' && <CatSelect value={r.c} onChange={v => { r.c = v; commit() }} />}
      <Amount value={r.a} aria-label="Betrag" onValue={v => { r.a = v; commit() }} />
      <button type="button" className="x" aria-label="Zeile entfernen" onClick={() => del(r)}>×</button>
    </div>
  ))}</>
}

function AddRow({ l, children }: { l: L; children: string }) {
  return <button type="button" className="add" onClick={() => {
    app.S.months[app.cur][l].push({ id: uid(), n: '', a: 0 }); commit()
    requestAnimationFrame(() => { const ins = document.querySelectorAll<HTMLInputElement>(`input[data-l="${l}"]`); ins[ins.length - 1]?.focus() })
  }}>{children}</button>
}

export function Monat() {
  const { S, cur } = app, m = S.months[cur], c = calc(S, cur)
  const act = S.funds.map(f => ({ f, i: fundInfo(f, cur) })).filter(o => o.i.rate > 0)
  const ci = cur === TODAY.TK ? c.weeks.findIndex(w => TODAY.TD >= w.s && TODAY.TD <= w.e) : -1
  const cw = ci >= 0 ? c.weeks[ci] : null
  const dayf = `= (5) ${eur(c.bud)} / ${c.n} Tage`
  const negB = c.bud < 0 ? 'neg' : ''
  return (
    <div className="grid">
      <section className="card sheet" aria-label={`Kakeibo ${lab(cur)}`}>
        <div className="ln"><h3><span className="no">1</span>Feste Einnahmen<b>{eur(c.inc)}</b></h3><Rows l="income" /><AddRow l="income">+ Einnahme</AddRow></div>
        <div className="ln"><h3><span className="no">2</span>Feste Ausgaben<b>{eur(c.fix)}</b></h3><Rows l="fixed" />
          <div className="row auto"><span>Sinking Funds · <button type="button" className="link" onClick={() => goTab('funds')}>verwalten</button></span><b>{eur(c.sf)}</b></div>
          {act.length > 0 && <ul className="sub">{act.map(o => <li key={o.f.id}><span>{o.f.name || 'Ohne Namen'}</span><span>{eur(o.i.rate)}</span></li>)}</ul>}
          <AddRow l="fixed">+ Fixkosten</AddRow></div>
        <div className="ln res"><h3><span className="no">3</span>Verfügbares Kapital<b className={c.cap < 0 ? 'neg' : ''}>{eur(c.cap)}</b></h3><p className="f">= (1) Einnahmen − (2) Ausgaben</p></div>
        <div className="ln"><h3 className="goalh"><span className="no">4</span>Zielsparsumme<Amount value={m.goal} aria-label="Zielsparsumme" onValue={v => { m.goal = v; commit() }} /></h3></div>
        <div className="ln res"><h3><span className="no">5</span>Budget<b className={negB}>{eur(c.bud)}</b></h3><p className="f">= (3) Kapital − (4) Sparsumme</p></div>
        <div className="ln res key"><h3><span className="no">6</span>Tagesbudget<b className={negB}>{eur(c.day)}</b></h3><p className="f">{dayf}</p></div>
      </section>
      <section className="card hero">
        <div className="lbl">Tagesbudget im {MN[pk(cur)[1] - 1]}</div>
        <div className={cx('big', negB)}>{eur(c.day)}</div>
        <div className="lbl">{dayf}</div>
        <div className="strip" aria-label="Wochenbudgets">{c.weeks.map((w, i) => {
          const p = w.avail > 0 ? Math.min(100, (w.spent / w.avail) * 100) : w.spent > 0 ? 100 : 0
          return <div key={i} className={cx('wr', i === ci && 'now')}>
            <span className="lab">Woche {i + 1}</span><span className="rg">{w.s === w.e ? w.s + '.' : w.s + '.–' + w.e + '.'}</span>
            <span className="dy">{w.days} {w.days === 1 ? 'Tag' : 'Tage'}</span>
            <div className="bar"><i className={w.rest < 0 ? 'over' : ''} style={{ width: p + '%' }} /></div><b>{eur(w.budget)}</b></div>
        })}</div>
        <dl className="kv">
          <dt>Ausgegeben im Monat</dt><dd>{eur(c.spent)}</dd>
          {c.ausgl > 0 && <><dt>Ausgleich (Kleingeld)</dt><dd className="pos">+{eur(c.ausgl)}</dd></>}
          {c.up > 0 && <><dt>Aufrundung Wochenbudgets</dt><dd>{eur(c.up)}</dd></>}
          {cw && <><dt>Diese Woche noch verfügbar</dt><dd className={cw.rest < 0 ? 'neg' : 'pos'}>{eur(cw.rest)}</dd></>}
          <dt className="b">Rest im Monat</dt><dd className={c.rest < 0 ? 'neg' : 'pos'}>{eur(c.rest)}</dd>
          <dt>Sinking Funds diesen Monat</dt><dd>{eur(c.sf)}</dd>
        </dl>
      </section>
    </div>
  )
}
