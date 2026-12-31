import { useEffect, useMemo, useRef } from 'react'
import type { Deo } from './figura/Figura'
import { glave, MISICI, nazivGrupe, nazivObrasca, nazivOpreme, nivo, stavke, vezbeZaMisic, type Nivo, type Stavka, type Vezba } from './podaci'
import { ANATOMIJA } from './podaci/anatomija'
import type { Tab } from './Tabovi'
import { imaPokret, opis } from './vezbe'

interface Svojstva {
  tab: Tab
  vezba: Vezba | null
  misic: string | null
  deo: Deo | null
  naMisic: (id: string | null) => void
  naVezbu: (v: Vezba) => void
  /** isti mišić u drugom tabu */
  naTab: (t: Tab) => void
  naNadletanje: (ids: string[]) => void
  nazad: () => void
  oznakaNazad: string
  /** početni i krajnji položaj, ako model izvodi vežbu */
  slike: ImageData[]
  spust?: boolean
  naSliku: (t: number) => void
}
const NIVOI: [Nivo, string][] = [['glavni', 'Glavni mišići'], ['pomocni', 'Pomoćni'], ['stabilizatori', 'Stabilizatori']]

const ispod = (x: Stavka) => x.sloj > 1 && !x.ids.includes('rectus_abdominis')

export function Detalj(p: Svojstva) {
  return (
    <>
      <button type="button" className="nazad" onClick={p.nazad}>{p.oznakaNazad}</button>
      {p.misic ? <OMisicu {...p} misic={p.misic} /> : p.vezba && <OVezbi {...p} vezba={p.vezba} />}
    </>
  )
}

/** krajnji položaji: kod potiska i čučnja teg se prvo spušta */
export const KRAJEVI = (spust?: boolean) => (spust ? ['Gore', 'Dole'] : ['Početak', 'Kraj'])

function Slicica({ slika, naziv, naKlik }: { slika: ImageData; naziv: string; naKlik: () => void }) {
  const platno = useRef<HTMLCanvasElement>(null)
  useEffect(() => platno.current?.getContext('2d')?.putImageData(slika, 0, 0), [slika])
  return (
    <button type="button" onClick={naKlik}>
      <canvas ref={platno} width={slika.width} height={slika.height} aria-hidden="true" />
      {naziv}
    </button>
  )
}

function OVezbi({ vezba, naMisic, naNadletanje, slike, spust, naSliku }: Svojstva & { vezba: Vezba }) {
  const s = useMemo(() => stavke(vezba.m), [vezba])
  return (
    <div className="sadrzaj">
      <h2 className="naslov">{vezba.naziv}</h2>
      <p className="podnaslov">{nazivObrasca(vezba.obrazac)}</p>
      <p className="meta">{nazivGrupe(vezba.grupa)}, {nazivOpreme(vezba.oprema).toLowerCase()}</p>
      {slike.length > 0 && (
        <div className="izvodjenje">
          {slike.map((x, i) => <Slicica key={i} slika={x} naziv={KRAJEVI(spust)[i]} naKlik={() => naSliku(i)} />)}
          <p>{opis(vezba.naziv)}</p>
        </div>
      )}
      {vezba.neslaganje && (
        <p className="napomena">U spisku je pod „{nazivGrupe(vezba.grupa)}“, ali pokret najviše radi {s[0].naslov.toLowerCase()}{s[0].dodatak ? ` (${s[0].dodatak})` : ''}.</p>
      )}
      {NIVOI.map(([n, ime]) => {
        const l = s.filter((x) => x.nivo === n)
        return l.length > 0 && (
          <section key={n} data-nivo={n}>
            <h3>{ime}</h3>
            <ul className="stavke">
              {l.map((x) => (
                <li key={x.kljuc}>
                  <button type="button" onClick={() => naMisic(x.ids[0])} onPointerEnter={() => naNadletanje(x.ids)} onPointerLeave={() => naNadletanje([])}>
                    <span>{x.naslov}{(x.dodatak || ispod(x)) && <small>{[x.dodatak, ispod(x) && 'ispod površine'].filter(Boolean).join(', ')}</small>}</span>
                    <i className="snaga" aria-hidden="true" style={{ '--j': x.jacina } as React.CSSProperties} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

const ULOGA: Record<Nivo, string> = { glavni: 'glavni mišić', pomocni: 'pomoćni mišić', stabilizatori: 'stabilizator' }
const DUBINA: Record<number, string> = { 1: 'površinski sloj', 2: 'srednji sloj', 3: 'duboki sloj', 4: 'skelet' }

function OMisicu({ tab, misic, deo, vezba, naMisic, naVezbu, naNadletanje, naTab }: Svojstva & { misic: string }) {
  const m = MISICI.get(misic)
  const a = ANATOMIJA.get(misic)
  const po = useMemo(() => vezbeZaMisic(misic), [misic])
  const naziv = m?.sr ?? deo?.sr
  if (!naziv) return <div className="sadrzaj"><p className="prazno">Ovaj deo tela ne postoji u atlasu.</p></div>
  const ukupno = po.glavni.length + po.pomocni.length
  const ostale = glave(misic).filter((id) => id !== misic)
  const jacina = vezba?.m[misic]
  return (
    <div className="sadrzaj">
      <h2 className="naslov">{naziv}</h2>
      <p className="podnaslov"><i lang="la">{m?.la ?? deo?.la}</i></p>
      <p className="meta">{m ? `${m.regija}, ${DUBINA[m.sloj]}` : deo?.kind === 'kost' ? 'kost' : 'vezivno tkivo'}</p>
      {vezba && <p className="uloga">{jacina === undefined ? 'U ovoj vežbi ne radi.' : `U ovoj vežbi: ${ULOGA[nivo(jacina)]}.`}</p>}
      {a && <p className="radi">{a.radi}</p>}
      {tab === 'misici' ? (
        <>
          {a && (
            <dl className="gradja">
              <dt>Polazi</dt><dd>{a.polazi}</dd>
              <dt>Pripaja se</dt><dd>{a.pripoj}</dd>
              {a.zivac && <><dt>Živac</dt><dd>{a.zivac}</dd></>}
            </dl>
          )}
          {m && (ukupno
            ? <button type="button" className="most" onClick={() => naTab('vezbe')}>Vežbe za ovaj mišić<span>{ukupno}</span></button>
            : <p className="prazno">Nijedna vežba sa spiska ne radi ciljano ovaj mišić.</p>)}
          {ostale.length > 0 && (
            <section>
              <h3>Ostali delovi mišića</h3>
              <ul className="vezbe">
                {ostale.map((id) => (
                  <li key={id}><button type="button" onClick={() => naMisic(id)} onPointerEnter={() => naNadletanje([id])} onPointerLeave={() => naNadletanje([])}>{MISICI.get(id)!.sr.split(', ')[1]}</button></li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : (
        <>
          {m && <button type="button" className="most" onClick={() => naTab('misici')}>Polazište, pripoj i živac</button>}
          {m && !ukupno && <p className="prazno">Nijedna vežba sa spiska ne radi ciljano ovaj mišić.</p>}
          {([['glavni', 'Glavni mišić u'], ['pomocni', 'Pomaže u']] as const).map(([n, ime]) => po[n].length > 0 && (
            <section key={n}>
              <h3>{ime}<span>{po[n].length}</span></h3>
              <ul className="vezbe">
                {po[n].map((v) => (
                  <li key={v.slug}>
                    <button type="button" aria-current={v === vezba || undefined} onClick={() => naVezbu(v)}>
                      {imaPokret(v.naziv) && <i className="znak" role="img" aria-label="pokret" />}{v.naziv}<small>{nazivOpreme(v.oprema)}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  )
}
