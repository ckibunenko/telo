import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { izdvojMisice, MISICI, REGIJE, type Misic } from './podaci'
import { useTastere, useUVidu } from './lista'

interface Svojstva {
  aktivan: boolean
  izabran: string | null
  naMisic: (id: string, zameni?: boolean) => void
  naNadletanje: (ids: string[]) => void
  /** skini telo do izabranog sloja */
  naSloj: (sloj: number) => void
  naProveru: () => void
}
const veliko = (s: string) => s[0].toUpperCase() + s.slice(1)

export function SpisakMisica({ aktivan, izabran, naMisic, naNadletanje, naSloj, naProveru }: Svojstva) {
  const [upit, setUpit] = useState('')
  const [regija, setRegija] = useState('')
  const [sloj, setSloj] = useState(0)
  const lista = useRef<HTMLDivElement>(null)
  const polje = useRef<HTMLInputElement>(null)
  const q = useDeferredValue(upit)

  const nadjeni = useMemo(() => izdvojMisice(q, regija, sloj), [q, regija, sloj])
  const ima = useMemo(() => new Set(izdvojMisice(q, '', sloj).map((m) => m.regija)), [q, sloj])
  const odeljci = useMemo(() => {
    const r = new Map<string, Misic[]>()
    for (const m of nadjeni) r.set(m.regija, [...(r.get(m.regija) ?? []), m])
    return [...r]
  }, [nadjeni])

  useEffect(() => {
    if (lista.current) lista.current.scrollTop = 0
  }, [q, regija, sloj])
  useUVidu(lista, izabran ?? undefined, aktivan)
  useTastere(nadjeni, izabran ? (MISICI.get(izabran) ?? null) : null, (m) => naMisic(m.id, true), polje, aktivan)

  const biraSloj = (s: number) => {
    setSloj(s)
    naSloj(s || 1)
  }
  const filtrirano = !!(upit || regija || sloj)
  return (
    <>
      <header className="glava">
        <div className="polje">
          <input ref={polje} type="search" value={upit} onChange={(e) => setUpit(e.target.value)} placeholder="Traži mišić, i na latinskom" aria-label="Pretraga mišića" autoComplete="off" spellCheck={false} />
        </div>
        <div className="grupe" role="group" aria-label="Deo tela">
          {REGIJE.map((r) => (
            <button key={r} type="button" aria-pressed={regija === r} disabled={!ima.has(r) && regija !== r} onClick={() => setRegija(regija === r ? '' : r)}>{veliko(r)}</button>
          ))}
        </div>
        <div className="red">
          <select className="umesto-grupa" aria-label="Deo tela" value={regija} onChange={(e) => setRegija(e.target.value)}>
            <option value="">Celo telo</option>
            {REGIJE.map((r) => <option key={r} value={r}>{veliko(r)}</option>)}
          </select>
          <select aria-label="Dubina" value={sloj} onChange={(e) => biraSloj(+e.target.value)}>
            <option value={0}>Svi slojevi</option>
            <option value={1}>Površinski</option>
            <option value={2}>Srednji</option>
            <option value={3}>Duboki</option>
          </select>
          <button type="button" className="proveri" onClick={naProveru}>Proveri se</button>
          <span aria-live="polite">{filtrirano ? `${nadjeni.length} od ${MISICI.size}` : MISICI.size}</span>
        </div>
      </header>
      <div className="lista misici" ref={lista}>
        {odeljci.map(([r, misici]) => (
          <section key={r}>
            <h2>{veliko(r)}<span>{misici.length}</span></h2>
            <ul>
              {misici.map((m) => (
                <li key={m.id}>
                  <button type="button" data-kljuc={m.id} aria-current={m.id === izabran || undefined} onClick={() => naMisic(m.id)} onPointerEnter={() => naNadletanje([m.id])} onPointerLeave={() => naNadletanje([])}>
                    {m.sr}<small lang="la">{m.la}</small>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!nadjeni.length && (
          <p className="prazno">
            Nema mišića za ovu pretragu.
            <button type="button" onClick={() => { setUpit(''); setRegija(''); biraSloj(0) }}>Prikaži sve</button>
          </p>
        )}
      </div>
    </>
  )
}
