# Kakeibo Haushaltsbuch

> **Note:** This app is available in German only. There is no English user interface or documentation.

Offlinefähige Web-App (PWA) für ein Haushaltsbuch nach der japanischen Kakeibo-Methode (家計簿), mit Sinking Funds, Wochenumschlägen und Vermögensübersicht.
Alle Daten bleiben **ausschließlich auf dem Gerät**: in IndexedDB, mit einer Kopie in `localStorage` als Notfallspeicher. Es gibt keinen Server-Speicher, keine Cloud, keine Konten und keine Telemetrie.

Mit KI-Unterstützung entwickelt.

## Funktionen

Navigation unten wie in nativen Smartphone-Apps: Monat, Wochen, Vermögen, Sinking Funds und ein Menü (Seitenleiste) mit Abschluss, Auswertung, Kategorien und Sicherung.

- Monat: Kakeibo-Rechnung (1)–(6), Tagesbudget, Wochenbalken
- Wochen: Wochenbudgets auf volle 10 € aufgerundet (der Aufschlag geht vom Monatsrest ab), Ausgaben erfassen und per Stift bearbeiten oder löschen, Ausgleich buchen (zusätzliches Geld wie Kleingeld, zählt nicht als Ausgabe), Übertrag von Woche zu Woche
- Abschluss: Monatsrest ins Vermögen buchen, die vier Kakeibo-Fragen, Wochen im Überblick, Monatsseite löschen
- Auswertung: Monat/Jahr, Kategorien, gestapelte Säulen
- Kategorien: anlegen, umbenennen, sortieren, löschen (die Reihenfolge bestimmt die Farben)
- Vermögen: Konten (Zielsparsumme und Restbudget getrennt zuordenbar), Buchungen der letzten sechs Monate mit Salden je Konto, alle Buchungen nach Monat und Konto, Verlauf für Gesamt und bis zu drei Konten
- Sinking Funds: Rhythmus, Ansparplan, Laufzeitende
- Beispielansicht, Rückgängig-Meldungen, Zeilen per Ziehen oder Pfeiltasten verschieben, Dunkelmodus
- Sucht beim Öffnen, bei neuer Verbindung und stündlich nach Updates

**Sicherung** (im Menü):
- *Als Datei sichern*: Auf dem iPhone öffnet sich das Teilen-Menü, dort „In Dateien sichern“ wählen. Am Rechner wird die Datei heruntergeladen. Der Dateiname lautet `kakeibo-sicherung-JJJJ-MM-TT.json`.
- *Datei einspielen…*: Liest eine `.json`-Sicherung ein. Vor dem Ersetzen fragt die App nach, danach lässt es sich rückgängig machen.
- *Über die Zwischenablage*: Sicherung als Text kopieren und an anderer Stelle wieder einfügen.

## Entwicklung

Voraussetzung: Node.js 20.19 oder 22.12 und neuer.

```bash
npm ci
npm run dev        # Entwicklungsserver
npm test           # Rechenlogik-Tests (Vitest, Vergleich mit der Referenzimplementierung)
npm run build      # Produktions-Build nach dist/
npm run preview    # Build lokal ansehen (Port 4173)
npm run e2e        # Browser-Test gegen laufendes preview (braucht Playwright)
npm run icons      # App-Icons neu erzeugen (braucht Playwright)
```

Playwright ist nicht in `package.json` eingetragen. Für `e2e` und `icons` bei Bedarf mit `npm i -D playwright` nachinstallieren.

## Selbst betreiben

Nach `npm run build` liegt die fertige App in `dist/`. Das sind ausschließlich statische Dateien; jeder Webserver, der statische Dateien ausliefert, genügt. Wichtig ist:

- **HTTPS ist Pflicht.** Service Worker und damit Offline-Betrieb und Installation funktionieren nur über HTTPS (Ausnahme: `localhost`).
- **Einzelseiten-App:** Unbekannte Pfade sollen auf `/index.html` zeigen.
- **Caching:** `sw.js`, `index.html` und `manifest.webmanifest` mit `Cache-Control: no-cache` ausliefern, damit Updates zuverlässig ankommen. Dateien unter `/assets/` haben Hashes im Namen und dürfen lange gecacht werden (`max-age=31536000, immutable`).
- **MIME-Typ:** `.webmanifest` als `application/manifest+json`.
- Die App erwartet, im Wurzelverzeichnis einer Domain zu laufen (`base: '/'` in `vite.config.ts`).

**Update einspielen:** Neu bauen und den Inhalt von `dist/` ersetzen. Die App meldet beim nächsten Öffnen „Neue Version verfügbar“.

## Installieren

- **iPhone/iPad:** Adresse in **Safari** öffnen → Teilen-Symbol → **Zum Home-Bildschirm**.
- **Android:** Adresse in Chrome öffnen → Menü → **App installieren** bzw. **Zum Startbildschirm hinzufügen**.
- **Desktop:** In Chrome oder Edge über das Installieren-Symbol in der Adressleiste.

Nach dem ersten Start läuft die App auch ohne Verbindung zum Server.

**Wichtig:**
- **Die Adresse nicht mehr ändern, sobald Daten erfasst sind.** Browser speichern die Daten pro Adresse (Domain **und** Port). Unter einer neuen Adresse startet die App leer; die Daten lassen sich dann nur per Sicherung umziehen.
- Auf dem iPhone sind die Daten der Home-Bildschirm-App getrennt von denen in Safari. Sicherungen deshalb in der installierten App einspielen.
- Wer die App oder die Website-Daten löscht, löscht auch das Haushaltsbuch. Regelmäßig als Datei sichern; die App zeigt unter *Abschluss* das Datum der letzten Sicherung.

## Aufbau

```
src/lib/kakeibo.ts    Rechenlogik (rein, typisiert)
src/lib/storage.ts    IndexedDB + localStorage, persist()-Anfrage
src/store.ts          Zustand, verzögertes Speichern (700 ms), Sicherung beim Verlassen
src/views/*.tsx       die sechs Reiter
src/components/       Bedienelemente, Sicherung, untere Leiste (Nav.tsx), Symbole (icons.tsx)
src/index.css         Tailwind + Design-Tokens und Komponentenstile
scripts/              Erzeugung der App-Icons
tests/                Vitest (Logik), Referenzimplementierung, Playwright-Skript (offline, Export/Import)
```

## Lizenz

Copyright (C) 2026 vglns

Dieses Programm ist freie Software: Sie können es unter den Bedingungen der GNU General Public License, wie von der Free Software Foundation veröffentlicht, weitergeben und/oder modifizieren, entweder gemäß Version 3 der Lizenz oder (nach Ihrer Wahl) jeder späteren Version (`GPL-3.0-or-later`). Der vollständige Lizenztext steht in [`LICENSE`](LICENSE).

Dieses Programm wird in der Hoffnung bereitgestellt, dass es nützlich ist, aber OHNE JEDE GEWÄHRLEISTUNG – sogar ohne die implizite Gewährleistung der MARKTFÄHIGKEIT oder der EIGNUNG FÜR EINEN BESTIMMTEN ZWECK.

Mitgelieferte Schriften (über `@fontsource`): [Inter](https://github.com/rsms/inter) und [Zen Kaku Gothic New](https://github.com/googlefonts/zen-kakugothic), beide unter der SIL Open Font License 1.1.
