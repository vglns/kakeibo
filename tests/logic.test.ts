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
        expect(L.calc({ months, funds }, k)).toEqual(O.calc({ months, funds }, k))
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
    const d = L.calc(S, '2026-11')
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
