import { agg, calc, fundInfo, mk, pk, r2, uid } from '../lib/kakeibo'
import { eur, lab, MN } from '../lib/format'
import { app, commit, toast } from '../store'
import { goTab } from '../components/Nav'
import { catCol, catI, catName, Handle, idxCol, useSize } from '../components/ui'

type Agg = ReturnType<typeof agg>
const TY = { fix: 'Fixkosten', sf: 'Sinking Fund', var: 'variabel' } as const
const go = goTab

function YearChart({ y, r }: { y: number; r: Agg }) {
  const [ref, { w: W, h: H }] = useSize<HTMLDivElement>()
  const S = app.S
  const groups = S.cats.slice(0, 8).map((c, i) => ({ ids: [c.id], n: c.n || 'Ohne Namen', col: `var(--c${i + 1})` }))
  const rest = { ids: [...S.cats.slice(8).map(c => c.id), ''], n: 'Übrige', col: 'var(--cx)' }
  const used = [...groups, rest].filter(g => Object.values(r.per).some(p => g.ids.some(id => p[id])))
  const cols = Array.from({ length: 12 }, (_, i) => {
    const k = mk(y, i + 1), p = r.per[k]
    return { k, m: i, segs: p ? used.map(g => ({ g, a: r2(g.ids.reduce((s, id) => s + (p[id] || 0), 0)) })).filter(s => s.a > 0) : null }
  })
  const tot = (c: (typeof cols)[number]) => (c.segs ? c.segs.reduce((s, x) => s + x.a, 0) : 0)
  const mx = Math.max(...cols.map(tot), 1)
  const step = mx > 4000 ? 1000 : mx > 2000 ? 500 : mx > 800 ? 250 : 100, top = Math.ceil(mx / step) * step
  const L = W < 520 ? 40 : 58, B = 24, T = 8, pw = W - L - 4, ph = H - B - T, bw = pw / 12, cw = Math.min(40, bw * 0.62)
  const grid = []
  for (let v = 0; v <= top; v += step) {
    const yy = T + ph - (v / top) * ph
    grid.push(<g key={v}><line x1={L} x2={W} y1={yy} y2={yy} stroke="var(--rule)" />
      <text x={L - 8} y={yy + 4} textAnchor="end">{W < 520 && v >= 1000 ? (v / 1000).toLocaleString('de-DE') + 'k' : v.toLocaleString('de-DE') + (W < 520 ? '' : ' €')}</text></g>)
  }
  return (<>
    <div className="lkey">{used.map(g => <span key={g.n}><i style={{ background: g.col }} />{g.n}</span>)}</div>
    <div className="yfig" ref={ref}>
      <svg role="img" aria-label="Gestapelte Säulen: Ausgaben pro Monat nach Kategorie">{W > 0 && <>{grid}
        {cols.map(c => {
          const x = L + c.m * bw + (bw - cw) / 2
          // Segmentgrenzen auf ganze Pixel runden, damit alle Segmente exakt bündig übereinander liegen
          const px = (v: number) => Math.round(T + ph - (v / top) * ph)
          const xr = Math.round(x), wr = Math.round(cw)
          let cum = 0, yy = T + ph
          const rects = (c.segs || []).map((s, j, arr) => {
            const y0 = px(cum); cum += s.a; const y1 = px(cum); yy = y1
            const h = y0 - y1, gap = j < arr.length - 1 && h > 4 ? 2 : 0
            return <rect key={j} x={xr} y={y1 + gap} width={wr} height={Math.max(1, h - gap)} fill={s.g.col} shapeRendering="crispEdges" />
          })
          return <g key={c.k}><text x={x + cw / 2} y={H - 6} textAnchor="middle">{W < 520 ? MN[c.m][0] : MN[c.m].slice(0, 3)}</text>
            {rects}{c.segs && <text x={xr + wr / 2} y={yy - 6} textAnchor="middle" style={{ fontSize: 11 }}>{W < 520 ? '' : Math.round(tot(c)).toLocaleString('de-DE')}</text>}</g>
        })}</>}</svg>
    </div>
  </>)
}

export function Cats() {
  const S = app.S
  const del = (id: string) => {
    const ix = S.cats.findIndex(c => c.id === id)
    if (ix < 0) return
    const [c] = S.cats.splice(ix, 1); commit()
    toast(`„${c.n || 'Kategorie'}“ entfernt – zugeordnete Posten laufen unter „Ohne Kategorie“`, () => { app.S.cats.splice(ix, 0, c); commit() })
  }
  return (
    <section className="card mt-5"><details><summary className="font-semibold text-base">Kategorien verwalten ({S.cats.length})</summary>
      <p className="mute text-sm mt-1.5 mb-2.5">Die Reihenfolge bestimmt die Farben: Die ersten acht bekommen eine eigene Farbe, alle weiteren werden grau dargestellt.</p>
      {S.cats.map((c, i) => <div key={c.id} className="catrow row" data-rl="cats" data-rid={c.id}>
        <Handle list={S.cats} item={c} group="cats" /><i className="dot" style={{ background: idxCol(i) }} />
        <input className="catname" value={c.n} placeholder="Name der Kategorie" aria-label="Kategoriename" onChange={e => { c.n = e.target.value.slice(0, 40); commit() }} />
        <button type="button" className="x" aria-label="Kategorie entfernen" onClick={() => del(c.id)}>×</button></div>)}
      <button type="button" className="add ml-0!" onClick={() => {
        S.cats.push({ id: uid(), n: '' }); commit()
        requestAnimationFrame(() => { const c = document.querySelectorAll<HTMLInputElement>('.catrow input'); c[c.length - 1]?.focus() })
      }}>+ Kategorie</button></details></section>
  )
}

export function Auswertung() {
  const { S, cur, amode } = app, y = pk(cur)[0]
  const keys = amode === 'y' ? Object.keys(S.months).filter(k => k.startsWith(y + '-')).sort() : S.months[cur] ? [cur] : []
  const head = (
    <div className="ahead"><div><h2>Wo geht das Geld hin?</h2><div className="mute">{amode === 'y' ? `Jahr ${y} · ${keys.length} ${keys.length === 1 ? 'Monat' : 'Monate'} erfasst` : lab(cur)}</div></div>
      <div className="seg-toggle" role="group" aria-label="Zeitraum">
        <button type="button" aria-pressed={amode === 'm'} onClick={() => { app.amode = 'm'; commit(false) }}>Monat</button>
        <button type="button" aria-pressed={amode === 'y'} onClick={() => { app.amode = 'y'; commit(false) }}>Jahr</button></div></div>
  )
  if (!keys.length) return <><section className="card">{head}<p className="mute mt-4 mb-0">{amode === 'y' ? `Für ${y} gibt es noch keine Monatsseiten.` : 'Für diesen Monat gibt es noch keine Monatsseite.'}</p></section><Cats /></>
  const r = agg(S, keys)
  const flow: [string, number, string][] = [['Fixkosten', r.own, 'var(--c1)'], ['Sinking Funds', r.sf, 'var(--c7)'], ['Variable Ausgaben', r.spent, 'var(--c2)'], ['Sparziel', r.goal, 'var(--c3)'], ['Rest', Math.max(0, r.rest), 'var(--c4)']]
  const base = Math.max(r.incT, flow.reduce((a, f) => a + f[1], 0), 0.01)
  const out = r2(r.own + r.sf + r.spent)
  const rank = Object.entries(r.cats).map(([id, o]) => ({ id, ...o, t: r2(o.fix + o.var) })).filter(o => o.t > 0).sort((a, b) => b.t - a.t), mx = rank.length ? rank[0].t : 1
  const miss = S.months[cur] && amode === 'm' ? S.months[cur].fixed.filter(x => x.a && catI(x.c) < 0).length + S.funds.filter(f => fundInfo(f, cur).rate > 0 && catI(f.cat) < 0).length : 0
  const inc = Object.entries(r.inc).filter(e => e[1] > 0)
  return (<>
    <section className="card">{head}
      {inc.length > 0 && <><h3 className="subh">Einnahmen</h3>
        <div className="seg" role="img" aria-label="Aufteilung der Einnahmen">{inc.map(([n, a], i) => <i key={n} style={{ width: (a / r.incT) * 100 + '%', background: idxCol(i) }} />)}</div>
        <ul className="leg">{inc.map(([n, a], i) => <li key={n}><i className="dot" style={{ background: idxCol(i) }} /><span>{n}</span><b>{eur(a)}<small>{Math.round((a / r.incT) * 100)} %</small></b></li>)}</ul></>}
      <h3 className="subh">Ausgaben</h3>
      <div className="seg" role="img" aria-label="Aufteilung der Ausgaben">{flow.filter(f => f[1] > 0).map(f => <i key={f[0]} style={{ width: (f[1] / base) * 100 + '%', background: f[2] }} />)}</div>
      <ul className="leg">{flow.map(f => <li key={f[0]}><i className="dot" style={{ background: f[2] }} /><span>{f[0]}</span><b>{eur(f[1])}<small>{r.incT > 0 ? Math.round((f[1] / r.incT) * 100) + ' %' : ''}</small></b></li>)}</ul>
      {r.rest < 0 && <p className="hint">Budget um {eur(-r.rest)} überzogen – das geht vom Sparziel ab.</p>}
    </section>
    {amode === 'y' && <section className="card mt-5"><h2 className="text-xl">Ausgaben pro Monat nach Kategorie</h2><YearChart y={y} r={r} />
      <details><summary>Als Tabelle anzeigen</summary><div className="scroll"><table><thead><tr><th>Monat</th><th className="n">Fixkosten + SF</th><th className="n">Variabel</th><th className="n">Gesamt</th></tr></thead><tbody>
        {keys.map(k => { const c = calc(S, k), f = r2(c.own + c.sf); return <tr key={k}><td>{lab(k)}</td><td className="n">{eur(f)}</td><td className="n">{eur(c.spent)}</td><td className="n">{eur(r2(f + c.spent))}</td></tr> })}
      </tbody></table></div></details></section>}
    <section className="card rank mt-5"><div className="ahead"><h2 className="text-xl">Ausgaben nach Kategorie</h2><span className="mute">{eur(out)} gesamt</span></div>
      <div className="lkey"><span><i />fest (inkl. Sinking Funds)</span><span><i className="v" />variabel</span><span>Zeile antippen für Einzelposten</span></div>
      {rank.length ? rank.map(o => <details key={o.id}><summary><div className="sr"><span className="nm"><i className="dot" style={{ background: catCol(o.id) }} /><span>{catName(o.id)}</span></span>
        <span className="bar" style={{ width: (o.t / mx) * 100 + '%' }}>{o.fix > 0 && <i className="bf" style={{ flex: o.fix, background: catCol(o.id) }} />}{o.var > 0 && <i className="bv" style={{ flex: o.var, background: catCol(o.id) }} />}</span>
        <span className="am">{eur(o.t)}</span><span className="pc">{out ? Math.round((o.t / out) * 100) : 0} %</span></div></summary>
        <table><tbody>{Object.values(o.items).sort((a, b) => b.a - a.a).map(it => <tr key={it.type + it.name}><td>{it.name}<small>{TY[it.type]}{it.type === 'var' && it.n > 1 ? ' · ' + it.n + '×' : ''}</small></td><td className="n">{eur(it.a)}</td></tr>)}</tbody></table></details>)
        : <p className="mute">Noch keine Ausgaben.</p>}
      {miss > 0 && <p className="hint">{miss} {miss === 1 ? 'Posten hat' : 'Posten haben'} noch keine Kategorie und {miss === 1 ? 'läuft' : 'laufen'} unter „Ohne Kategorie“. Zuordnen kannst du sie auf der <button type="button" className="link" onClick={() => go('monat')}>Monatsseite</button> bzw. bei den <button type="button" className="link" onClick={() => go('funds')}>Sinking Funds</button>.</p>}
    </section>
    <Cats />
  </>)
}
