import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { GRUPE, nazivGrupe, nazivOpreme, OPREMA, pretrazi, pretraziMisice, VEZBE, type Vezba } from './podaci'
import { useTastere, useUVidu } from './lista'
import { imaPokret, IZVODIVE } from './vezbe'

interface Svojstva {
  aktivan: boolean
  izabrana: Vezba | null
  naVezbu: (v: Vezba, zameni?: boolean) => void
  naMisic: (id: string) => void
}

export function Spisak({ aktivan, izabrana, naVezbu, naMisic }: Svojstva) {
  const [upit, setUpit] = useState('')
  const [grupa, setGrupa] = useState('')
  const [oprema, setOprema] = useState('')
  const [pokret, setPokret] = useState(false)
  const lista = useRef<HTMLDivElement>(null)
  const polje = useRef<HTMLInputElement>(null)
  const q = useDeferredValue(upit)

  const nadjene = useMemo(() => pretrazi(q, grupa, oprema).filter((v) => !pokret || imaPokret(v.naziv)), [q, grupa, oprema, pokret])
  const misici = useMemo(() => pretraziMisice(q), [q])
  const poGrupi = useMemo(() => {
    const r: Record<string, number> = {}
    for (const v of pretrazi(q, '', oprema)) if (!pokret || imaPokret(v.naziv)) r[v.grupa] = (r[v.grupa] ?? 0) + 1
    return r
  }, [q, oprema, pokret])
  const odeljci = useMemo(() => {
    const m = new Map<string, Vezba[]>()
    for (const v of nadjene) m.set(v.grupa, [...(m.get(v.grupa) ?? []), v])
    return [...m]
  }, [nadjene])

  useEffect(() => {
    if (lista.current) lista.current.scrollTop = 0
  }, [q, grupa, oprema, pokret])

  useUVidu(lista, izabrana?.slug, aktivan)
  useTastere(nadjene, izabrana, (v) => naVezbu(v, true), polje, aktivan)

  const filtrirano = !!(upit || grupa || oprema || pokret)
  return (
    <>
      <header className="glava">
        <div className="polje">
          <input ref={polje} type="search" value={upit} onChange={(e) => setUpit(e.target.value)} placeholder="Traži vežbu, opremu ili mišić" aria-label="Pretraga vežbi" autoComplete="off" spellCheck={false} />
        </div>
        <div className="grupe" role="group" aria-label="Mišićna grupa">
          {GRUPE.map((g) => (
            <button key={g.id} type="button" aria-pressed={grupa === g.id} disabled={!poGrupi[g.id] && grupa !== g.id} onClick={() => setGrupa(grupa === g.id ? '' : g.id)}>
              {g.naziv}
            </button>
          ))}
        </div>
        <div className="red">
          <select className="umesto-grupa" aria-label="Mišićna grupa" value={grupa} onChange={(e) => setGrupa(e.target.value)}>
            <option value="">Sve grupe</option>
            {GRUPE.map((g) => <option key={g.id} value={g.id}>{g.naziv}</option>)}
          </select>
          <select aria-label="Oprema" value={oprema} onChange={(e) => setOprema(e.target.value)}>
            <option value="">Sva oprema</option>
            {OPREMA.map((o) => <option key={o.id} value={o.id}>{o.naziv}</option>)}
          </select>
          <button type="button" className="sa-pokretom" aria-pressed={pokret} title={`Telo izvodi ${IZVODIVE.length} vežbi`} onClick={() => setPokret(!pokret)}>
            <i className="znak" aria-hidden="true" />Pokret
          </button>
          <span aria-live="polite">{filtrirano ? `${nadjene.length} od ${VEZBE.length}` : `${VEZBE.length} vežbi`}</span>
        </div>
      </header>
      <div className="lista" ref={lista}>
        {misici.length > 0 && (
          <section>
            <h2>Vežbe za mišić</h2>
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
                  <button type="button" data-kljuc={v.slug} aria-current={v === izabrana || undefined} onClick={() => naVezbu(v)}>
                    {imaPokret(v.naziv) && <i className="znak" role="img" aria-label="pokret" />}{v.naziv}<small>{nazivOpreme(v.oprema)}</small>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!nadjene.length && !misici.length && (
          <p className="prazno">
            Nema vežbe za ovu pretragu.
            <button type="button" onClick={() => { setUpit(''); setGrupa(''); setOprema(''); setPokret(false) }}>Prikaži sve</button>
          </p>
        )}
      </div>
    </>
  )
}
