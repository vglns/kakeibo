import { pk } from './kakeibo'

const F = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
export const eur = (v: number) => F.format(v || 0).replace(/^-/, '−')
export const sgn = (v: number) => (v > 0 ? '+' : '') + eur(v)
export const de = (v: number) => (+v || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const MN = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']
export const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
export const lab = (k: string) => { const [y, m] = pk(k); return MN[m - 1] + ' ' + y }
export const wd = (k: string, d: number) => { const [y, m] = pk(k); return WD[new Date(y, m - 1, d).getDay()] }
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
