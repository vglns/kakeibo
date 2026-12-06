import { calc, fundInfo, r2, restAcc, restMove, uid } from '../lib/kakeibo'
import { cx, eur, lab } from '../lib/format'
import { app, commit, toast } from '../store'
import { arm } from '../components/ui'
import { goTab } from '../components/Nav'

export const accName = (id: string) => app.S.accs.find(a => a.id === id)?.n || 'Konto'

export function bookRest(k: string) {
  const S = app.S
  if (!S.months[k] || restMove(S, k)) return
  S.moves.push({ id: uid(), acc: restAcc(S).id, k, type: 'rest', a: calc(S, k).rest, t: 'Restbudget' })
  commit(); toast(`Restbudget ${lab(k)} gebucht`)
}

export function Abschluss() {
  const { S, cur } = app, m = S.months[cur], c = calc(S, cur), extra = c.rest
  const sfs = S.funds.map(f => ({ f, i: fundInfo(f, cur) })).filter(o => o.i.state === 'active')
  const mv = restMove(S, cur)
  const go = goTab
  const delMonth = () => {
    if (!arm('delmonth')) return
    const k = cur, old = S.months[k]
    delete S.months[k]; commit()
    toast(`${lab(k)} gelöscht`, () => { app.S.months[k] = old; commit() })
  }
  return (
    <div className="flex flex-col gap-5">
      <section className="card">
        <div className="sumhead">
          <div><div className="mute">{c.rest < 0 ? 'Budget überzogen um' : 'Zusätzlich gespart (Monatsrest)'}</div><div className={cx('big', c.rest < 0 ? 'neg' : 'pos')}>{eur(Math.abs(c.rest))}</div></div>
          <div><div className="mute">Gesamt gespart</div><div className="big">{eur(r2(c.goal + extra))}</div></div>
        </div>
        <dl className="kv"><dt>(5) Budget</dt><dd>{eur(c.bud)}</dd><dt>− Ausgaben gesamt</dt><dd>{eur(c.spent)}</dd>
          {c.ausgl > 0 && <><dt>+ Ausgleich</dt><dd>{eur(c.ausgl)}</dd></>}
          <dt className="b">Monatsrest</dt><dd className={c.rest < 0 ? 'neg' : 'pos'}>{eur(c.rest)}</dd>
          {c.up > 0 && <><dt>Im Umschlag übrig</dt><dd>{eur(c.envelope)}</dd></>}
          <dt>+ (4) Zielsparsumme</dt><dd>{eur(c.goal)}</dd><dt className="b">Gesamt gespart</dt><dd>{eur(r2(c.goal + extra))}</dd>
          <dt>In Sinking Funds zurückgelegt</dt><dd>{eur(c.sf)}</dd></dl>
        <div className="restbox">{mv
          ? <><span>Im Vermögen gebucht: <b>{eur(mv.a)}</b> auf {accName(mv.acc)}</span><button type="button" className="link" onClick={() => go('verm')}>ändern</button></>
          : <><span className="whitespace-nowrap">Monatsrest noch nicht gebucht.</span><button type="button" className="btn pri" onClick={() => bookRest(cur)}>Rest übernehmen ({eur(c.rest)})</button></>}</div>
      </section>
      <section className="card q"><h2 className="text-[22px]">Die vier Kakeibo-Fragen</h2>
        <h3>Wie viel Geld steht mir zur Verfügung?</h3><p>{eur(c.cap)} verfügbares Kapital, davon {eur(c.bud)} Budget für {c.n} Tage.</p>
        <h3>Wie viel möchte ich sparen?</h3><p>{eur(c.goal)} Zielsparsumme{c.rest ? `, tatsächlich ${eur(r2(c.goal + extra))}` : ''}.</p>
        <h3>Wie viel gebe ich aus?</h3><p>{eur(c.spent)} – das sind {c.bud > 0 ? Math.round((c.spent / c.bud) * 100) : 0} % des Budgets.</p>
        <h3>Wie kann ich mich verbessern?</h3>
        <textarea value={m.note || ''} placeholder="Deine Gedanken zum Monat…" aria-label="Wie kann ich mich verbessern?" onChange={e => { m.note = e.target.value.slice(0, 4000); commit() }} />
      </section>
      <section className="card">
        <h2 className="text-xl mb-2">Wochen im Überblick</h2>
        <table className="fit"><thead><tr><th>Woche</th><th>Tage</th><th className="n">Budget</th><th className="n">Ausgaben</th><th className="n">Rest</th></tr></thead><tbody>
          {c.weeks.map((w, i) => <tr key={i}><td>W{i + 1}</td><td>{w.s === w.e ? w.s + '.' : w.s + '.–' + w.e + '.'}</td><td className="n">{eur(w.budget)}</td><td className="n">{eur(w.spent)}</td><td className={cx('n', w.rest < 0 && 'neg')}>{eur(w.rest)}</td></tr>)}
        </tbody></table>
        {sfs.length > 0 && <><h3 className="text-[17px] mt-6 mb-2">Sinking Funds Ende {lab(cur)}</h3>
          <table className="fit"><thead><tr><th>Fund</th><th className="n">Rate</th><th className="n">Angespart</th></tr></thead><tbody>
            {sfs.map(o => <tr key={o.f.id}><td>{o.f.name || 'Ohne Namen'}<small>Zahlung {lab(o.i.next!)}</small></td><td className="n">{eur(o.i.rate)}</td><td className="n">{eur(o.i.saved!)}<small>von {eur(o.f.amount)}</small></td></tr>)}
          </tbody></table></>}
      </section>
      <div className="acts justify-start!"><button type="button" className="btn warn" data-arm onClick={delMonth}>{app.armed === 'delmonth' ? 'Wirklich löschen?' : 'Monatsseite löschen'}</button></div>
    </div>
  )
}
