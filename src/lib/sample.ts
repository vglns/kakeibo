import { addM, calc, daysIn, DEFCATS, pk, r2, uid, type Entry, type Month, type State } from './kakeibo'

export function sample(TK: string, TD: number): State {
  const k = TK, n = daysIn(k), log: Entry[] = []
  const items: [string, number][] = [['Wocheneinkauf', 62.4], ['Bäcker', 4.8], ['Drogerie', 14.95], ['Mittagessen', 11.5], ['Kino', 13], ['Markt', 18.2], ['Tanken', 54.1]]
  for (let d = 1; d <= Math.min(TD, n); d++) { if (d % 2 || d % 5 === 0) { const it = items[d % items.length]; log.push({ id: uid(), d, a: it[1], t: it[0] }) } }
  const cats = DEFCATS.map(n => ({ id: uid(), n })), C = (n: string) => cats.find(c => c.n === n)!.id
  const vc: Record<string, string> = { Wocheneinkauf: 'Lebensmittel', 'Bäcker': 'Lebensmittel', Markt: 'Lebensmittel', Drogerie: 'Haushalt', Mittagessen: 'Freizeit', Kino: 'Freizeit', Tanken: 'Mobilität' }
  log.forEach(e => (e.c = C(vc[e.t!])))
  const mon = (lg: Entry[]): Month => ({
    income: [{ id: uid(), n: 'Gehalt', a: 2850 }, { id: uid(), n: 'Nebenjob', a: 320 }],
    fixed: [
      { id: uid(), n: 'Miete warm', a: 890, c: C('Wohnen') }, { id: uid(), n: 'Strom', a: 72, c: C('Wohnen') },
      { id: uid(), n: 'Internet', a: 35, c: C('Verträge') }, { id: uid(), n: 'Handy', a: 15, c: C('Verträge') },
      { id: uid(), n: 'Haftpflicht & Hausrat', a: 48, c: C('Versicherungen') }, { id: uid(), n: 'Deutschlandticket', a: 63, c: C('Mobilität') },
      { id: uid(), n: 'Musik-Streaming', a: 11.99, c: C('Abos') },
    ],
    goal: 300, log: lg, note: '',
  })
  const months: Record<string, Month> = { [k]: mon(log) }
  if (TD >= 3) months[k].ausgl = [{ id: uid(), d: Math.min(TD, n) - 1, a: 6.5, t: 'Kleingeld' }]
  for (let j = 1; j <= Math.min(4, pk(k)[1] - 1); j++) {
    const pkk = addM(k, -j), nn = daysIn(pkk), lg: Entry[] = []
    for (let d = 1; d <= nn; d++) { if (d % 2 || d % 5 === 0) { const it = items[(d + j) % items.length]; lg.push({ id: uid(), d, a: r2(it[1] * (0.8 + ((d * j) % 5) / 10)), t: it[0], c: C(vc[it[0]]) }) } }
    months[pkk] = mon(lg)
  }
  const since = addM(k, -5)
  const accs = [{ id: uid(), n: 'Tagesgeld', open: 8500, since, sav: true, rst: true }, { id: uid(), n: 'Bargeld', open: 150, since, sav: false }]
  const moves: State['moves'] = Object.keys(months).filter(x => x < k).map(x => ({ id: uid(), acc: accs[0].id, k: x, type: 'rest' as const, a: r2(calc({ funds: [], months }, x).rest * 0.8), t: 'Restbudget' }))
  moves.push({ id: uid(), acc: accs[0].id, k: addM(k, -1), type: 'int', a: 18.42, t: 'Zinsgutschrift' }, { id: uid(), acc: accs[1].id, k: addM(k, -2), type: 'out', a: 60, t: 'Geburtstagsgeschenk bar' })
  const [y] = pk(k)
  return {
    accs, moves, cats, months,
    funds: [
      { id: uid(), name: 'Kfz-Versicherung', amount: 540, start: `${y}-03`, interval: 12, end: '', cat: C('Versicherungen') },
      { id: uid(), name: 'Rundfunkbeitrag', amount: 55.08, start: `${y}-01`, interval: 3, end: '', cat: C('Verträge') },
      { id: uid(), name: 'Weihnachtsgeschenke', amount: 360, start: `${y - 1}-12`, interval: 12, end: '', cat: C('Geschenke') },
      { id: uid(), name: 'Streaming-Jahresabo', amount: 89.9, start: `${y}-09`, interval: 12, end: '', cat: C('Abos') },
    ],
  }
}
