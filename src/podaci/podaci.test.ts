import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ANATOMIJA } from './anatomija'
import { atlasNatpisi, glave, izdvojMisice, MISICI, nivo, pretrazi, pretraziMisice, PO_SLUGU, REGIJE, stavke, VEZBE, vezbeZaMisic } from './index'

const v = (naziv: string) => VEZBE.find((x) => x.naziv === naziv)!
const jak = (naziv: string) => stavke(v(naziv).m).filter((s) => s.nivo === 'glavni').flatMap((s) => s.ids)

describe('spisak vežbi', () => {
  it('sadrži svih 648 naziva iz izvora, bez ijednog dodatog', () => {
    const izvor = readFileSync('data/vezbe-izvor.txt', 'utf8').split('\n').filter((r) => r.startsWith('- ')).flatMap((r) => r.slice(r.indexOf(': ') + 2).split(' · '))
    expect(izvor).toHaveLength(648)
    expect(VEZBE.map((x) => x.naziv).sort()).toEqual(izvor.slice().sort())
  })
  it('svaka vežba ima svoj link', () => expect(PO_SLUGU.size).toBe(648))
  it('svaka vežba ima bar jedan glavni mišić i samo postojeće mišiće', () => {
    for (const x of VEZBE) {
      expect(Object.values(x.m).some((j) => nivo(j) === 'glavni'), x.naziv).toBe(true)
      for (const id of Object.keys(x.m)) expect(MISICI.has(id), `${x.naziv}: ${id}`).toBe(true)
    }
  })
  it('svi mišići iz vežbi postoje u 3D modelu', () => {
    const delovi = new Set(JSON.parse(readFileSync('public/model/telo.json', 'utf8')).parts.map((p: { id: string }) => p.id))
    for (const x of VEZBE) for (const id of Object.keys(x.m)) expect(delovi.has(id), id).toBe(true)
  })
})

describe('anatomija pokreta', () => {
  it.each([
    ['Barbell Bench Press', 'pec_sternalni'], ['Barbell Incline Bench Press - Medium Grip', 'pec_klavikularni'],
    ['Decline Dumbbell Bench Press', 'pec_abdominalni'], ['Pullups', 'latissimus'], ['Seated Cable Rows', 'rhomboid_major'],
    ['Barbell Shrug', 'trapez_gornji'], ['Dumbbell Lateral Raise', 'deltoid_srednji'], ['Face Pull', 'deltoid_zadnji'],
    ['Reverse Machine Flyes', 'deltoid_zadnji'], ['External Rotation with Cable', 'infraspinatus'], ['Cable Internal Rotation', 'subscapularis'],
    ['Barbell Curl', 'biceps_duga'], ['Hammer Curls', 'brachialis'], ['Reverse Barbell Curl', 'brachioradialis'],
    ['EZ-Bar Skullcrusher', 'triceps_duga'], ['Wrist Roller', 'extensor_digitorum'], ['Barbell Squat', 'vastus_lateralis'],
    ['Leg Extension', 'rectus_femoris'], ['Seated Leg Curl', 'semitendinosus'], ['Romanian Deadlift', 'biceps_femoris_duga'],
    ['Barbell Hip Thrust', 'gluteus_maximus'], ['Hip Abduction Machine', 'gluteus_medius'], ['Hip Adduction Machine', 'adductor_longus'],
    ['Seated Calf Raise', 'soleus'], ['Standing Calf Raises', 'gastroknemius_unutrasnji'], ['Smith Machine Reverse Calf Raises', 'tibialis_anterior'],
    ['Crunches', 'rectus_abdominis'], ['Russian Twist', 'kosi_spoljasnji'], ['Barbell Incline Shoulder Raise', 'serratus'],
  ])('%s: glavni je %s', (naziv, id) => expect(jak(naziv)).toContain(id))
  it('pregib u sedu ne pokazuje kvadriceps, potisak ne pokazuje leđa kao glavne', () => {
    expect(v('Barbell Curl').m.vastus_lateralis).toBeUndefined()
    expect(jak('Barbell Bench Press')).not.toContain('latissimus')
  })
})

describe('položaj delova u 3D modelu', () => {
  const delovi: { id: string; anchors: number[][] }[] = JSON.parse(readFileSync('public/model/telo.json', 'utf8')).parts
  // telo je u stavu, pa se leva (1) i desna (-1) strana proveravaju posebno
  const sred = (id: string, osa: 0 | 1 | 2, strana: 1 | -1) => {
    const a = delovi.filter((d) => d.id === id).flatMap((d) => d.anchors).filter((x) => x[6] === strana)
    expect(a.length, `${id}, strana ${strana}`).toBeGreaterThan(0)
    return (a.reduce((s, x) => s + x[osa], 0) / a.length) * (osa === 0 ? strana : 1)
  }
  // osa 0 = od sredine ka spolja, 1 = naviše, 2 = napred
  it.each([
    ['trapez_gornji', 'trapez_srednji', 1], ['trapez_srednji', 'trapez_donji', 1],
    ['pec_klavikularni', 'pec_sternalni', 1], ['pec_sternalni', 'pec_abdominalni', 1],
    ['deltoid_prednji', 'deltoid_srednji', 2], ['deltoid_srednji', 'deltoid_zadnji', 2],
    ['biceps_duga', 'biceps_kratka', 0], ['triceps_spoljasnja', 'triceps_duga', 0],
    ['vastus_lateralis', 'vastus_medialis', 0], ['biceps_femoris_duga', 'semitendinosus', 0],
    ['gastroknemius_spoljasnji', 'gastroknemius_unutrasnji', 0], ['gluteus_medius', 'gluteus_maximus', 1],
    ['biceps_duga', 'triceps_duga', 2], ['rectus_femoris', 'biceps_femoris_duga', 2], ['tibialis_anterior', 'soleus', 2],
    ['rhomboid_minor', 'rhomboid_major', 1], ['infraspinatus', 'teres_major', 1], ['flexor_carpi_radialis', 'flexor_carpi_ulnaris', 0],
  ] as const)('%s je ispred/iznad/spolja u odnosu na %s (osa %i)', (a, b, osa) => {
    for (const strana of [1, -1] as const) expect(sred(a, osa, strana), `strana ${strana}`).toBeGreaterThan(sred(b, osa, strana))
  })
})

describe('mesta za natpise', () => {
  it.each(['telo', 'telo-lak'])('%s: prednji zupčasti se obeležava na boku, ne na vratu', (model) => {
    const delovi: { id: string; anchors: number[][] }[] = JSON.parse(readFileSync(`public/model/${model}.json`, 'utf8')).parts
    const visine = delovi.filter((d) => d.id === 'serratus').flatMap((d) => d.anchors.map((a) => a[1]))
    expect(visine.length).toBeGreaterThan(4)
    expect(Math.max(...visine)).toBeLessThan(1.33)
  })
})

describe('pretraga', () => {
  it('ne mari za kvačice i spaja reči iz naziva, grupe i opreme', () => {
    expect(pretrazi('sipka grudi')).toEqual(pretrazi('ŠIPKA Grudi'))
    expect(pretrazi('sipka grudi').length).toBeGreaterThan(3)
    expect(pretrazi('bench press').some((x) => x.naziv === 'Barbell Bench Press')).toBe(true)
    expect(pretrazi('nepostojece')).toHaveLength(0)
    expect(pretrazi('bučice kosa klupa').map((x) => x.naziv)).toContain('Incline Dumbbell Press')
  })
  it('filteri se sabiraju', () => {
    expect(pretrazi('', 'Chest')).toHaveLength(74)
    expect(pretrazi('', 'Chest', 'Cable').every((x) => x.oprema === 'Cable' && x.grupa === 'Chest')).toBe(true)
  })
  it('nalazi mišić po srpskom i latinskom nazivu', () => {
    expect(pretraziMisice('siroki ledj').map((m) => m.id)).toEqual(['latissimus'])
    expect(pretraziMisice('soleus').map((m) => m.id)).toContain('soleus')
  })
})

describe('učenje mišića', () => {
  it('svaki mišić ima opis, polazište i pripoj, a živac svi osim tetive i fascije', () => {
    expect([...ANATOMIJA.keys()].sort()).toEqual([...MISICI.keys()].sort())
    for (const [id, a] of ANATOMIJA) {
      expect(a.radi, id).toMatch(/^[A-ZČĆŠĐŽ].*\.$/)
      for (const x of [a.polazi, a.pripoj]) expect(x, id).toMatch(/^[A-ZČĆŠĐŽ].*[^.]$/)
    }
    expect([...ANATOMIJA].filter(([, a]) => !a.zivac).map(([id]) => id).sort()).toEqual(['ahilova_tetiva', 'iliotibijalni_trakt'])
    // oznaka živca je zamenjena punim nazivom
    for (const [id, a] of ANATOMIJA) if (a.zivac) expect(a.zivac.length, id).toBeGreaterThan(12)
  })
  it('spisak se deli po delu tela i sloju, a pretraga zna i narodni i latinski naziv', () => {
    expect(REGIJE.reduce((n, r) => n + izdvojMisice('', r).length, 0)).toBe(MISICI.size)
    expect([1, 2, 3].reduce((n, s) => n + izdvojMisice('', '', s).length, 0)).toBe(MISICI.size)
    expect(izdvojMisice('kvadriceps').map((m) => m.id).sort()).toEqual(['rectus_femoris', 'vastus_intermedius', 'vastus_lateralis', 'vastus_medialis'])
    expect(izdvojMisice('zadnja loza').map((m) => m.id)).toContain('semitendinosus')
    expect(izdvojMisice('biceps brachii')).toHaveLength(2)
    expect(izdvojMisice('nepostojece')).toHaveLength(0)
  })
  it('glave istog mišića vode jedna na drugu', () => {
    expect(glave('deltoid_srednji').sort()).toEqual(['deltoid_prednji', 'deltoid_srednji', 'deltoid_zadnji'])
    expect(glave('soleus')).toEqual(['soleus'])
    expect(glave('butna_kost')).toEqual(['butna_kost'])
  })
  it('provera na svakom sloju ima bar deset mišića koji se tu i vide', () => {
    const delovi: { id: string; layer: number }[] = JSON.parse(readFileSync('public/model/telo.json', 'utf8')).parts
    for (const sloj of [1, 2, 3]) {
      const l = atlasNatpisi(sloj)
      expect(l.length, `sloj ${sloj}`).toBeGreaterThanOrEqual(10)
      for (const s of l) expect(s.ids.some((id) => delovi.some((d) => d.id === id && d.layer >= sloj)), s.naslov).toBe(true)
    }
  })
})

describe('spajanje glava mišića', () => {
  it('sve glave koje rade slično daju jedan natpis', () => {
    const s = stavke({ triceps_duga: 0.9, triceps_spoljasnja: 1, triceps_unutrasnja: 0.95 })
    expect(s).toHaveLength(1)
    expect(s[0].dodatak).toBeUndefined()
  })
  it('različit rad razdvaja glave i imenuje ih', () => {
    const s = stavke({ deltoid_prednji: 1, deltoid_srednji: 0.4 })
    expect(s.map((x) => x.dodatak)).toEqual(['prednji deo', 'srednji deo'])
  })
  it('srodni mišići se u vežbi čitaju kao celina, a usamljen član nosi svoje ime', () => {
    const s = stavke({ vastus_lateralis: 1, vastus_medialis: 1, vastus_intermedius: 1, rectus_femoris: 0.5 })
    expect(s.map((x) => x.naslov)).toEqual(['Četvoroglavi mišić buta', 'Pravi butni mišić'])
    expect(stavke({ rectus_femoris: 1, vastus_lateralis: 1, vastus_medialis: 1, vastus_intermedius: 1 })[0].dodatak).toBeUndefined()
  })
  it('spajanje nikad ne gubi mišić', () => {
    for (const x of VEZBE) expect(stavke(x.m).flatMap((s) => s.ids).sort()).toEqual(Object.keys(x.m).sort())
  })
  it('atlas ima natpise na svakom sloju mišića', () => {
    for (const s of [1, 2, 3]) expect(atlasNatpisi(s).length).toBeGreaterThan(7)
  })
  it('mišić zna svoje vežbe', () => {
    expect(vezbeZaMisic('soleus').glavni.map((x) => x.naziv)).toContain('Seated Calf Raise')
  })
})
