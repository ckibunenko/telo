// data/* -> src/podaci/vezbe.json, plus spisak neslaganja. Pada ako ijedna vežba ostane bez obrasca.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { OBRASCI } from '../data/obrasci.mjs'
import { IZUZECI, PRAVILA } from '../data/mapiranje.mjs'

const GRUPE = {
  Chest: ['Grudi', ['pec_klavikularni', 'pec_sternalni', 'pec_abdominalni']],
  Lats: ['Široki leđni', ['latissimus']],
  'Upper Back': ['Gornji deo leđa', ['rhomboid_major', 'rhomboid_minor', 'trapez_srednji', 'trapez_donji']],
  Traps: ['Trapez', ['trapez_gornji', 'trapez_srednji', 'trapez_donji']],
  'Front Delts': ['Prednje rame', ['deltoid_prednji']],
  'Side Delts': ['Srednje rame', ['deltoid_srednji']],
  'Rear Delts': ['Zadnje rame', ['deltoid_zadnji']],
  Biceps: ['Biceps', ['biceps_duga', 'biceps_kratka']],
  Triceps: ['Triceps', ['triceps_duga', 'triceps_spoljasnja', 'triceps_unutrasnja']],
  Forearms: ['Podlaktica', ['flexor_carpi_radialis', 'flexor_carpi_ulnaris', 'extensor_carpi_radialis_longus', 'extensor_digitorum', 'flexor_digitorum_superficialis', 'pronator_teres', 'supinator', 'brachioradialis']],
  Quads: ['Kvadriceps', ['rectus_femoris', 'vastus_lateralis', 'vastus_medialis', 'vastus_intermedius']],
  Hamstrings: ['Zadnja loža', ['biceps_femoris_duga', 'semitendinosus', 'semimembranosus']],
  Glutes: ['Zadnjica', ['gluteus_maximus', 'gluteus_medius', 'gluteus_minimus']],
  Calves: ['Listovi', ['gastroknemius_unutrasnji', 'gastroknemius_spoljasnji', 'soleus']],
  Abs: ['Trbušnjaci', ['rectus_abdominis', 'kosi_spoljasnji', 'kosi_unutrasnji', 'transversus_abdominis']],
}
const OPREMA = {
  Barbell: 'Šipka', 'EZ bar': 'EZ šipka', Smith: 'Smit mašina', Dumbbell: 'Bučice', Machine: 'Mašina', Cable: 'Sajla',
  Bodyweight: 'Sopstvena težina', Band: 'Elastična traka', Other: 'Ostalo',
}

const misici = new Map()
for (const l of readFileSync('data/misici.txt', 'utf8').split('\n')) {
  if (!l.trim() || l[0] === '#') continue
  const [, id, sr, la, regija, sloj] = l.split('|')
  const s = Math.max(1, +sloj)
  if (!misici.has(id)) misici.set(id, { sr, la, regija, sloj: s })
  else misici.get(id).sloj = Math.min(misici.get(id).sloj, s)
}

const greske = []
for (const [k, { m }] of Object.entries(OBRASCI))
  for (const [id, v] of Object.entries(m)) {
    if (!misici.has(id)) greske.push(`obrazac ${k}: nepoznat mišić ${id}`)
    if (!(v > 0 && v <= 1)) greske.push(`obrazac ${k}: ${id} = ${v}`)
  }

const vezbe = []
let grupa = null
let najavljeno = 0
for (const red of readFileSync('data/vezbe-izvor.txt', 'utf8').split('\n')) {
  const g = red.match(/^(.+?) \((\d+)\)$/)
  if (g && !red.startsWith('-')) {
    grupa = g[1]
    najavljeno += +g[2]
    if (!GRUPE[grupa]) greske.push(`nepoznata grupa ${grupa}`)
    continue
  }
  const v = red.match(/^- ([^:]+): (.+)$/)
  if (!v) continue
  if (!OPREMA[v[1]]) greske.push(`nepoznata oprema ${v[1]}`)
  for (const naziv of v[2].split(' · ')) {
    const obrazac = IZUZECI[naziv] ?? PRAVILA[grupa].find(([rx]) => rx.test(naziv))?.[1]
    if (!obrazac) greske.push(`bez obrasca: ${grupa} / ${naziv}`)
    else if (!OBRASCI[obrazac]) greske.push(`nepostojeći obrazac ${obrazac} (${naziv})`)
    vezbe.push({ naziv, grupa, oprema: v[1], obrazac })
  }
}
const nazivi = new Set(vezbe.map((v) => v.naziv))
for (const n of Object.keys(IZUZECI)) if (!nazivi.has(n)) greske.push(`izuzetak ne postoji: ${n}`)
if (vezbe.length !== najavljeno) greske.push(`najavljeno ${najavljeno}, pročitano ${vezbe.length}`)
if (greske.length) {
  console.error(greske.join('\n'))
  process.exit(1)
}

// neslaganja: nijedan mišić iz navedene grupe nije primarni u stvarnom pokretu
const nes = []
for (const v of vezbe) {
  const m = OBRASCI[v.obrazac].m
  const naj = Math.max(...GRUPE[v.grupa][1].map((id) => m[id] ?? 0))
  if (naj < 0.75) {
    const glavni = Object.entries(m).filter(([, x]) => x >= 0.75).sort((a, b) => b[1] - a[1]).slice(0, 3)
    nes.push({ ...v, naj, glavni: glavni.map(([id]) => misici.get(id).sr) })
  }
}
const koristeni = new Set(vezbe.map((v) => v.obrazac))
const visak = Object.keys(OBRASCI).filter((k) => !koristeni.has(k))

mkdirSync('src/podaci', { recursive: true })
writeFileSync('src/podaci/vezbe.json', JSON.stringify({
  grupe: Object.fromEntries(Object.entries(GRUPE).map(([k, v]) => [k, v[0]])),
  oprema: OPREMA,
  misici: Object.fromEntries(misici),
  obrasci: Object.fromEntries(Object.entries(OBRASCI).filter(([k]) => koristeni.has(k))),
  vezbe: vezbe.map((v) => [v.naziv, v.grupa, v.oprema, v.obrazac, nes.some((n) => n.naziv === v.naziv && n.grupa === v.grupa) ? 1 : 0]),
}))
writeFileSync('data/neslaganja.md', [
  '# Vežbe čija grupa u bazi ne odgovara pokretu', '',
  `Ukupno ${nes.length} od ${vezbe.length}. Prikaz koristi stvarni pokret; baza nije menjana.`, '',
  ...nes.map((n) => `- **${n.naziv}** — u bazi: ${GRUPE[n.grupa][0]}; pokret: ${OBRASCI[n.obrazac].naziv}; najviše rade: ${n.glavni.join(', ')}`), '',
].join('\n'))
console.log(`vežbi ${vezbe.length}, obrazaca ${koristeni.size}, mišića ${misici.size}, neslaganja ${nes.length}`)
if (visak.length) console.log('neiskorišćeni obrasci:', visak.join(', '))
if (process.argv.includes('--spisak')) {
  const po = {}
  for (const v of vezbe) (po[`${v.grupa} → ${v.obrazac}`] ??= []).push(v.naziv)
  for (const [k, n] of Object.entries(po)) console.log(`\n${k} (${n.length}): ${n.join(' · ')}`)
}
