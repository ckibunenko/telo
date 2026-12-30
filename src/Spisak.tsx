import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { GRUPE, nazivGrupe, nazivOpreme, OPREMA, pretrazi, pretraziMisice, VEZBE, type Vezba } from './podaci'

interface Svojstva {
  izabrana: Vezba | null
  naVezbu: (v: Vezba, zameni?: boolean) => void
  naMisic: (id: string) => void
  naIzvore: () => void
}

export function Spisak({ izabrana, naVezbu, naMisic, naIzvore }: Svojstva) {
  const [upit, setUpit] = useState('')
  const [grupa, setGrupa] = useState('')
  const [oprema, setOprema] = useState('')
  const lista = useRef<HTMLDivElement>(null)
  const polje = useRef<HTMLInputElement>(null)
  const q = useDeferredValue(upit)

  const nadjene = useMemo(() => pretrazi(q, grupa, oprema), [q, grupa, oprema])
  const misici = useMemo(() => pretraziMisice(q), [q])
  const poGrupi = useMemo(() => {
    const r: Record<string, number> = {}
    for (const v of pretrazi(q, '', oprema)) r[v.grupa] = (r[v.grupa] ?? 0) + 1
    return r
  }, [q, oprema])
  const odeljci = useMemo(() => {
    const m = new Map<string, Vezba[]>()
    for (const v of nadjene) m.set(v.grupa, [...(m.get(v.grupa) ?? []), v])
    return [...m]
  }, [nadjene])

  useEffect(() => {
    if (lista.current) lista.current.scrollTop = 0
  }, [q, grupa, oprema])

  // izabrana vežba uvek u vidokrugu liste
  useEffect(() => {
    const l = lista.current
    const e = izabrana && l?.querySelector<HTMLElement>(`[data-slug="${izabrana.slug}"]`)
    if (!l || !e) return
    const a = e.getBoundingClientRect()
    const b = l.getBoundingClientRect()
    if (a.top < b.top + 34) l.scrollTop += a.top - b.top - 60
    else if (a.bottom > b.bottom) l.scrollTop += a.bottom - b.bottom + 40
  }, [izabrana])

  useEffect(() => {
    const tipka = (e: KeyboardEvent) => {
      const uPolju = e.target instanceof HTMLInputElement
      if (e.key === '/' && !uPolju) {
        e.preventDefault()
        polje.current?.focus()
      }
      if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || e.target instanceof HTMLSelectElement || !nadjene.length || e.metaKey || e.altKey) return
      e.preventDefault()
      const i = izabrana ? nadjene.indexOf(izabrana) : -1
      const n = i < 0 ? 0 : Math.min(nadjene.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))
      if (nadjene[n] !== izabrana) naVezbu(nadjene[n], true)
    }
    addEventListener('keydown', tipka)
    return () => removeEventListener('keydown', tipka)
  }, [nadjene, izabrana, naVezbu])

  const filtrirano = !!(upit || grupa || oprema)
  return (
    <>
      <header className="glava">
        <h1>Telo</h1>
        <div className="polje">
          <input ref={polje} type="search" value={upit} onChange={(e) => setUpit(e.target.value)} placeholder="Traži vežbu, opremu ili mišić" aria-label="Pretraga" autoComplete="off" spellCheck={false} />
        </div>
        <div className="grupe" role="group" aria-label="Mišićna grupa">
          {GRUPE.map((g) => (
            <button key={g.id} type="button" aria-pressed={grupa === g.id} disabled={!poGrupi[g.id] && grupa !== g.id} onClick={() => setGrupa(grupa === g.id ? '' : g.id)}>
              {g.naziv}
            </button>
          ))}
        </div>
        <div className="red">
          <select className="samo-telefon" aria-label="Mišićna grupa" value={grupa} onChange={(e) => setGrupa(e.target.value)}>
            <option value="">Sve grupe</option>
            {GRUPE.map((g) => <option key={g.id} value={g.id}>{g.naziv}</option>)}
          </select>
          <select aria-label="Oprema" value={oprema} onChange={(e) => setOprema(e.target.value)}>
            <option value="">Sva oprema</option>
            {OPREMA.map((o) => <option key={o.id} value={o.id}>{o.naziv}</option>)}
          </select>
          <span aria-live="polite">{filtrirano ? `${nadjene.length} od ${VEZBE.length}` : `${VEZBE.length} vežbi`}</span>
        </div>
      </header>
      <div className="lista" ref={lista}>
        {misici.length > 0 && (
          <section>
            <h2>Mišići</h2>
            <ul>
              {misici.map((m) => (
                <li key={m.id}>
                  <button type="button" onClick={() => naMisic(m.id)}>{m.sr}<small>{m.la}</small></button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {odeljci.map(([g, vezbe]) => (
          <section key={g}>
            <h2>{nazivGrupe(g)}<span>{vezbe.length}</span></h2>
            <ul>
              {vezbe.map((v) => (
                <li key={v.slug}>
                  <button type="button" data-slug={v.slug} aria-current={v === izabrana || undefined} onClick={() => naVezbu(v)}>
                    {v.naziv}<small>{nazivOpreme(v.oprema)}</small>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!nadjene.length && !misici.length && (
          <p className="prazno">
            Nema vežbe za ovu pretragu.
            <button type="button" onClick={() => { setUpit(''); setGrupa(''); setOprema('') }}>Prikaži sve</button>
          </p>
        )}
      </div>
      <footer><button type="button" onClick={naIzvore}>O podacima i modelu</button></footer>
    </>
  )
}
