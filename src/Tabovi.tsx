export type Tab = 'misici' | 'vezbe'

const TABOVI: [Tab, string, string][] = [['misici', 'Mišići', 'građa i učenje'], ['vezbe', 'Vežbe', 'pokret i mišići koji rade']]

export function Tabovi({ tab, naTab }: { tab: Tab; naTab: (t: Tab) => void }) {
  return (
    <div className="tabovi" role="tablist" aria-label="Deo atlasa">
      {TABOVI.map(([t, ime, opis]) => (
        <button
          key={t}
          type="button"
          role="tab"
          aria-selected={t === tab}
          tabIndex={t === tab ? 0 : -1}
          onClick={() => naTab(t)}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
            const drugi = (e.currentTarget.nextElementSibling ?? e.currentTarget.previousElementSibling) as HTMLElement
            drugi.focus()
            naTab(t === 'misici' ? 'vezbe' : 'misici')
          }}
        >
          {ime}
          <small>{opis}</small>
        </button>
      ))}
    </div>
  )
}
