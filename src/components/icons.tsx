/* Symbole für die untere Leiste – Linienstil wie bei iOS, Farbe über currentColor */
type P = { className?: string }
const base = { width: 26, height: 26, viewBox: '0 0 28 28', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }

/** Kalenderblatt mit Zahl (31 für Monat, 7 für Wochen) */
export function CalIcon({ n, className }: P & { n: string }) {
  return (
    <svg {...base} className={className}>
      <rect x="4" y="5.5" width="20" height="18.5" rx="3.5" />
      <path d="M4 10.5h20" />
      <path d="M9.5 3.5v4M18.5 3.5v4" />
      <text x="14" y="21.2" textAnchor="middle" fill="currentColor" stroke="none" fontSize={n.length > 1 ? 9.5 : 10.5} fontWeight="700" fontFamily="Inter, system-ui, sans-serif">{n}</text>
    </svg>
  )
}

/** Gestapelte Münzen */
export function CoinsIcon({ className }: P) {
  return (
    <svg {...base} className={className}>
      <ellipse cx="14" cy="7" rx="8" ry="3" />
      <path d="M6 7v4.5c0 1.66 3.58 3 8 3s8-1.34 8-3V7" />
      <path d="M6 11.5V16c0 1.66 3.58 3 8 3s8-1.34 8-3v-4.5" />
      <path d="M6 16v4.5c0 1.66 3.58 3 8 3s8-1.34 8-3V16" />
    </svg>
  )
}

/** Tresor mit Drehrad und Griff */
export function SafeIcon({ className }: P) {
  return (
    <svg {...base} className={className}>
      <rect x="3.5" y="4.5" width="21" height="18" rx="3" />
      <path d="M7.5 22.5v2M20.5 22.5v2" />
      <circle cx="13" cy="13.5" r="4.5" />
      <path d="M13 9v1.6M13 16.4V18M8.5 13.5h1.6M15.9 13.5h1.6" />
      <path d="M21 10.5v6" />
    </svg>
  )
}

/** Hamburger-Menü */
export function MenuIcon({ className }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M5 8h18M5 14h18M5 20h18" />
    </svg>
  )
}

/** Stift zum Bearbeiten */
export function PenIcon({ className }: P) {
  return (
    <svg {...base} width={18} height={18} strokeWidth={2} className={className}>
      <path d="M17.5 5.5l5 5L10 23H5v-5L17.5 5.5z" />
      <path d="M15 8l5 5" />
    </svg>
  )
}

/** Kleine Symbole für die Seitenleiste */
export function CheckListIcon({ className }: P) {
  return (
    <svg {...base} className={className}>
      <rect x="5" y="4" width="18" height="20" rx="3" />
      <path d="M9 10l1.5 1.5L13 9M9 17l1.5 1.5L13 16M16 10.5h3.5M16 17.5h3.5" />
    </svg>
  )
}
export function ChartIcon({ className }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M5 23.5h18" />
      <rect x="6.5" y="13" width="3.5" height="7.5" rx="1" />
      <rect x="12.25" y="8" width="3.5" height="12.5" rx="1" />
      <rect x="18" y="4.5" width="3.5" height="16" rx="1" />
    </svg>
  )
}

/** Etikett für Kategorien */
export function TagIcon({ className }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M4.5 6.5v6.17a2 2 0 0 0 .59 1.41l9.33 9.33a2 2 0 0 0 2.83 0l6.17-6.17a2 2 0 0 0 0-2.83L14.09 5.09a2 2 0 0 0-1.42-.59H6.5a2 2 0 0 0-2 2z" />
      <circle cx="9.5" cy="9.5" r="1.6" />
    </svg>
  )
}

/** Ordner mit Pfeil für die Sicherung */
export function BackupIcon({ className }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M3.5 8a2 2 0 0 1 2-2h5l2.5 2.5h9.5a2 2 0 0 1 2 2V21a2 2 0 0 1-2 2h-17a2 2 0 0 1-2-2z" />
      <path d="M14 19.5v-7M10.8 15.5l3.2 3.5 3.2-3.5" />
    </svg>
  )
}
