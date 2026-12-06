import { describe, expect, it } from 'vitest'
import * as L from '../src/lib/kakeibo'
// @ts-expect-error – JS-Referenz ohne Typen
import * as O from './fixtures/reference-logic.js'

/** Deterministischer Zufall, damit Fehlschläge reproduzierbar sind. */
function rng(seed: number) { return () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32) }

function randomState(rand: () => number) {
  const months: Record<string, L.Month> = {}
  const keys: string[] = []
  for (let y = 2025; y <= 2027; y++) for (let m = 1; m <= 12; m++) {
    if (rand() < 0.5) continue
    const k = L.mk(y, m); keys.push(k)
    const amt = () => Math.round(rand() * 300000) / 100
    const n = L.daysIn(k)
    months[k] = {
      income: Array.from({ length: 1 + Math.floor(rand() * 3) }, (_, i) => ({ id: 'i' + i, n: 'E' + i, a: amt() * 2 })),
      fixed: Array.from({ length: Math.floor(rand() * 6) }, (_, i) => ({ id: 'f' + i, n: 'F' + i, a: amt() / 3 })),
      goal: rand() < 0.3 ? 0 : Math.round(rand() * 80000) / 100,
      log: Array.from({ length: Math.floor(rand() * 40) }, (_, i) => ({ id: 'l' + i, d: 1 + Math.floor(rand() * (n + 1)), a: Math.round(rand() * 9000) / 100 })),
      note: '',
    }
  }
  const funds: L.Fund[] = Array.from({ length: Math.floor(rand() * 6) }, (_, i) => ({
    id: 'sf' + i, name: 'SF' + i, amount: Math.round(rand() * 200000) / 100,
    start: rand() < 0.1 ? '' : L.mk(2024 + Math.floor(rand() * 3), 1 + Math.floor(rand() * 12)),
    interval: [1, 3, 6, 7, 12, 24, 36][Math.floor(rand() * 7)],
    end: rand() < 0.7 ? '' : L.mk(2025 + Math.floor(rand() * 3), 1 + Math.floor(rand() * 12)),
  }))
  return { months, funds, keys }
}

describe('Rechenlogik identisch zur Referenz', () => {
  it('num() parst deutsche und englische Schreibweisen gleich', () => {
    for (const s of ['1.234,56', '1234,5', '12.50', '1.000', ' 3 € ', '', 'abc', '-7,1', '0,005', '1.234.567']) expect(L.num(s)).toBe(O.num(s))
    expect(L.num('1.234,56')).toBe(1234.56)
  })
  it('Wochen, Tagesbudget, Sinking Funds – 300 Zufallsbestände', () => {
    const rand = rng(42)
    for (let run = 0; run < 300; run++) {
      const { months, funds, keys } = randomState(rand)
      for (const k of keys) {
        const mine = L.calc({ months, funds }, k, 0), orig = O.calc({ months, funds }, k)
        expect(mine.weeks.map(({ s, e, days, adj, budget, carryIn, avail, spent, rest }) => ({ s, e, days, adj, budget, carryIn, avail, spent, rest }))).toEqual(orig.weeks)
        const { weeks: _a, ausgl: _b, up: _c, envelope: _d, ausglDay: _e, ...restMine } = mine
        const { weeks: _f, ...restOrig } = orig
        expect(restMine).toEqual(restOrig)
        for (const f of funds) expect(L.fundInfo(f, k)).toEqual(O.fundInfo(f, k))
      }
    }
  })
})

describe('Beispielrechnungen', () => {
  const S = { funds: [] as L.Fund[], months: { '2026-11': { income: [{ id: 'a', n: 'Gehalt', a: 3000 }], fixed: [{ id: 'b', n: 'Miete', a: 1000 }], goal: 500, log: [{ id: 'x', d: 3, a: 40 }], note: '' } } }
  it('Tagesbudget wird abgerundet, Rundungscent in letzter Woche', () => {
    const c = L.calc(S, '2026-11')
    expect(c.bud).toBe(1500)
    expect(c.day).toBe(50)
    S.months['2026-11'].goal = 499.99
    const d = L.calc(S, '2026-11', 0)
    expect(d.day).toBe(50)
    expect(d.weeks.at(-1)!.adj).toBe(0.01)
    expect(L.r2(d.weeks.reduce((a, w) => a + w.budget, 0))).toBe(d.bud)
  })
  it('Sinking Fund: letzte Rate gleicht Rundung aus', () => {
    const f: L.Fund = { id: '1', name: 'Kfz', amount: 100, start: '2026-01', interval: 12, end: '' }
    const rates = Array.from({ length: 12 }, (_, i) => L.fundInfo(f, L.addM('2026-01', i)).rate)
    expect(rates[0]).toBe(8.33)
    expect(rates[11]).toBe(8.37)
    expect(L.r2(rates.reduce((a, b) => a + b, 0))).toBe(100)
  })
})

describe('Aufrunden und Ausgleich', () => {
  it('ceilTo rundet auf volle 10 € auf, glatte Beträge bleiben', () => {
    expect(L.ceilTo(91.2, 10)).toBe(100)
    expect(L.ceilTo(106.4, 10)).toBe(110)
    expect(L.ceilTo(100, 10)).toBe(100)
    expect(L.ceilTo(100.01, 10)).toBe(110)
    expect(L.ceilTo(0.01, 10)).toBe(10)
    expect(L.ceilTo(-5, 10)).toBe(-5)
    expect(L.ceilTo(0, 10)).toBe(0)
  })
  const mon = (log: L.Entry[] = [], ausgl: L.Entry[] = []): L.Month => ({ income: [{ id: 'a', n: 'G', a: 3000 }], fixed: [{ id: 'b', n: 'M', a: 1000 }], goal: 300, log, note: '', ausgl })
  it('Wochenbudgets aufgerundet, Überträge und Umschlag passen, Monatsrest = Budget − Ausgaben', () => {
    // Dezember 2026: 31 Tage, Budget 1.700 €, Tagesbudget 54,83 €
    const S = { funds: [] as L.Fund[], months: { '2026-12': mon([{ id: 'x', d: 2, a: 95 }]) } }
    const c = L.calc(S, '2026-12')
    expect(c.day).toBe(54.83)
    expect(c.weeks.map(w => w.budget)).toEqual(c.weeks.map(w => Math.ceil(w.raw / 10) * 10))
    c.weeks.forEach(w => expect(w.budget % 10).toBe(0))
    expect(c.weeks[0].raw).toBe(328.98)   // 1.–6.12.
    expect(c.weeks[0].budget).toBe(330)
    expect(c.weeks[0].rest).toBe(235)
    expect(c.weeks[1].carryIn).toBe(235)
    expect(c.rest).toBe(1605)
    expect(c.envelope).toBe(L.r2(c.rest + c.up))
    expect(L.r2(c.weeks.reduce((a, w) => a + w.budget, 0))).toBe(L.r2(c.bud + c.up))
  })
  it('Ausgleich erhöht Wochenrest, Überträge und Monatsrest, zählt nicht als Ausgabe', () => {
    const S = { funds: [] as L.Fund[], months: { '2026-12': mon([{ id: 'x', d: 2, a: 95 }], [{ id: 'k', d: 3, a: 4.5, t: 'Kleingeld' }]) } }
    const c = L.calc(S, '2026-12')
    expect(c.spent).toBe(95)
    expect(c.ausgl).toBe(4.5)
    expect(c.weeks[0].ausgl).toBe(4.5)
    expect(c.weeks[0].rest).toBe(239.5)
    expect(c.weeks[1].carryIn).toBe(239.5)
    expect(c.rest).toBe(1609.5)
  })
  it('Negatives Budget wird nicht gerundet', () => {
    const S = { funds: [] as L.Fund[], months: { '2026-12': { ...mon(), goal: 2500 } } }
    const c = L.calc(S, '2026-12')
    c.weeks.forEach(w => expect(w.budget).toBe(w.raw))
  })
})

describe('Sicherung', () => {
  it('akzeptiert Sicherungen ohne Kategorien/Konten und lehnt Unsinn ab', () => {
    expect(L.parseBackup('{"funds":[],"months":{}}')).not.toBeNull()
    expect(L.parseBackup('{"months":{}}')).toBeNull()
    expect(L.parseBackup('{"funds":[],"months":[]}')).toBeNull()
    expect(L.parseBackup('kein json')).toBeNull()
  })
  it('ergänzt fehlende Kategorien, Konten und Buchungen wie ensureCats()', () => {
    const s = L.ensureState(L.parseBackup('{"funds":[],"months":{"2026-03":{"income":[],"fixed":[],"goal":0,"log":[],"note":""}}}')!)
    expect(s.cats.map(c => c.n)).toEqual(L.DEFCATS)
    expect(s.accs).toHaveLength(1)
    expect(s.accs[0]).toMatchObject({ n: 'Tagesgeld', since: '2026-02', sav: true, rst: true })
    expect(s.moves).toEqual([])
  })
  it('Restbudget-Konto: alte Bestände nutzen das Sparkonto, getrennte Wahl bleibt erhalten', () => {
    const old = L.ensureState({ funds: [], months: {}, accs: [{ id: 'a', n: 'Tagesgeld', open: 0, since: '2026-01', sav: true }, { id: 'b', n: 'Bargeld', open: 0, since: '2026-01', sav: false }] })
    expect(L.restAcc(old).id).toBe('a')
    old.accs.forEach(x => (x.rst = x.id === 'b'))
    const again = L.ensureState(L.parseBackup(JSON.stringify(old))!)
    expect(L.savAcc(again).id).toBe('a')
    expect(L.restAcc(again).id).toBe('b')
  })
  it('Export → Import ergibt denselben Bestand', () => {
    const s = L.ensureState({ funds: [], months: {} })
    expect(L.ensureState(L.parseBackup(JSON.stringify(s))!)).toEqual(s)
  })
})
