export type Row = { id: string; n: string; a: number; c?: string }
export type Entry = { id: string; d: number; a: number; c?: string; t?: string }
export type Month = { income: Row[]; fixed: Row[]; goal: number; log: Entry[]; note: string; ausgl?: Entry[] }
export type Fund = {
  id: string; name: string; amount: number; start: string; interval: number; end: string
  cat?: string; custom?: boolean; endM?: string; endY?: string
}
export type Cat = { id: string; n: string }
/** sav: Zielsparsumme wird hierauf gebucht · rst: Restbudget wird hierauf gebucht (beides auf einem Konto möglich) */
export type Account = { id: string; n: string; open: number; since: string; sav: boolean; rst?: boolean }
export type MoveType = 'rest' | 'in' | 'out' | 'int'
export type Move = { id: string; acc: string; k: string; type: MoveType; a: number; t?: string }
export type State = {
  funds: Fund[]
  months: Record<string, Month>
  cats: Cat[]
  accs: Account[]
  moves: Move[]
}
/** Zustand vor ensureState – entspricht dem, was Sicherungen enthalten können. */
export type RawState = {
  funds: Fund[]
  months: Record<string, Month>
  cats?: Cat[] | null
  accs?: Account[] | null
  moves?: Move[] | null
}

export const r2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100
export const num = (x: unknown) => {
  let s = String(x ?? '').trim().replace(/[€\s]/g, '')
  if (!s) return 0
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if (/\.\d{3}$/.test(s)) s = s.replace(/\./g, '')
  const v = parseFloat(s)
  return isFinite(v) ? r2(v) : 0
}
export const mk = (y: number, m: number) => y + '-' + String(m).padStart(2, '0')
export const pk = (k: string) => k.split('-').map(Number) as [number, number]
export const addM = (k: string, n: number) => {
  const [y, m] = pk(k)
  const t = y * 12 + m - 1 + n
  return mk(Math.floor(t / 12), (t % 12) + 1)
}
export const diffM = (a: string, b: string) => {
  const [ya, ma] = pk(a), [yb, mb] = pk(b)
  return (yb - ya) * 12 + mb - ma
}
export const daysIn = (k: string) => {
  const [y, m] = pk(k)
  return new Date(y, m, 0).getDate()
}
export const fundBase = (f: Fund) => {
  const n = +f.interval || 12
  return Math.floor(((+f.amount || 0) / n) * 100) / 100
}

export type FundInfo =
  | { state: 'none' | 'ended' | 'before'; rate: 0; saved?: undefined; pos?: undefined; n?: undefined; cycle?: undefined; next?: undefined; due?: undefined }
  | { state: 'active'; rate: number; saved: number; pos: number; n: number; cycle: string; next: string; due: boolean }

export function fundInfo(f: Fund, k: string): FundInfo {
  const n = +f.interval || 12
  if (!f.start) return { state: 'none', rate: 0 }
  if (f.end && f.end < f.start) return { state: 'ended', rate: 0 }
  const d = diffM(f.start, k)
  if (d < 0) return { state: 'before', rate: 0 }
  if (f.end && diffM(f.end, k) > 0) return { state: 'ended', rate: 0 }
  const pos = d % n, base = fundBase(f), last = pos === n - 1
  const rate = last ? r2((+f.amount || 0) - base * (n - 1)) : base
  const saved = last ? r2(+f.amount || 0) : r2(base * (pos + 1))
  const cycle = addM(f.start, d - pos)
  return { state: 'active', rate, saved, pos, n, cycle, next: addM(cycle, n), due: pos === 0 }
}
export const sfTotal = (funds: Fund[], k: string) => r2(funds.reduce((a, f) => a + fundInfo(f, k).rate, 0))

export type Week = {
  s: number; e: number; days: number
  /** adj: Rundungscent (letzte Woche) · raw: Budget vor dem Aufrunden · up: Aufrundung · ausgl: Ausgleich in dieser Woche */
  adj: number; raw: number; up: number; budget: number; carryIn: number; avail: number; spent: number; ausgl: number; rest: number
}
export function weeksOf(k: string) {
  const [y, m] = pk(k), n = daysIn(k), w: { s: number; e: number; days: number }[] = []
  let d = 1
  while (d <= n) {
    const dow = new Date(y, m - 1, d).getDay()
    const e = Math.min(n, d + (dow === 0 ? 0 : 7 - dow))
    w.push({ s: d, e, days: e - d + 1 })
    d = e + 1
  }
  return w
}

export const ROUND_STEP = 10
/** Positiven Betrag auf die nächste volle Stufe aufrunden (in Cent gerechnet, damit 100,00 genau 100 bleibt) */
export const ceilTo = (v: number, step: number) => {
  if (!(step > 0) || !(v > 0)) return v
  const c = Math.round(v * 100), sc = Math.round(step * 100)
  return (Math.ceil(c / sc) * sc) / 100
}

export function calc(S: Pick<State, 'funds' | 'months'>, k: string, step = ROUND_STEP) {
  const m = S.months[k]
  const sum = (l?: { a: number }[]) => r2((l || []).reduce((a, r) => a + (+r.a || 0), 0))
  const inc = sum(m.income), own = sum(m.fixed), sf = sfTotal(S.funds, k), fix = r2(own + sf), cap = r2(inc - fix)
  const goal = +m.goal || 0, bud = r2(cap - goal), n = daysIn(k)
  const day = bud >= 0 ? Math.floor((bud / n) * 100) / 100 : r2(bud / n)
  const spentDay: number[] = Array(n + 2).fill(0)
  ;(m.log || []).forEach(e => { if (e.d >= 1 && e.d <= n) spentDay[e.d] = r2(spentDay[e.d] + (+e.a || 0)) })
  const ausglDay: number[] = Array(n + 2).fill(0)
  ;(m.ausgl || []).forEach(e => { if (e.d >= 1 && e.d <= n) ausglDay[e.d] = r2(ausglDay[e.d] + (+e.a || 0)) })
  const adj = r2(bud - day * n)
  let carry = 0
  const weeks: Week[] = weeksOf(k).map((w0, i, arr) => {
    const L = i === arr.length - 1
    const w = { ...w0 } as Week
    w.adj = L ? adj : 0
    w.raw = r2(day * w.days + w.adj)
    w.budget = ceilTo(w.raw, step)
    w.up = r2(w.budget - w.raw)
    w.carryIn = carry
    w.avail = r2(w.budget + carry)
    w.spent = r2(spentDay.slice(w.s, w.e + 1).reduce((a, b) => a + b, 0))
    w.ausgl = r2(ausglDay.slice(w.s, w.e + 1).reduce((a, b) => a + b, 0))
    w.rest = r2(w.avail + w.ausgl - w.spent)
    carry = w.rest
    return w
  })
  const spent = r2(spentDay.reduce((a, b) => a + b, 0))
  const ausgl = r2(ausglDay.reduce((a, b) => a + b, 0))
  /** Summe der Aufrundungen: so viel mehr steckt in den Umschlägen als das Budget (5) hergibt */
  const up = r2(weeks.reduce((a, w) => a + w.up, 0))
  // Monatsrest: Budget + Ausgleich − Ausgaben. Die Aufrundung geht davon ab, sobald sie ausgegeben wird;
  // was im Umschlag übrig ist, steht im Rest der letzten Woche (= Monatsrest + Aufrundung).
  return { inc, own, sf, fix, cap, goal, bud, n, day, weeks, spent, ausgl, up, envelope: weeks.length ? weeks[weeks.length - 1].rest : 0, rest: r2(bud + ausgl - spent), spentDay, ausglDay }
}
export type Calc = ReturnType<typeof calc>

/* ===== Hilfen für Datenbestand ===== */
export const uid = () => Math.random().toString(36).slice(2, 10)
export const DEFCATS = ['Wohnen', 'Lebensmittel', 'Mobilität', 'Versicherungen', 'Verträge', 'Abos', 'Freizeit', 'Haushalt', 'Gesundheit', 'Geschenke', 'Sonstiges']

export const today = () => {
  const d = new Date()
  return { TK: mk(d.getFullYear(), d.getMonth() + 1), TD: d.getDate() }
}

export function ensureState(o: RawState, TK = today().TK): State {
  const S = o as State
  if (!Array.isArray(S.cats)) S.cats = DEFCATS.map(n => ({ id: uid(), n }))
  if (!Array.isArray(S.accs)) {
    const first = Object.keys(S.months || {}).sort()[0]
    S.accs = [{ id: uid(), n: 'Tagesgeld', open: 0, since: addM(first || TK, -1), sav: true }]
  }
  if (!Array.isArray(S.moves)) S.moves = []
  if (!S.accs.some(a => a.sav) && S.accs[0]) S.accs[0].sav = true
  // Ältere Bestände kennen nur „sav“: Restbudget ging bisher auf dasselbe Konto
  if (!S.accs.some(a => a.rst)) { const a = S.accs.find(x => x.sav) || S.accs[0]; if (a) a.rst = true }
  return S
}

export function parseBackup(text: string): RawState | null {
  let o: unknown
  try { o = JSON.parse(text) } catch { return null }
  if (!o || typeof o !== 'object') return null
  const r = o as Record<string, unknown>
  if (!r.months || typeof r.months !== 'object' || Array.isArray(r.months) || !Array.isArray(r.funds)) return null
  return {
    funds: r.funds as Fund[],
    months: r.months as Record<string, Month>,
    cats: Array.isArray(r.cats) ? (r.cats as Cat[]) : null,
    accs: Array.isArray(r.accs) ? (r.accs as Account[]) : null,
    moves: Array.isArray(r.moves) ? (r.moves as Move[]) : null,
  }
}

/* ===== Vermögen ===== */
export const savAcc = (S: State) => S.accs.find(a => a.sav) || S.accs[0]
export const restAcc = (S: State) => S.accs.find(a => a.rst) || savAcc(S)
export const restMove = (S: State, k: string) => S.moves.find(m => m.type === 'rest' && m.k === k)
export const mvVal = (m: Move) => (m.type === 'out' ? -Math.abs(m.a) : m.type === 'rest' ? m.a : Math.abs(m.a))

export function vermMonths(S: State, cur: string, TK: string) {
  const st = S.accs.map(a => a.since).filter(Boolean).sort()[0] || addM(TK, -1)
  const end = [TK, cur, ...S.moves.map(m => m.k), ...Object.keys(S.months)].sort().pop()!
  const out: string[] = []
  for (let k = addM(st, 1); k <= end && out.length < 240; k = addM(k, 1)) out.push(k)
  return out
}
const goalFor = (S: State, k: string) => { const m = S.months[k]; return m ? +m.goal || 0 : 0 }
export type VermRow = { k: string; goal: number; rest: number; other: number; notes: Move[]; acc: Record<string, number | null>; tot: number }
export function vermRows(S: State, cur: string, TK: string): VermRow[] {
  const sv = savAcc(S)
  const bal: Record<string, number> = {}
  S.accs.forEach(a => (bal[a.id] = +a.open || 0))
  return vermMonths(S, cur, TK).map(k => {
    const row: VermRow = { k, goal: 0, rest: 0, other: 0, notes: [], acc: {}, tot: 0 }
    S.accs.forEach(a => {
      if (k <= a.since) return
      let d = 0
      if (a === sv) { row.goal = r2(row.goal + goalFor(S, k)); d += goalFor(S, k) }
      S.moves.filter(m => m.acc === a.id && m.k === k).forEach(m => {
        const v = mvVal(m); d += v
        if (m.type === 'rest') row.rest = r2(row.rest + v)
        else { row.other = r2(row.other + v); row.notes.push(m) }
      })
      bal[a.id] = r2(bal[a.id] + d)
    })
    S.accs.forEach(a => (row.acc[a.id] = k >= a.since ? bal[a.id] : null))
    row.tot = r2(S.accs.reduce((s, a) => s + (k >= a.since ? bal[a.id] : 0), 0))
    return row
  })
}

/* ===== Auswertung ===== */
export const catI = (S: State, id?: string) => (id ? S.cats.findIndex(c => c.id === id) : -1)
type CatAgg = { fix: number; var: number; items: Record<string, { type: 'fix' | 'sf' | 'var'; name: string; a: number; n: number }> }
export function agg(S: State, keys: string[]) {
  const r = { inc: {} as Record<string, number>, incT: 0, own: 0, sf: 0, spent: 0, goal: 0, rest: 0, cats: {} as Record<string, CatAgg>, per: {} as Record<string, Record<string, number>> }
  keys.forEach(k => {
    const m = S.months[k], c = calc(S, k), per: Record<string, number> = {}
    ;(m.income || []).forEach(x => { const n = x.n || 'Ohne Namen'; r.inc[n] = r2((r.inc[n] || 0) + (+x.a || 0)) })
    r.incT = r2(r.incT + c.inc); r.own = r2(r.own + c.own); r.sf = r2(r.sf + c.sf); r.spent = r2(r.spent + c.spent); r.goal = r2(r.goal + c.goal); r.rest = r2(r.rest + c.rest)
    const add = (cid: string | undefined, type: 'fix' | 'sf' | 'var', name: string, a: number) => {
      if (!a) return
      const id = catI(S, cid) >= 0 ? cid! : ''
      const o = r.cats[id] || (r.cats[id] = { fix: 0, var: 0, items: {} })
      if (type === 'var') o.var = r2(o.var + a); else o.fix = r2(o.fix + a)
      const key = type + '|' + name, it = o.items[key] || (o.items[key] = { type, name, a: 0, n: 0 })
      it.a = r2(it.a + a); it.n++
      per[id] = r2((per[id] || 0) + a)
    }
    ;(m.fixed || []).forEach(x => add(x.c, 'fix', x.n || 'Fixkosten', +x.a || 0))
    S.funds.forEach(f => add(f.cat, 'sf', f.name || 'Sinking Fund', fundInfo(f, k).rate))
    ;(m.log || []).forEach(e => add(e.c, 'var', e.t || 'Ausgabe', +e.a || 0))
    r.per[k] = per
  })
  return r
}
