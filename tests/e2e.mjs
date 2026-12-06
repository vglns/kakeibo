// End-to-End-Prüfung gegen den Produktions-Build: node tests/e2e.mjs [URL] [Screenshot-Ordner]
import { createRequire } from 'node:module'
import { readFileSync, mkdirSync } from 'node:fs'
const { chromium, devices } = createRequire(import.meta.url)('playwright')

const URL = process.argv[2] || 'http://localhost:4173/'
const SHOTS = process.argv[3]
if (SHOTS) mkdirSync(SHOTS, { recursive: true })
// Monate relativ zu heute, damit der Test unabhängig vom Datum läuft
const MK = n => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') }
const CUR = MK(0), PREV = MK(-1), PREV2 = MK(-2), YEAR_AGO = MK(-12)
const ok = (c, m) => { if (!c) throw new Error('✗ ' + m); console.log('✓ ' + m) }

const browser = await chromium.launch()
const ctx = await browser.newContext({ ...devices['iPhone 13'], acceptDownloads: true })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', e => errors.push(e.message))
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })

await page.goto(URL)
/** Reiter öffnen: unten direkt, Abschluss, Auswertung, Kategorien und Sicherung über das Menü */
async function tab(name) {
  if (['Abschluss', 'Auswertung', 'Kategorien', 'Sicherung'].includes(name)) {
    await page.getByRole('button', { name: 'Menü' }).click()
    await page.getByRole('dialog', { name: 'Weitere Bereiche' }).getByRole('button', { name }).click()
    await page.getByRole('dialog', { name: 'Weitere Bereiche' }).waitFor({ state: 'detached' })
  } else await page.getByRole('tab', { name }).click()
}
await page.getByRole('button', { name: 'Monatsseite anlegen' }).waitFor()
ok(true, 'Leere Monatsseite wird angezeigt')
ok(await page.locator('link[rel=manifest]').count() === 1, 'Manifest ist verlinkt')
ok(await page.locator('meta[name=apple-mobile-web-app-capable][content=yes]').count() === 1, 'apple-mobile-web-app-capable gesetzt')

// Service Worker aktiv?
ok(await page.evaluate(async () => !!(await navigator.serviceWorker.ready).active), 'Service Worker aktiv')

// Monat anlegen, Werte eintragen
await page.getByRole('button', { name: 'Monatsseite anlegen' }).click()
const amt = page.locator('.row[data-rl=income] input.amt').first()
await amt.fill('3.000,00'); await amt.blur()
await page.locator('.row[data-rl=fixed] input.amt').first().fill('1000'); 
await page.getByLabel('Zielsparsumme').fill('500'); await page.getByLabel('Zielsparsumme').blur()
await page.getByText('Gespeichert', { exact: true }).waitFor()
const day = await page.locator('.hero .big').textContent()
ok(day.trim().length > 0, 'Tagesbudget angezeigt: ' + day.trim())
if (SHOTS) await page.screenshot({ path: SHOTS + '/1-monat.png', fullPage: true })

// Ausgabe erfassen
await tab('Wochen')
await page.locator('#fa').fill('12,50')
await page.locator('#fc').selectOption({ label: 'Lebensmittel' })
await page.locator('#fn').fill('Bäcker')
await page.getByRole('button', { name: 'Eintragen' }).click()
ok(await page.locator('.ent', { hasText: 'Bäcker' }).count() === 1, 'Ausgabe eingetragen')
ok(await page.locator('.ent .x').count() === 0, 'Kein Löschen-Kreuz mehr bei Einträgen')
await page.getByRole('button', { name: 'Ausgabe „Bäcker“ bearbeiten' }).click()
const dlg = page.getByRole('dialog', { name: 'Ausgabe bearbeiten' })
ok(await dlg.getByRole('button', { name: 'Abbrechen' }).isVisible() && await dlg.getByRole('button', { name: 'Speichern' }).isVisible() && await dlg.getByRole('button', { name: 'Ausgabe löschen' }).isVisible(), 'Bearbeiten-Fenster: Abbrechen, Speichern, Löschen')
await dlg.getByLabel('Betrag').fill('7,30')
await dlg.getByLabel('Notiz').fill('Bäckerei')
await dlg.getByRole('button', { name: 'Abbrechen' }).click()
ok(await page.locator('.ent', { hasText: 'Bäckerei' }).count() === 0, 'Abbrechen verwirft Änderungen')
await page.getByRole('button', { name: 'Ausgabe „Bäcker“ bearbeiten' }).click()
await dlg.getByLabel('Betrag').fill('7,30')
await dlg.getByLabel('Notiz').fill('Bäckerei')
await dlg.getByRole('button', { name: 'Speichern' }).click()
ok(await page.locator('.ent', { hasText: 'Bäckerei' }).count() === 1 && (await page.locator('.ds', { hasText: '7,30' }).count()) >= 1, 'Speichern übernimmt Betrag und Notiz')
await page.getByRole('button', { name: 'Ausgabe „Bäckerei“ bearbeiten' }).click()
await dlg.getByRole('button', { name: 'Ausgabe löschen' }).click()
ok(await page.locator('.ent').count() === 0, 'Löschen im Bearbeiten-Fenster')
await page.getByRole('button', { name: 'Rückgängig' }).click()
ok(await page.locator('.ent', { hasText: 'Bäckerei' }).count() === 1, 'Löschen lässt sich rückgängig machen')
await dlg.waitFor({ state: 'detached' })
await page.getByRole('button', { name: 'Ausgabe „Bäckerei“ bearbeiten' }).click()
await dlg.getByLabel('Notiz').fill('Bäcker')
await dlg.getByLabel('Betrag').fill('12,50')
await dlg.getByRole('button', { name: 'Speichern' }).click()
await page.getByText('Gespeichert', { exact: true }).waitFor()
if (SHOTS) await page.screenshot({ path: SHOTS + '/2-wochen.png' })

// Wochenbudgets auf volle 10 € aufgerundet
const budgets = await page.locator('article.wk dl.kv dd').evaluateAll(ds => ds.filter((d, i) => d.previousElementSibling?.textContent?.startsWith('Wochenbudget')).map(d => d.textContent))
const euro = t => +t.replace(/[^\d,-]/g, '').replace(',', '.')
ok(budgets.length >= 4 && budgets.every(t => euro(t) % 10 === 0), 'Wochenbudgets auf volle 10 € gerundet: ' + budgets.join(' | '))

// Ausgleich buchen, bearbeiten, löschen
const wk = page.locator('article.wk', { has: page.locator('.ent', { hasText: 'Bäcker' }) })
const restOf = async () => euro(await wk.locator('dt', { hasText: /^Rest$/ }).locator('xpath=following-sibling::dd[1]').textContent())
const r0 = await restOf()
await page.getByRole('button', { name: 'Ausgleich', exact: true }).click()
ok(await page.locator('#fc').count() === 0, 'Ausgleich ohne Kategorie')
await page.locator('#fa').fill('5')
await page.locator('#fn').fill('Kleingeld')
await page.getByRole('button', { name: 'Buchen' }).click()
await page.locator('.ent.ausgl').first().waitFor()
ok(Math.abs((await restOf()) - r0 - 5) < 0.001, 'Ausgleich erhöht den Wochenrest um 5 €')
await page.getByRole('button', { name: 'Ausgleich „Kleingeld“ bearbeiten' }).click()
const dlgA = page.getByRole('dialog', { name: 'Ausgleich bearbeiten' })
ok(await dlgA.getByLabel('Kategorie').count() === 0, 'Ausgleich-Fenster ohne Kategorie')
await dlgA.getByLabel('Betrag').fill('3')
await dlgA.getByRole('button', { name: 'Speichern' }).click()
ok(Math.abs((await restOf()) - r0 - 3) < 0.001, 'Ausgleich bearbeitet')
if (SHOTS) await page.screenshot({ path: SHOTS + '/2b-ausgleich.png' })
await page.getByRole('button', { name: 'Ausgleich „Kleingeld“ bearbeiten' }).click()
await dlgA.getByRole('button', { name: 'Ausgleich löschen' }).click()
ok(await page.locator('.ent.ausgl').count() === 0 && Math.abs((await restOf()) - r0) < 0.001, 'Ausgleich gelöscht')
await page.getByRole('button', { name: 'Ausgabe', exact: true }).click()

// Neu laden → Daten aus IndexedDB
await page.reload()
await tab('Wochen')
ok(await page.locator('.ent', { hasText: 'Bäcker' }).count() === 1, 'Daten nach Neuladen vorhanden (IndexedDB)')
const inIdb = await page.evaluate(() => new Promise(res => { const r = indexedDB.open('kakeibo'); r.onsuccess = () => { const g = r.result.transaction('state').objectStore('state').get('kakeibo-v1'); g.onsuccess = () => res(typeof g.result === 'string' && g.result.includes('Bäcker')) } }))
ok(inIdb, 'Bestand liegt in IndexedDB')

// Offline
await ctx.setOffline(true)
await page.reload()
await tab('Wochen')
ok(await page.locator('.ent', { hasText: 'Bäcker' }).count() === 1, 'App startet offline aus dem Cache mit Daten')
const fontsOk = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('600 16px Inter') && document.fonts.check('700 16px "Zen Kaku Gothic New"') })
ok(fontsOk, 'Schriften offline verfügbar')
await ctx.setOffline(false)

// Export als Datei
await tab('Sicherung')
await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) })
const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Als Datei sichern' }).click()])
const path = await dl.path()
const backup = JSON.parse(readFileSync(path, 'utf8'))
ok(dl.suggestedFilename().startsWith('kakeibo-sicherung-') && Object.keys(backup.months).length === 1, 'Export als Datei: ' + dl.suggestedFilename())
await tab('Abschluss')
if (SHOTS) await page.screenshot({ path: SHOTS + '/3-abschluss.png', fullPage: true })
const order = await page.locator('main section.card h2, main .btn.warn').allTextContents()
ok(/Fragen/.test(order[0]) && order[1] === 'Wochen im Überblick' && order[2] === 'Monatsseite löschen' && await page.getByText('Als Datei sichern').count() === 0,
  'Abschluss: Fragen, Wochen im Überblick, Löschen am Ende, Sicherung nicht mehr hier')

// Monat löschen (Zwei-Klick), dann Datei-Import mit Rückfrage
await page.getByRole('button', { name: 'Monatsseite löschen' }).click()
await page.getByRole('button', { name: 'Wirklich löschen?' }).click()
await page.getByRole('button', { name: 'Monatsseite anlegen' }).waitFor()
await page.locator('input[type=file]').setInputFiles(path)
await page.getByRole('button', { name: 'Ersetzen' }).click()
await tab('Wochen')
ok(await page.locator('.ent', { hasText: 'Bäcker' }).count() === 1, 'Datei-Import stellt Daten wieder her')

// Import einer minimalen Sicherung über die Zwischenablage (Textfeld)
const minimalBackup = { funds: [{ id: 'f1', name: 'Kfz-Versicherung', amount: 540, start: '2026-03', interval: 12, end: '' }], months: { [PREV2]: { income: [{ id: 'a', n: 'Gehalt', a: 2850 }], fixed: [{ id: 'b', n: 'Miete', a: 890 }], goal: 300, log: [], note: '' } } }
await tab('Sicherung')
await page.getByText('Über die Zwischenablage').click()
await page.getByLabel('Sicherung', { exact: true }).fill(JSON.stringify(minimalBackup))
await page.getByRole('button', { name: 'Sicherung einfügen' }).click()
await page.getByRole('button', { name: 'Ersetzen' }).click()
await tab('Sinking Funds')
ok(await page.locator('.fund input').first().inputValue() === 'Kfz-Versicherung', 'Minimale Sicherung (ohne Kategorien/Konten) wird übernommen')

// Vermögen: nur die letzten sechs Monatsbuchungen, Restbudget-Konto getrennt wählbar
const many = { funds: [], months: { [CUR]: { income: [{ id: 'a', n: 'Gehalt', a: 2000 }], fixed: [], goal: 100, log: [], note: '' } },
  accs: [{ id: 't', n: 'Tagesgeld', open: 1000, since: YEAR_AGO, sav: true }, { id: 'b', n: 'Bargeld', open: 50, since: YEAR_AGO, sav: false }], moves: [] }
await page.getByRole('button', { name: 'Vorheriger Monat' }).click()
await page.getByRole('button', { name: 'Vorheriger Monat' }).click() // vorletzter Monat hat eine Monatsseite
await tab('Sicherung')
await page.getByText('Über die Zwischenablage').click()
await page.getByLabel('Sicherung', { exact: true }).fill(JSON.stringify(many))
await page.getByRole('button', { name: 'Sicherung einfügen' }).click()
await page.getByRole('button', { name: 'Ersetzen' }).click()
await page.getByRole('button', { name: 'Nächster Monat' }).click()
await page.getByRole('button', { name: 'Nächster Monat' }).click()
await tab('Vermögen')
ok(await page.locator('.vr:not(.vh)').count() === 6, 'Nur die letzten sechs Monatsbuchungen sichtbar')
await page.locator('.acc').nth(1).getByLabel('Restbudget geht auf dieses Konto').check()
ok(await page.locator('.acc').nth(0).getByLabel('Zielsparsumme geht auf dieses Konto').isChecked(), 'Zielsparsumme bleibt auf Tagesgeld')
await tab('Abschluss')
await page.getByRole('button', { name: /Rest übernehmen/ }).click()
ok(await page.locator('.restbox', { hasText: 'auf Bargeld' }).count() === 1, 'Restbudget wird auf Bargeld gebucht')
await page.getByText('Gespeichert', { exact: true }).waitFor()

// Buchungen anzeigen: Fenster mit eingeklappten Monaten, darin nach Konten
await tab('Vermögen')
await page.locator('#mva').selectOption({ label: 'Bargeld' })
await page.locator('#mvt').selectOption({ label: 'Einzahlung' })
await page.locator('#mvv').fill('25')
await page.locator('#mvn').fill('Geburtstagsgeld')
await page.getByRole('button', { name: 'Buchen', exact: true }).click()
await page.getByRole('button', { name: 'Buchungen anzeigen' }).click()
const mvs = page.getByRole('dialog', { name: 'Buchungen' })
await mvs.waitFor()
ok(await mvs.locator('details.mvm').count() >= 1 && await mvs.locator('details.mvm[open]').count() === 0, 'Buchungsfenster: Monate eingeklappt')
await mvs.locator('details.mvm summary').first().click()
ok(await mvs.locator('details.mvm[open] .mva h3').allTextContents().then(t => t.includes('Bargeld')) && await mvs.getByText('Geburtstagsgeld').isVisible(), 'Monat aufgeklappt: Buchungen nach Konten')
if (SHOTS) await page.screenshot({ path: SHOTS + '/4-buchungen.png' })
await mvs.getByRole('button', { name: 'Fertig' }).click()
await mvs.waitFor({ state: 'detached' })

// Kategorien als eigener Bereich
await tab('Kategorien')
ok(await page.locator('.catrow input').count() >= 5, 'Kategorien im eigenen Bereich')
await page.getByText('Gespeichert', { exact: true }).waitFor()

// Beispielansicht: alle Reiter rendern ohne Fehler
await page.evaluate(() => indexedDB.deleteDatabase('kakeibo'))
await page.evaluate(() => localStorage.clear())
await page.reload()
await page.getByRole('button', { name: 'Beispiel ansehen' }).click()
for (const t of ['Monat', 'Wochen', 'Abschluss', 'Auswertung', 'Kategorien', 'Sicherung', 'Vermögen', 'Sinking Funds']) {
  await tab(t)
  await page.waitForTimeout(150)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/demo-${t.replace(/\W/g, '')}.png`, fullPage: true })
}
await tab('Auswertung')
await page.getByRole('button', { name: 'Jahr' }).click()
await page.waitForTimeout(150)
ok(await page.locator('.yfig rect').first().waitFor().then(() => true, () => false), 'Jahresdiagramm zeichnet Säulen')
if (SHOTS) await page.screenshot({ path: SHOTS + '/demo-Jahr.png', fullPage: true })
await tab('Vermögen')
ok(await page.locator('.vfig path').nth(1).waitFor().then(() => true, () => false), 'Vermögensverlauf gezeichnet')
ok(await page.locator('.vfig path').count() === 4, 'Vermögensdiagramm: Gesamt (mit Fläche) und je eine Linie für Tagesgeld und Bargeld')
ok(await page.locator('.vkey span').allTextContents().then(t => t.join('|') === 'Gesamt|Tagesgeld|Bargeld'), 'Legende Gesamt, Tagesgeld, Bargeld')
ok(await page.locator('.vr:not(.vh)').first().locator('.vaccs > span').count() === 2, 'Monatsbuchungen zeigen Salden je Konto')
await tab('Sinking Funds')
await page.evaluate(() => window.scrollTo(0, 0))
await page.getByRole('button', { name: '+ Neuer Sinking Fund' }).click()
await page.waitForTimeout(900)
const jumped = await page.evaluate(() => { const c = [...document.querySelectorAll('.fund')].pop(); const r = c.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2 && document.activeElement === c.querySelector('.fhead input') })
ok(jumped, 'Neuer Sinking Fund: Ansicht springt hin, Namensfeld aktiv')
await tab('Vermögen')
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
ok(!overflow, 'Kein horizontales Scrollen auf iPhone-Breite')

// Dunkelmodus
await page.emulateMedia({ colorScheme: 'dark' })
await tab('Monat')
if (SHOTS) await page.screenshot({ path: SHOTS + '/dark-monat.png', fullPage: true })

ok(errors.length === 0, 'Keine Konsolenfehler' + (errors.length ? ': ' + errors.join(' | ') : ''))
await browser.close()
