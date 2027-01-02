import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Detalj } from './Detalj'
import { Figura, SAKA, type Deo, type Pogled } from './figura/Figura'
import { Natpisi, type Natpis } from './figura/Natpisi'
import { Izvori } from './Izvori'
import { atlasNatpisi, MISICI, nivo, PO_SLUGU, stavke, type Stavka, type Vezba } from './podaci'
import { Pokret } from './Pokret'
import { Provera } from './Provera'
import { Spisak } from './Spisak'
import { SpisakMisica } from './SpisakMisica'
import { Tabovi, type Tab } from './Tabovi'
import { izvedba } from './vezbe'

const POGLEDI: [Pogled, string][] = [['spreda', 'Spreda'], ['otpozadi', 'Otpozadi'], ['levo', 'Levi bok'], ['desno', 'Desni bok']]
const SLOJEVI: [number, string][] = [[1, 'Površinski'], [2, 'Srednji'], [3, 'Duboki'], [4, 'Skelet']]

interface Izbor {
  tab: Tab
  vezba: Vezba | null
  misic: string | null
  /** provera znanja, samo u tabu Mišići */
  provera?: boolean
}
const POCETAK: Record<Tab, Izbor> = { misici: { tab: 'misici', vezba: null, misic: null }, vezbe: { tab: 'vezbe', vezba: null, misic: null } }
// #misic/x i #provera su u tabu Mišići; #vezbe, #vezbe/x (vežbe za mišić x) i #vezba/naziv/x u tabu Vežbe
const izAdrese = (): Izbor => {
  const [vrsta, a, b] = decodeURIComponent(location.hash.slice(1)).split('/')
  if (vrsta === 'vezba') return { tab: 'vezbe', vezba: PO_SLUGU.get(a) ?? null, misic: b || null }
  if (vrsta === 'vezbe') return { tab: 'vezbe', vezba: null, misic: a || null }
  if (vrsta === 'provera') return { ...POCETAK.misici, provera: true }
  return { tab: 'misici', vezba: null, misic: vrsta === 'misic' && a ? a : null }
}
const uAdresu = ({ tab, vezba, misic, provera }: Izbor) =>
  vezba ? `#vezba/${vezba.slug}${misic ? `/${misic}` : ''}`
  : tab === 'vezbe' ? `#vezbe${misic ? `/${misic}` : ''}`
  : provera ? '#provera'
  : misic ? `#misic/${misic}` : location.pathname + location.search

type Sirina = 'telefon' | 'srednji' | 'sirok'
// uspravan tablet dobija isti raspored kao telefon, a vodoravan telefon papir sa strane
const mera = (): Sirina => (innerWidth < 790 || (innerWidth < 960 && innerHeight > innerWidth) ? 'telefon' : innerWidth < 1300 ? 'srednji' : 'sirok')
const mirno = () => matchMedia('(prefers-reduced-motion: reduce)').matches
declare global {
  interface Window {
    /** pun ili lakši model, izabran u index.html */
    modelTela: string
  }
}

export function App() {
  const platno = useRef<HTMLCanvasElement>(null)
  const slojNatpisa = useRef<HTMLDivElement>(null)
  const fig = useRef<Figura | null>(null)
  const nat = useRef<Natpisi | null>(null)
  const [ucitano, setUcitano] = useState(0)
  const [spremno, setSpremno] = useState(false)
  const [greska, setGreska] = useState('')
  const [izbor, setIzbor] = useState<Izbor>(izAdrese)
  const [sloj, setSloj] = useState(1)
  const [pogled, setPogled] = useState<Pogled | null>('spreda')
  const [natpisi, setNatpisi] = useState(true)
  const [sirina, setSirina] = useState<Sirina>(mera)
  const [visina, setVisina] = useState(innerHeight)
  const [siroko, setSiroko] = useState(false)
  const [oblak, setOblak] = useState<{ d: Deo; x: number; y: number } | null>(null)
  const [izvori, setIzvori] = useState(false)
  const [ide, setIde] = useState(false)
  const [slike, setSlike] = useState<ImageData[]>([])
  const [odgovor, setOdgovor] = useState<Stavka | null>(null)
  const klikProvere = useRef<((id: string | null) => void) | null>(null)
  const { tab, vezba, misic } = izbor
  const provera = !!izbor.provera
  const pokret = useMemo(() => (vezba ? izvedba(vezba.naziv) : null), [vezba])
  const slojRef = useRef(sloj)
  slojRef.current = sloj

  const poslednje = useRef({ ...POCETAK })
  const idi = useCallback((n: Izbor, zameni = false) => {
    setIzbor(n)
    history[zameni ? 'replaceState' : 'pushState'](null, '', uAdresu(n))
  }, [])
  const izborRef = useRef(izbor)
  izborRef.current = izbor
  if (!izbor.provera) poslednje.current[izbor.tab] = izbor
  const biraMisic = useCallback((id: string | null) => idi({ tab: izborRef.current.tab, vezba: izborRef.current.vezba, misic: id }), [idi])
  // drugi tab se otvara tamo gde je ostavljen, a dodir na tekući vraća na njegov spisak
  const naTab = (t: Tab) => {
    if (t !== tab) idi(poslednje.current[t])
    else if (vezba || misic || provera) idi(POCETAK[t])
  }

  useEffect(() => {
    const nazad = () => setIzbor(izAdrese())
    const promena = () => {
      setSirina(mera())
      setVisina(innerHeight)
    }
    addEventListener('popstate', nazad)
    addEventListener('resize', promena)
    return () => {
      removeEventListener('popstate', nazad)
      removeEventListener('resize', promena)
    }
  }, [])

  // ---- 3D
  useEffect(() => {
    let f: Figura
    try {
      f = new Figura(platno.current!)
    } catch {
      setGreska('Pregledač ne može da prikaže 3D. Uključi hardversko ubrzanje ili otvori stranicu u novijem Chrome, Safari ili Firefox pregledaču.')
      return
    }
    f.pulsira = !mirno()
    const n = new Natpisi(f, slojNatpisa.current!, (x) => klikProvere.current || biraMisic(x.ids[0]))
    fig.current = f
    nat.current = n
    f.naPromenu = (sveze) => n.osvezi(sveze)
    f.naNadletanje = (d, x, y) => {
      const v = d && d.kindCode !== 6 && d.id !== SAKA ? d : null
      f.nadleti(v ? [v.id] : [])
      platno.current!.style.cursor = v ? 'pointer' : 'grab'
      setOblak(v && !klikProvere.current ? { d: v, x, y } : null)
    }
    f.naKlik = (d) => {
      setOblak(null)
      const id = d && d.kindCode !== 6 && d.id !== SAKA ? d.id : null
      if (klikProvere.current) klikProvere.current(id)
      else if (id) biraMisic(id)
      else if (izborRef.current.misic) biraMisic(null)
    }
    f.naOkretanje = () => setPogled(null)
    const b = import.meta.env.BASE_URL
    const model = `${b}model/${window.modelTela}`
    f.ucitaj(`${model}.glb`, `${model}.json`, setUcitano)
      .then(() => {
        setSpremno(true)
        Object.assign(window, { spremno: true, figura: f })
      })
      .catch(() => setGreska('Model nije učitan. Proveri vezu i osveži stranicu.'))
    return () => {
      n.unisti()
      f.unisti()
    }
  }, [biraMisic])

  useEffect(() => {
    const traka = pokret ? 40 : 0
    const m = {
      telefon: { levo: 0, desno: 0, gore: 8, dole: 52 + traka, natpisi: 58 },
      srednji: { levo: 320, desno: 0, gore: 20, dole: 72 + traka, natpisi: 104 },
      sirok: { levo: 336, desno: 312, gore: 20, dole: 72 + traka, natpisi: 104 },
    }[sirina]
    fig.current?.postaviMargine(m)
    if (nat.current) {
      nat.current.sirina = sirina === 'telefon' ? 104 : 150
      nat.current.najvise = sirina === 'telefon' ? 8 : 18
    }
  }, [sirina, sirina === 'telefon' ? visina : 0, !!pokret])

  useEffect(() => {
    if (fig.current) fig.current.zaklonjen = sirina === 'telefon' && siroko
  }, [sirina, siroko])

  // ---- izbor -> figura
  useEffect(() => {
    const f = fig.current
    if (!spremno || !f) return
    const aktivno = vezba ? vezba.m : misic && MISICI.has(misic) ? { [misic]: 1 } : {}
    f.postaviAktivnost(aktivno)
    f.izaberi(vezba ? misic : null)
    const drugiStav = f.izvodi(pokret)
    if (drugiStav && !mirno()) platno.current!.animate([{ opacity: 0 }, { opacity: 1 }], 320)
    if (misic) {
      const d = f.poId.get(misic) ?? []
      const najplici = Math.min(...d.map((x) => x.layer))
      if (d.length) {
        const s = misic === 'rectus_abdominis' && slojRef.current <= 2 ? slojRef.current : najplici
        f.postaviSloj(s)
        setSloj(s)
        f.kadrirajDelove([misic], 0.32)
        setPogled(null)
      }
    } else if (vezba) {
      const g = stavke(vezba.m).filter((s) => s.nivo === 'glavni')
      const s = g.some((x) => x.sloj === 1 || x.ids.includes('rectus_abdominis')) ? 1 : Math.min(...g.map((x) => x.sloj))
      f.postaviSloj(s)
      setSloj(s)
      if (pokret) f.vezbaUKadar(drugiStav)
      else f.kadrirajDelove(g.flatMap((s) => s.ids), 0, drugiStav)
      setPogled(null)
    } else {
      setSloj(1)
      f.uKadar('spreda', drugiStav)
      setPogled('spreda')
    }
    if (drugiStav) {
      setSlike(pokret ? [0, 1].map((t) => f.slicica(t, 400, 440)) : [])
      const pusti = !!pokret && !mirno()
      f.pusti(pusti)
      setIde(pusti)
    }
  }, [vezba, misic, spremno, pokret, provera])

  const naOdgovor = useCallback((s: Stavka | null, priblizi = false) => {
    const f = fig.current
    setOdgovor(s)
    f?.postaviAktivnost(s ? Object.fromEntries(s.ids.map((id) => [id, 1])) : {})
    if (!s || !priblizi) return
    f?.kadrirajDelove(s.ids, 0.1)
    setPogled(null)
  }, [])
  useEffect(() => {
    if (!provera) setOdgovor(null)
  }, [provera])

  useEffect(() => fig.current?.postaviSloj(sloj), [sloj, spremno])

  const lista = useMemo<Natpis[]>(() => {
    if (provera) return odgovor ? [{ kljuc: odgovor.kljuc, ids: odgovor.ids, naslov: odgovor.naslov, jacina: 1 }] : []
    if (!natpisi || !spremno) return []
    if (vezba) return stavke(vezba.m).filter((s) => s.nivo !== 'stabilizatori' || (misic && s.ids.includes(misic))).map((s) => (s.ids.length > 2 && s.dodatak ? { ...s, dodatak: undefined } : s))
    const deo = misic ? fig.current?.poId.get(misic)?.[0] : null
    if (deo) return [{ kljuc: deo.id, ids: [deo.id], naslov: deo.sr, jacina: 1 }]
    if (sloj < 4) return atlasNatpisi(sloj)
    return fig.current!.delovi
      .filter((d) => d.kindCode === 3 && d.id !== 'zubi')
      .map((d) => ({ kljuc: d.id, ids: [d.id], naslov: d.sr, jacina: Math.min(0.7, d.box[1][1] - d.box[0][1]) }))
  }, [vezba, misic, sloj, natpisi, spremno, provera, odgovor])
  useEffect(() => nat.current?.postavi(lista), [lista])

  const jedanPanel = sirina !== 'sirok'
  const imaDetalj = !!(vezba || misic || provera)
  const naSpisak = `Spisak ${tab === 'misici' ? 'mišića' : 'vežbi'}`
  const detalj = provera ? (
    <>
      <button type="button" className="nazad" onClick={() => idi(POCETAK.misici)}>{jedanPanel ? naSpisak : 'Ceo atlas'}</button>
      <Provera klik={klikProvere} naSloj={setSloj} naOdgovor={naOdgovor} naMisic={(id) => idi({ ...POCETAK.misici, misic: id })} naKraj={() => idi(POCETAK.misici)} />
    </>
  ) : (
    <Detalj
      tab={tab}
      vezba={vezba}
      misic={misic}
      deo={spremno && misic ? (fig.current?.poId.get(misic)?.[0] ?? null) : null}
      naMisic={biraMisic}
      naVezbu={(v) => idi({ tab: 'vezbe', vezba: v, misic: null })}
      naTab={(t) => idi({ tab: t, vezba: null, misic })}
      naNadletanje={(ids) => fig.current?.nadleti(ids)}
      nazad={() => idi(vezba && misic ? { tab, vezba, misic: null } : POCETAK[tab])}
      slike={slike}
      spust={pokret?.spust}
      naSliku={(t) => { fig.current?.stani(t); setIde(false) }}
      oznakaNazad={vezba && misic ? vezba.naziv : jedanPanel ? naSpisak : 'Ceo atlas'}
    />
  )
  const jacina = oblak && vezba ? vezba.m[oblak.d.id] : undefined

  return (
    <div className="strana" data-sirina={sirina} data-siroko={siroko || undefined}>
      <main className="tabla" aria-label="3D prikaz tela">
        <canvas ref={platno} aria-label={vezba ? pokret ? `Izvođenje vežbe ${vezba.naziv} i mišići koji rade` : `Mišići koji rade u vežbi ${vezba.naziv}` : 'Mišići i skelet'} role="img" />
        <div className="natpisi" ref={slojNatpisa} data-pokret={pokret ? '' : undefined} />
        {oblak && (
          <div className="oblak" style={{ transform: `translate(${Math.min(oblak.x + 14, innerWidth - 230)}px, ${oblak.y + 16}px)` }}>
            {oblak.d.sr}
            {jacina !== undefined && <em>{{ glavni: 'glavni', pomocni: 'pomoćni', stabilizatori: 'stabilizator' }[nivo(jacina)]}</em>}
          </div>
        )}
        {!spremno && (
          <div className="cekanje" role="status">
            {greska || (
              <>
                Učitavam model
                <i style={{ transform: `scaleX(${Math.max(0.03, ucitano)})` }} />
              </>
            )}
          </div>
        )}
        {pokret && spremno && fig.current && (
          <Pokret figura={fig.current} ide={ide} spust={pokret.spust} naIde={(x) => { fig.current!.pusti(x); setIde(x) }} naMesto={(t) => { fig.current!.stani(t); setIde(false) }} />
        )}
        <div className="komande">
          <div role="group" aria-label="Pogled">
            {POGLEDI.slice(0, sirina === 'telefon' ? 2 : 4).map(([p, ime]) => (
              <button key={p} type="button" aria-pressed={pogled === p} onClick={() => { fig.current?.uKadar(p); setPogled(p) }}>
                {ime}
              </button>
            ))}
          </div>
          {sirina === 'telefon' ? (
            <select aria-label="Sloj" value={sloj} onChange={(e) => setSloj(+e.target.value)}>
              {SLOJEVI.map(([s, ime]) => <option key={s} value={s}>{ime}</option>)}
            </select>
          ) : (
            <div role="group" aria-label="Sloj">
              {SLOJEVI.map(([s, ime]) => (
                <button key={s} type="button" aria-pressed={sloj === s} onClick={() => setSloj(s)}>{ime}</button>
              ))}
            </div>
          )}
          <button type="button" aria-pressed={natpisi} onClick={() => setNatpisi(!natpisi)}>Natpisi</button>
        </div>
      </main>

      <aside
        className="panel levi"
        aria-label="Spisak"
        hidden={jedanPanel && imaDetalj}
        // tastatura bi prekrila nizak panel, pa pretraga traži visok
        onFocus={(e) => (e.target as HTMLElement).matches('input[type=search]') && setSiroko(true)}
      >
        {sirina === 'telefon' && <Rucka siroko={siroko} postavi={setSiroko} />}
        <h1>Telo</h1>
        <Tabovi tab={tab} naTab={naTab} />
        <div className="list" role="tabpanel" aria-label="Mišići" hidden={tab !== 'misici'}>
          <SpisakMisica
            aktivan={tab === 'misici' && !provera}
            izabran={tab === 'misici' ? misic : null}
            naMisic={(id, zameni) => { idi({ ...POCETAK.misici, misic: id }, zameni); setSiroko(false) }}
            naNadletanje={(ids) => fig.current?.nadleti(ids)}
            naSloj={(s) => !misic && !provera && setSloj(s)}
            naProveru={() => { idi({ ...POCETAK.misici, provera: true }); setSiroko(false) }}
          />
        </div>
        <div className="list" role="tabpanel" aria-label="Vežbe" hidden={tab !== 'vezbe'}>
          <Spisak
            aktivan={tab === 'vezbe'}
            izabrana={vezba}
            naVezbu={(v, zameni) => { idi({ tab: 'vezbe', vezba: v, misic: null }, zameni); setSiroko(false) }}
            naMisic={(id) => { idi({ ...POCETAK.vezbe, misic: id }); setSiroko(false) }}
          />
        </div>
        <footer><button type="button" onClick={() => setIzvori(true)}>O podacima i modelu</button></footer>
      </aside>
      {imaDetalj && (
        <aside className="panel desni" aria-label="Izabrano">
          {sirina === 'telefon' && <Rucka siroko={siroko} postavi={setSiroko} />}
          {jedanPanel && <Tabovi tab={tab} naTab={naTab} />}
          <div className="list" key={provera ? 'provera' : `${tab}/${vezba?.slug ?? misic}`}>{detalj}</div>
        </aside>
      )}
      {!imaDetalj && !jedanPanel && (
        <aside className="panel desni" aria-label="Uputstvo">
          {tab === 'misici' ? (
            <div className="uvod">
              <p>Klikni mišić na telu ili u spisku: vidiš šta radi, odakle polazi, gde se pripaja i koji ga živac pokreće.</p>
              <p>Slojevi ispod figure skidaju telo, od površinskih mišića do kostiju.</p>
              <p>Prevuci da okreneš telo, točkićem približi mesto na koje pokazuješ. Kad je telo blizu, prevuci gore ili dole da se pomeriš po njemu.</p>
              <p>Kad ih naučiš, proveri se: dobiješ naziv, a mišić pronađeš na telu.</p>
              <button type="button" className="puno" onClick={() => idi({ ...POCETAK.misici, provera: true })}>Proveri se</button>
            </div>
          ) : (
          <div className="uvod">
            <p>Izaberi vežbu sa spiska: mišići koji rade ostaju crveni, ostalo postaje mermer. Uz vežbe sa znakom <i className="znak" role="img" aria-label="pokret" /> telo pokazuje i kako se rade.</p>
            <p>Klikni mišić na telu i vidi sve vežbe koje ga rade.</p>
            <p>Prevuci da okreneš telo, točkićem približi mesto na koje pokazuješ. Kad je telo blizu, prevuci gore ili dole da se pomeriš po njemu.</p>
            <p>Strelice gore i dole listaju vežbe.</p>
            <ul className="legenda">
              <li data-n="glavni">Glavni mišić</li>
              <li data-n="pomocni">Pomoćni</li>
              <li data-n="stabilizatori">Stabilizator</li>
              <li data-n="miruje">Ne radi</li>
            </ul>
          </div>
          )}
        </aside>
      )}
      {izvori && <Izvori zatvori={() => setIzvori(false)} />}
    </div>
  )
}

/** dodir menja visinu panela, a može i da se povuče gore ili dole */
function Rucka({ siroko, postavi }: { siroko: boolean; postavi: (siroko: boolean) => void }) {
  const od = useRef(0)
  const povuceno = useRef(false)
  return (
    <button
      type="button"
      className="rucka"
      aria-expanded={siroko}
      aria-label={siroko ? 'Smanji panel' : 'Proširi panel'}
      onPointerDown={(e) => {
        od.current = e.clientY
        povuceno.current = false
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const d = e.clientY - od.current
        if (povuceno.current || !e.currentTarget.hasPointerCapture(e.pointerId) || Math.abs(d) < 24) return
        povuceno.current = true
        postavi(d < 0)
      }}
      onClick={() => povuceno.current || postavi(!siroko)}
    />
  )
}
