import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { ANATOMIJA } from './podaci/anatomija'
import { atlasNatpisi, MISICI, type Stavka } from './podaci'

const BROJ = 10
const NIVOI: [number, string][] = [[1, 'Površinski'], [2, 'Srednji'], [3, 'Duboki']]

/** nasumičan izbor bez ponavljanja */
const izvuci = (sloj: number) => {
  const l = atlasNatpisi(sloj)
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[l[i], l[j]] = [l[j], l[i]]
  }
  return l.slice(0, BROJ)
}

interface Svojstva {
  /** ovde stiže svaki klik na telo dok provera traje */
  klik: RefObject<((id: string | null) => void) | null>
  naSloj: (sloj: number) => void
  /** istakni odgovor na telu; `priblizi` kad ga nije našao sam */
  naOdgovor: (s: Stavka | null, priblizi?: boolean) => void
  naMisic: (id: string) => void
  naKraj: () => void
}

export function Provera({ klik, naSloj, naOdgovor, naMisic, naKraj }: Svojstva) {
  const [sloj, setSloj] = useState(1)
  const [pitanja, setPitanja] = useState(() => izvuci(1))
  const [i, setI] = useState(0)
  const [promasaj, setPromasaj] = useState<string[]>([])
  const [gotovo, setGotovo] = useState<'nadjen' | 'pokazan' | null>(null)
  const [ishodi, setIshodi] = useState<boolean[]>([])
  const dalje = useRef<HTMLButtonElement>(null)
  const p = pitanja[i] as Stavka | undefined

  const zavrsi = useCallback((nacin: 'nadjen' | 'pokazan', izPrve: boolean) => {
    setGotovo(nacin)
    setIshodi((l) => [...l, izPrve])
    naOdgovor(p!, nacin === 'pokazan')
  }, [p, naOdgovor])

  useEffect(() => {
    klik.current = (id) => {
      if (!p || gotovo || !id) return
      if (p.ids.includes(id)) zavrsi('nadjen', !promasaj.length)
      else if (promasaj.length < 2) setPromasaj([...promasaj, MISICI.get(id)?.sr ?? 'kost ili tetiva'])
      else zavrsi('pokazan', false)
    }
    return () => {
      klik.current = null
    }
  }, [klik, p, gotovo, promasaj, zavrsi])
  useEffect(() => {
    if (gotovo) dalje.current?.focus({ preventScroll: true })
  }, [gotovo])

  const sledece = () => {
    naOdgovor(null)
    setI(i + 1)
    setPromasaj([])
    setGotovo(null)
  }
  const kreni = (s: number) => {
    naOdgovor(null)
    naSloj(s)
    setSloj(s)
    setPitanja(izvuci(s))
    setI(0)
    setPromasaj([])
    setGotovo(null)
    setIshodi([])
  }

  const izPrve = ishodi.filter(Boolean).length
  return (
    <div className="sadrzaj provera">
      <div className="nivoi" role="group" aria-label="Koji sloj proveravaš">
        {NIVOI.map(([s, ime]) => <button key={s} type="button" aria-pressed={sloj === s} onClick={() => kreni(s)}>{ime}</button>)}
      </div>
      {p ? (
        <>
          <ol className="tok" aria-label={`Pitanje ${i + 1} od ${pitanja.length}`}>
            {pitanja.map((x, k) => <li key={x.kljuc} data-ishod={k < ishodi.length ? (ishodi[k] ? 'da' : 'ne') : k === i ? 'sad' : undefined} />)}
          </ol>
          <p className="meta">Pronađi na telu</p>
          <h2 className="naslov">{p.naslov}</h2>
          <div aria-live="polite">
            {gotovo ? (
              <>
                <p className="ishod" data-n={gotovo}>{gotovo === 'pokazan' ? 'Evo gde je.' : promasaj.length ? 'Tačno.' : 'Tačno, iz prve.'}</p>
                <p className="radi">{ANATOMIJA.get(p.ids[0])?.radi}</p>
              </>
            ) : promasaj.length ? (
              <p className="ishod" data-n="promasaj">To je {promasaj.at(-1)!.toLowerCase()}. Probaj ponovo.</p>
            ) : (
              <p className="radi">Okreni telo ako treba, pa klikni mišić.</p>
            )}
          </div>
          <div className="dugmad">
            {gotovo
              ? <button ref={dalje} type="button" className="puno" onClick={sledece}>{i + 1 < pitanja.length ? 'Dalje' : 'Rezultat'}</button>
              : <button type="button" onClick={() => zavrsi('pokazan', false)}>Pokaži mi</button>}
          </div>
        </>
      ) : (
        <>
          <h2 className="naslov">{izPrve} od {pitanja.length} iz prve</h2>
          {izPrve < pitanja.length ? (
            <section>
              <h3>Ponovi ove</h3>
              <ul className="vezbe">
                {pitanja.filter((_, k) => !ishodi[k]).map((x) => (
                  <li key={x.kljuc}><button type="button" onClick={() => naMisic(x.ids[0])}>{x.naslov}</button></li>
                ))}
              </ul>
            </section>
          ) : <p className="radi">Bez ijedne greške. Probaj dublji sloj.</p>}
          <div className="dugmad">
            <button type="button" className="puno" onClick={() => kreni(sloj)}>Još jednom</button>
            <button type="button" onClick={naKraj}>Završi</button>
          </div>
        </>
      )}
    </div>
  )
}
