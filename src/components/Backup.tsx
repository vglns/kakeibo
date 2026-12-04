import { useRef, useState } from 'react'
import { ensureState, parseBackup, type RawState } from '../lib/kakeibo'
import { app, commit, flush, toast } from '../store'

const LAST = 'kakeibo-last-backup'
const lastBackup = () => { try { return localStorage.getItem(LAST) } catch { return null } }
const markBackup = () => { try { localStorage.setItem(LAST, new Date().toISOString()) } catch { /* egal */ } }
const fileName = () => `kakeibo-sicherung-${new Date().toISOString().slice(0, 10)}.json`

/** Sicherung als .json-Datei oder über die Zwischenablage (Textfeld). */
export function Backup({ compact }: { compact?: boolean }) {
  const [msg, setMsg] = useState('')
  const [pending, setPending] = useState<RawState | null>(null)
  const io = useRef<HTMLTextAreaElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const data = () => JSON.stringify(app.demo || app.S)

  const copy = () => {
    const t = data(), el = io.current!
    el.value = t; el.select()
    ;(navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(
      () => { markBackup(); setMsg('Sicherung in die Zwischenablage kopiert.') },
      () => setMsg('Kopieren nicht möglich – die Sicherung steht markiert im Feld.'))
  }

  const saveFile = async () => {
    const t = data(), name = fileName()
    const f = new File([t], name, { type: 'application/json' })
    try {
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f], title: 'Kakeibo-Sicherung' })
        markBackup(); setMsg('Sicherung geteilt – z. B. „In Dateien sichern“.'); return
      }
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') { setMsg('Teilen abgebrochen.'); return }
    }
    const url = URL.createObjectURL(f), a = document.createElement('a')
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
    markBackup(); setMsg(`Sicherung als „${name}“ gespeichert.`)
  }

  const check = (t: string) => {
    const o = parseBackup(t)
    if (!o) { setMsg('Das ist keine gültige Sicherung.'); return }
    if (app.demo) { setMsg('In der Beispielansicht wird nichts importiert.'); return }
    setMsg(''); setPending(o)
  }
  const readFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (f) check(await f.text())
  }
  const apply = () => {
    if (!pending) return
    const old = app.S
    app.S = ensureState(pending); setPending(null); commit(); void flush()
    toast('Sicherung wiederhergestellt', () => { app.S = old; commit() })
  }

  const last = lastBackup()
  return (<>
    {!compact && <><h3>Daten sichern</h3>
      <p className="mute text-sm">Deine Daten liegen nur auf diesem Gerät. Sichere sie regelmäßig als Datei, z. B. in „Dateien“ oder auf dem NAS.</p></>}
    <div className="acts justify-start!">
      <button type="button" className="btn pri" onClick={saveFile}>Als Datei sichern</button>
      <button type="button" className="btn" onClick={() => file.current?.click()}>Datei einspielen…</button>
      <input ref={file} type="file" accept="application/json,.json,text/plain" hidden onChange={readFile} />
    </div>
    <details className="mt-3!"><summary>Über die Zwischenablage</summary>
      <div className="acts justify-start! mt-2">
        <button type="button" className="btn" onClick={copy}>Sicherung kopieren</button>
        <button type="button" className="btn" onClick={() => check(io.current?.value || '')}>Sicherung einfügen</button>
      </div>
      <textarea ref={io} className="mt-2.5 min-h-20! text-[13px]!" placeholder="Sicherung (JSON) hier einfügen…" aria-label="Sicherung" />
    </details>
    {pending && <div className="hint" role="alertdialog" aria-label="Sicherung einspielen">
      <p className="m-0 mb-2">Sicherung mit {Object.keys(pending.months).length} Monatsseiten und {pending.funds.length} Sinking Funds einspielen? Deine aktuellen Daten auf diesem Gerät werden ersetzt.</p>
      <div className="acts justify-start!"><button type="button" className="btn pri" onClick={apply}>Ersetzen</button><button type="button" className="btn" onClick={() => setPending(null)}>Abbrechen</button></div>
    </div>}
    <p className="mute text-[13px]" aria-live="polite">{msg || (last ? `Letzte Sicherung: ${new Date(last).toLocaleDateString('de-DE')}` : 'Noch keine Sicherung erstellt.')}</p>
  </>)
}
