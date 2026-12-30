import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Detalj } from './Detalj'
import { Figura, type Deo, type Pogled } from './figura/Figura'
import { Natpisi, type Natpis } from './figura/Natpisi'
import { Izvori } from './Izvori'
import { atlasNatpisi, MISICI, nivo, PO_SLUGU, stavke, type Vezba } from './podaci'
import { Spisak } from './Spisak'

const POGLEDI: [Pogled, string][] = [['spreda', 'Spreda'], ['otpozadi', 'Otpozadi'], ['levo', 'Levi bok'], ['desno', 'Desni bok']]
const SLOJEVI: [number, string][] = [[1, 'Površinski'], [2, 'Srednji'], [3, 'Duboki'], [4, 'Skelet']]

interface Izbor {
  vezba: Vezba | null
  misic: string | null
}
const izAdrese = (): Izbor => {
  const [vrsta, a, b] = decodeURIComponent(location.hash.slice(1)).split('/')
  if (vrsta === 'vezba') return { vezba: PO_SLUGU.get(a) ?? null, misic: b || null }
  return { vezba: null, misic: vrsta === 'misic' && a ? a : null }
}
const uAdresu = ({ vezba, misic }: Izbor) =>
  vezba ? `#vezba/${vezba.slug}${misic ? `/${misic}` : ''}` : misic ? `#misic/${misic}` : location.pathname + location.search

type Sirina = 'telefon' | 'srednji' | 'sirok'
const mera = (): Sirina => (innerWidth < 760 ? 'telefon' : innerWidth < 1200 ? 'srednji' : 'sirok')
const lakModel = () => {
  const m = new URLSearchParams(location.search).get('model')
  if (m) return m === 'lak'
  return matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820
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
  const { vezba, misic } = izbor
  const slojRef = useRef(sloj)
  slojRef.current = sloj

  const idi = useCallback((n: Izbor, zameni = false) => {
    setIzbor(n)
    history[zameni ? 'replaceState' : 'pushState'](null, '', uAdresu(n))
  }, [])
  const izborRef = useRef(izbor)
  izborRef.current = izbor
  const biraMisic = useCallback((id: string | null) => idi({ vezba: izborRef.current.vezba, misic: id }), [idi])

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
    f.pulsira = !matchMedia('(prefers-reduced-motion: reduce)').matches
    const n = new Natpisi(f, slojNatpisa.current!, (x) => biraMisic(x.ids[0]))
    fig.current = f
    nat.current = n
    f.naPromenu = (sveze) => n.osvezi(sveze)
    f.naNadletanje = (d, x, y) => {
      const v = d && d.kindCode !== 6 ? d : null
      f.nadleti(v ? [v.id] : [])
      platno.current!.style.cursor = v ? 'pointer' : 'grab'
      setOblak(v ? { d: v, x, y } : null)
    }
    f.naKlik = (d) => {
      setOblak(null)
      if (d && d.kindCode !== 6) biraMisic(d.id)
      else if (izborRef.current.misic) biraMisic(null)
    }
    f.naOkretanje = () => setPogled(null)
    const b = import.meta.env.BASE_URL
    const model = `${b}model/${lakModel() ? 'telo-lak' : 'telo'}`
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
    const m = {
      telefon: { levo: 0, desno: 0, gore: 8, dole: Math.round(visina * 0.46) + 52 },
      srednji: { levo: 320, desno: 0, gore: 20, dole: 72 },
      sirok: { levo: 336, desno: 312, gore: 20, dole: 72 },
    }[sirina]
    fig.current?.postaviMargine(m)
    if (nat.current) {
      nat.current.sirina = sirina === 'telefon' ? 104 : 150
      nat.current.najvise = sirina === 'telefon' ? 8 : 18
    }
  }, [sirina, sirina === 'telefon' ? visina : 0])

  // ---- izbor -> figura
  useEffect(() => {
    const f = fig.current
    if (!spremno || !f) return
    const aktivno = vezba ? vezba.m : misic && MISICI.has(misic) ? { [misic]: 1 } : {}
    f.postaviAktivnost(aktivno)
    f.izaberi(vezba ? misic : null)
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
      f.kadrirajDelove(g.flatMap((s) => s.ids))
      setPogled(null)
    } else {
      setSloj(1)
      f.uKadar('spreda')
      setPogled('spreda')
    }
  }, [vezba, misic, spremno])

  useEffect(() => fig.current?.postaviSloj(sloj), [sloj, spremno])

  const lista = useMemo<Natpis[]>(() => {
    if (!natpisi || !spremno) return []
    if (vezba) return stavke(vezba.m).filter((s) => s.nivo !== 'stabilizatori' || (misic && s.ids.includes(misic))).map((s) => (s.ids.length > 2 && s.dodatak ? { ...s, dodatak: undefined } : s))
    const deo = misic ? fig.current?.poId.get(misic)?.[0] : null
    if (deo) return [{ kljuc: deo.id, ids: [deo.id], naslov: deo.sr, jacina: 1 }]
    if (sloj < 4) return atlasNatpisi(sloj)
    return fig.current!.delovi
      .filter((d) => d.kindCode === 3 && d.id !== 'zubi')
      .map((d) => ({ kljuc: d.id, ids: [d.id], naslov: d.sr, jacina: Math.min(0.7, d.box[1][1] - d.box[0][1]) }))
  }, [vezba, misic, sloj, natpisi, spremno])
  useEffect(() => nat.current?.postavi(lista), [lista])

  const jedanPanel = sirina !== 'sirok'
  const imaDetalj = !!(vezba || misic)
  const detalj = (
    <Detalj
      vezba={vezba}
      misic={misic}
      deo={spremno && misic ? (fig.current?.poId.get(misic)?.[0] ?? null) : null}
      naMisic={biraMisic}
      naVezbu={(v) => idi({ vezba: v, misic: null })}
      naNadletanje={(ids) => fig.current?.nadleti(ids)}
      nazad={() => idi(vezba && misic ? { vezba, misic: null } : { vezba: null, misic: null })}
      oznakaNazad={vezba && misic ? vezba.naziv : jedanPanel ? 'Spisak vežbi' : 'Ceo atlas'}
    />
  )
  const jacina = oblak && vezba ? vezba.m[oblak.d.id] : undefined

  return (
    <div className="strana" data-sirina={sirina} data-siroko={siroko || undefined}>
      <main className="tabla" aria-label="3D prikaz tela">
        <canvas ref={platno} aria-label={vezba ? `Mišići koji rade u vežbi ${vezba.naziv}` : 'Mišići i skelet'} role="img" />
        <div className="natpisi" ref={slojNatpisa} />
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

      <aside className="panel levi" aria-label="Vežbe" hidden={jedanPanel && imaDetalj}>
        {sirina === 'telefon' && <Rucka siroko={siroko} naKlik={() => setSiroko(!siroko)} />}
        <Spisak izabrana={vezba} naVezbu={(v, zameni) => { idi({ vezba: v, misic: null }, zameni); setSiroko(false) }} naMisic={(id) => { idi({ vezba: null, misic: id }); setSiroko(false) }} naIzvore={() => setIzvori(true)} />
      </aside>
      {imaDetalj && (
        <aside className="panel desni" aria-label="Izabrano" key={vezba?.slug ?? misic}>
          {sirina === 'telefon' && <Rucka siroko={siroko} naKlik={() => setSiroko(!siroko)} />}
          {detalj}
        </aside>
      )}
      {!imaDetalj && !jedanPanel && (
        <aside className="panel desni" aria-label="Uputstvo">
          <div className="uvod">
            <p>Izaberi vežbu sa spiska: mišići koji rade ostaju crveni, ostalo postaje mermer.</p>
            <p>Klikni mišić na telu i vidi sve vežbe koje ga rade.</p>
            <p>Prevuci da okreneš telo, točkićem približi. Strelice gore i dole listaju vežbe.</p>
            <ul className="legenda">
              <li data-n="glavni">Glavni mišić</li>
              <li data-n="pomocni">Pomoćni</li>
              <li data-n="stabilizatori">Stabilizator</li>
              <li data-n="miruje">Ne radi</li>
            </ul>
          </div>
        </aside>
      )}
      {izvori && <Izvori zatvori={() => setIzvori(false)} />}
    </div>
  )
}

function Rucka({ siroko, naKlik }: { siroko: boolean; naKlik: () => void }) {
  return <button type="button" className="rucka" aria-expanded={siroko} aria-label={siroko ? 'Smanji panel' : 'Proširi panel'} onClick={naKlik} />
}
