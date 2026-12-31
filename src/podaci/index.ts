import sirovo from './vezbe.json'

export interface Misic {
  id: string
  sr: string
  la: string
  regija: string
  sloj: number
}
export interface Vezba {
  slug: string
  naziv: string
  grupa: string
  oprema: string
  obrazac: string
  /** jačina rada po mišiću, 0-1 */
  m: Record<string, number>
  /** grupa iz baze ne odgovara mišiću koji u pokretu najviše radi */
  neslaganje: boolean
  trazi: string
}
export type Nivo = 'glavni' | 'pomocni' | 'stabilizatori'
/** mišić ili više glava istog mišića koje rade podjednako */
export interface Stavka {
  kljuc: string
  ids: string[]
  naslov: string
  dodatak?: string
  jacina: number
  nivo: Nivo
  sloj: number
}

const podaci = sirovo as unknown as {
  grupe: Record<string, string>
  oprema: Record<string, string>
  misici: Record<string, Omit<Misic, 'id'>>
  obrasci: Record<string, { naziv: string; m: Record<string, number> }>
  vezbe: [string, string, string, string, number][]
}

/** mala slova bez kvačica: "Šipka" i "sipka" su isto, "đ" se piše i kao "dj" */
export const uprosti = (s: string) =>
  s.toLowerCase().replace(/đ/g, 'dj').normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const slug = (s: string) => uprosti(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export const GRUPE = Object.entries(podaci.grupe).map(([id, naziv]) => ({ id, naziv }))
export const OPREMA = Object.entries(podaci.oprema).map(([id, naziv]) => ({ id, naziv }))
export const nazivGrupe = (id: string) => podaci.grupe[id]
export const nazivOpreme = (id: string) => podaci.oprema[id]
export const nazivObrasca = (id: string) => podaci.obrasci[id].naziv

export const MISICI = new Map<string, Misic>(Object.entries(podaci.misici).map(([id, m]) => [id, { id, ...m }]))

export const VEZBE: Vezba[] = podaci.vezbe.map(([naziv, grupa, oprema, obrazac, n]) => ({
  slug: slug(naziv),
  naziv,
  grupa,
  oprema,
  obrazac,
  m: podaci.obrasci[obrazac].m,
  neslaganje: n === 1,
  trazi: uprosti(`${naziv} ${podaci.grupe[grupa]} ${podaci.oprema[oprema]} ${podaci.obrasci[obrazac].naziv} ${oprema}`),
}))
export const PO_SLUGU = new Map(VEZBE.map((v) => [v.slug, v]))

export const nivo = (j: number): Nivo => (j >= 0.75 ? 'glavni' : j >= 0.35 ? 'pomocni' : 'stabilizatori')

/** reči upita bez završnog samoglasnika, da padež ne smeta: "kosa" nalazi i "kose klupe" */
const koreni = (upit: string) =>
  uprosti(upit).split(/\s+/).filter(Boolean).map((r) => (r.length > 3 ? r.replace(/[aeiou]$/, '') : r))

export function pretrazi(upit: string, grupa = '', oprema = ''): Vezba[] {
  const reci = koreni(upit)
  return VEZBE.filter(
    (v) => (!grupa || v.grupa === grupa) && (!oprema || v.oprema === oprema) && reci.every((r) => v.trazi.includes(r)),
  )
}

export function pretraziMisice(upit: string, najvise = 5): Misic[] {
  const reci = koreni(upit)
  if (!reci.length || reci.join('').length < 3) return []
  return [...MISICI.values()].filter((m) => reci.every((r) => uprosti(`${m.sr} ${m.la}`).includes(r))).slice(0, najvise)
}

export const REGIJE = [...new Set([...MISICI.values()].map((m) => m.regija))]

/** spisak za učenje: naziv, latinski naziv, deo tela i ime celine kojoj mišić pripada */
export function izdvojMisice(upit: string, regija = '', sloj = 0): Misic[] {
  const reci = koreni(upit)
  return [...MISICI.values()].filter(
    (m) => (!regija || m.regija === regija) && (!sloj || m.sloj === sloj) && reci.every((r) => traziMisic.get(m.id)!.includes(r)),
  )
}

const PORODICE = new Map<string, string[]>()
for (const m of MISICI.values()) {
  const ime = m.sr.split(', ')[0]
  PORODICE.set(ime, [...(PORODICE.get(ime) ?? []), m.id])
}

/** srodni mišići koji se u vežbi čitaju kao celina */
const SKUPOVI = new Map<string, string[]>([
  ['Četvoroglavi mišić buta', ['rectus_femoris', 'vastus_lateralis', 'vastus_medialis', 'vastus_intermedius']],
  ['Mišići zadnje lože', ['biceps_femoris_duga', 'biceps_femoris_kratka', 'semitendinosus', 'semimembranosus']],
  ['Privodioci buta', ['adductor_longus', 'adductor_brevis', 'adductor_magnus', 'gracilis', 'pectineus']],
  ['Opružač kičme', ['iliocostalis', 'longissimus', 'spinalis']],
  ['Rombasti mišići', ['rhomboid_major', 'rhomboid_minor']],
  ['Slabinsko-bedreni mišić', ['psoas', 'iliacus']],
  ['Pregibači šake', ['flexor_carpi_radialis', 'flexor_carpi_ulnaris', 'palmaris_longus']],
  ['Opružači šake', ['extensor_carpi_radialis_longus', 'extensor_carpi_radialis_brevis', 'extensor_carpi_ulnaris', 'extensor_digitorum']],
  ['Pregibači prstiju', ['flexor_digitorum_superficialis', 'flexor_digitorum_profundus', 'flexor_pollicis_longus']],
  ['Lišnjačni mišići', ['fibularis_longus', 'fibularis_brevis', 'fibularis_tertius']],
])
const traziMisic = new Map([...MISICI.values()].map((m) => {
  const celine = [...SKUPOVI].filter(([, l]) => l.includes(m.id)).map(([ime]) => ime)
  return [m.id, uprosti([m.sr, m.la, m.regija, ...celine, celine[0] === 'Četvoroglavi mišić buta' ? 'kvadriceps' : ''].join(' '))]
}))
/** sve glave istog mišića, i on sam */
export const glave = (id: string) => (MISICI.has(id) ? PORODICE.get(sam(id)[0])! : [id])
const nabroj = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} i ${l.at(-1)}`)
const sam = (id: string) => MISICI.get(id)!.sr.split(', ')
const kratko = (id: string) => {
  const [ime, deo] = sam(id)
  return ime.replace(' mišić', '').toLowerCase() + (deo ? ` (${deo})` : '')
}

/** Spaja glave istog mišića (i srodne mišiće, ako je `siroko`) koje rade slično: razlika do 0,2 i isti nivo. Jače prvo. */
export function stavke(m: Record<string, number>, siroko = true): Stavka[] {
  const out: Stavka[] = []
  const uSkupu = new Set(siroko ? [...SKUPOVI.values()].flat() : [])
  const sve = [...(siroko ? SKUPOVI : []), ...[...PORODICE].map(([ime, l]) => [ime, l.filter((id) => !uSkupu.has(id))] as const)]
  for (const [ime, clanovi] of sve) {
    const skup = siroko && SKUPOVI.has(ime)
    let ostalo = clanovi.filter((id) => m[id]).sort((a, b) => m[b] - m[a])
    while (ostalo.length) {
      const jacina = m[ostalo[0]]
      const ids = ostalo.filter((id) => jacina - m[id] <= 0.2 && nivo(m[id]) === nivo(jacina))
      ostalo = ostalo.filter((id) => !ids.includes(id))
      const redom = clanovi.filter((id) => ids.includes(id))
      const [naslov, dodatak] =
        skup && ids.length === 1
          ? sam(ids[0])
          : [ime, ids.length === clanovi.length ? undefined : nabroj(redom.map((id) => (skup ? kratko(id) : sam(id)[1])))]
      out.push({
        kljuc: ids.slice().sort().join('+'),
        ids,
        naslov,
        dodatak,
        jacina,
        nivo: nivo(jacina),
        sloj: Math.min(...ids.map((id) => MISICI.get(id)!.sloj)),
      })
    }
  }
  return out.sort((a, b) => b.jacina - a.jacina)
}

export function vezbeZaMisic(id: string) {
  const po: Record<Nivo, Vezba[]> = { glavni: [], pomocni: [], stabilizatori: [] }
  for (const v of VEZBE) if (v.m[id]) po[nivo(v.m[id])].push(v)
  for (const l of Object.values(po)) l.sort((a, b) => b.m[id] - a.m[id])
  return po
}

const VISE = ['deltoid_prednji deltoid_srednji deltoid_zadnji', 'biceps_duga biceps_kratka', 'triceps_duga triceps_spoljasnja triceps_unutrasnja', 'pec_klavikularni pec_sternalni pec_abdominalni', 'gastroknemius_unutrasnji gastroknemius_spoljasnji', 'biceps_femoris_duga biceps_femoris_kratka', 'trapez_gornji trapez_srednji trapez_donji']
const ATLAS: Record<number, string> = {
  1: 'sternokleidomastoid serratus rectus_abdominis kosi_spoljasnji brachialis brachioradialis flexor_carpi_radialis extensor_digitorum latissimus infraspinatus teres_major gluteus_maximus gluteus_medius tensor_fasciae_latae rectus_femoris vastus_lateralis vastus_medialis sartorius adductor_longus gracilis semitendinosus semimembranosus soleus tibialis_anterior fibularis_longus',
  2: 'pec_minor kosi_unutrasnji rectus_abdominis supraspinatus rhomboid_major levator_scapulae iliocostalis longissimus splenius coracobrachialis flexor_digitorum_profundus vastus_intermedius adductor_brevis iliacus psoas piriformis flexor_hallucis_longus skalenski',
  3: 'transversus_abdominis subscapularis interkostalni_spolj gluteus_minimus quadratus_lumborum multifidus supinator pronator_quadratus popliteus tibialis_posterior longus_colli dijafragma',
}

/** natpisi za atlas (bez izabrane vežbe); na sloju kostiju ih daje sam model */
export function atlasNatpisi(sloj: number): Stavka[] {
  const m: Record<string, number> = {}
  for (const id of (ATLAS[sloj] ?? '').split(' ').concat(sloj === 1 ? VISE.join(' ').split(' ') : [])) if (MISICI.has(id)) m[id] = 0.5
  return stavke(m, false)
}
