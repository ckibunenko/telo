import { useMemo } from 'react'
import type { Deo } from './figura/Figura'
import { MISICI, nazivGrupe, nazivObrasca, nazivOpreme, stavke, vezbeZaMisic, type Nivo, type Stavka, type Vezba } from './podaci'

interface Svojstva {
  vezba: Vezba | null
  misic: string | null
  deo: Deo | null
  naMisic: (id: string | null) => void
  naVezbu: (v: Vezba) => void
  naNadletanje: (ids: string[]) => void
  nazad: () => void
  oznakaNazad: string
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

function OVezbi({ vezba, naMisic, naNadletanje }: Svojstva & { vezba: Vezba }) {
  const s = useMemo(() => stavke(vezba.m), [vezba])
  return (
    <div className="sadrzaj">
      <h2 className="naslov">{vezba.naziv}</h2>
      <p className="podnaslov">{nazivObrasca(vezba.obrazac)}</p>
      <p className="meta">{nazivGrupe(vezba.grupa)}, {nazivOpreme(vezba.oprema).toLowerCase()}</p>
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

const DUBINA: Record<number, string> = { 1: 'površinski sloj', 2: 'srednji sloj', 3: 'duboki sloj', 4: 'skelet' }

function OMisicu({ misic, deo, vezba, naVezbu }: Svojstva & { misic: string }) {
  const m = MISICI.get(misic)
  const po = useMemo(() => vezbeZaMisic(misic), [misic])
  const naziv = m?.sr ?? deo?.sr
  if (!naziv) return <div className="sadrzaj"><p>Ovaj deo tela ne postoji u atlasu.</p></div>
  const ukupno = po.glavni.length + po.pomocni.length
  return (
    <div className="sadrzaj">
      <h2 className="naslov">{naziv}</h2>
      <p className="podnaslov"><i lang="la">{m?.la ?? deo?.la}</i></p>
      <p className="meta">{m ? `${m.regija}, ${DUBINA[m.sloj]}` : deo?.kind === 'kost' ? 'kost' : 'vezivno tkivo'}</p>
      {m && !ukupno && <p className="prazno">Nijedna vežba sa spiska ne radi ciljano ovaj mišić.</p>}
      {([['glavni', 'Glavni mišić u'], ['pomocni', 'Pomaže u']] as const).map(([n, ime]) => po[n].length > 0 && (
        <section key={n}>
          <h3>{ime}<span>{po[n].length}</span></h3>
          <ul className="vezbe">
            {po[n].map((v) => (
              <li key={v.slug}>
                <button type="button" aria-current={v === vezba || undefined} onClick={() => naVezbu(v)}>{v.naziv}<small>{nazivOpreme(v.oprema)}</small></button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
