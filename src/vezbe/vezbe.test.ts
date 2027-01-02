import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Line3, Vector3 } from 'three'
import { Kostur, type KosturPodaci, pomereno, STRANE, type V3 } from '../figura/Kostur'
import { Ritam, Tok } from '../figura/Tok'
import { VEZBE } from '../podaci'
import { izvedba, IZVODIVE, opis } from '.'
import { OPISI } from './opisi'

const model = (ime: string) => JSON.parse(readFileSync(`public/model/${ime}.json`, 'utf8')) as { kostur: KosturPodaci; parts: { anchors: number[][] }[] }

describe('pokret', () => {
  it('svaka izvedba pripada vežbi sa spiska i ima uputstvo', () => {
    const nazivi = new Set(VEZBE.map((v) => v.naziv))
    expect(IZVODIVE.filter((n) => !nazivi.has(n))).toEqual([])
    expect(IZVODIVE.filter((n) => !opis(n))).toEqual([])
    expect(Object.keys(OPISI).filter((n) => !IZVODIVE.includes(n))).toEqual([])
  })

  it('oba modela imaju isti kostur, a natpisi znaju za koje kosti su vezani', () => {
    const [pun, lak] = [model('telo'), model('telo-lak')]
    expect(lak.kostur.kosti).toEqual(pun.kostur.kosti)
    for (const m of [pun, lak]) expect(m.parts.flatMap((p) => p.anchors).filter((a) => a.length !== 15)).toEqual([])
  })

  const kostur = new Kostur(model('telo').kostur)
  it.each(IZVODIVE)('%s: šake dohvataju spravu i zglobovi se ne uvrću kroz ceo pokret', (naziv) => {
    const i = izvedba(naziv)!
    const tok = new Tok(kostur, i)
    expect(tok.greske).toEqual([])
    for (const t of [0, 0.2, 0.4, 0.6, 0.8, 1])
      for (const [brzina, zivo] of [[0, 0], [1, 1], [-1, 1]]) {
        kostur.primeni(tok.poza(t, { brzina, dah: brzina > 0 ? 1 : 0 }, zivo, 5 * t), !!i.put)
        expect(kostur.greske).toEqual([])
        expect([...kostur.tekseli].every(Number.isFinite)).toBe(true)
      }
  })

  /** šaka kroz ceo pokret, u sobi */
  const put = (naziv: string) => {
    const i = izvedba(naziv)!
    const tok = new Tok(kostur, i)
    return [0, 0.25, 0.5, 0.75, 1].map((t) => {
      kostur.primeni(tok.poza(t), !!i.put)
      return { saka: kostur.hvat.L.clone(), rame: kostur.naKosti('nadlaktica', 'L', [0.182, 1.414, -0.03]), lakat: kostur.naKosti('lakatna', 'L', [0.245, 1.135, -0.03]) }
    })
  }
  it.each(IZVODIVE.filter((n) => /Bench Press|Incline Dumbbell Press/.test(n)))('%s: teg ide uvis i završava iznad ramena', (naziv) => {
    const p = put(naziv)
    const [gore, dole] = [p[0], p[4]]
    expect(Math.abs(gore.saka.z - gore.rame.z)).toBeLessThan(0.08)
    // podlaktica je dole uspravna, a teg se niz put pomera najviše naniže
    expect(Math.abs(dole.saka.z - dole.lakat.z)).toBeLessThan(0.05)
    expect(Math.abs(gore.saka.z - dole.saka.z) / (gore.saka.y - dole.saka.y)).toBeLessThan(0.3)
    for (let i = 1; i < 5; i++) expect(p[i].saka.y).toBeLessThan(p[i - 1].saka.y)
  })
  it.each(IZVODIVE.filter((n) => typeof izvedba(n)!.put === 'object' && 'osovina' in (izvedba(n)!.put as object)))('%s: poluga ne menja dužinu', (naziv) => {
    const [y, z] = (izvedba(naziv)!.put as { osovina: [number, number] }).osovina
    const r = put(naziv).map(({ saka }) => Math.hypot(saka.y - y, saka.z - z))
    expect(Math.max(...r) - Math.min(...r)).toBeLessThan(0.025)
  })

  it('nožna presa: ploča ide pravo duž šina, a stopala ostaju na njoj', () => {
    const i = izvedba('Leg Press')!
    const tok = new Tok(kostur, i)
    const p = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      kostur.primeni(tok.poza(t), !!i.put)
      const [prst, peta] = ([[0.1, 0, 0.085], [0.086, 0, -0.07]] as V3[]).map((x) => kostur.naKosti('stopalo', 'L', x))
      return { prst, peta }
    })
    const sina = new Vector3(0, 1, 1).normalize()
    for (const { prst, peta } of p) {
      const put = prst.clone().sub(p[0].prst)
      expect(put.addScaledVector(sina, -put.dot(sina)).length()).toBeLessThan(0.004)
      // ceo taban je na ploči
      expect(Math.abs(prst.clone().sub(peta).dot(sina))).toBeLessThan(0.02)
    }
    expect(p[0].prst.distanceTo(p[4].prst)).toBeGreaterThan(0.25)
  })

  /** vežbe u kojima obe šake drže dršku, a ne oslanjaju se na telo ili teg */
  const drzi = IZVODIVE.filter((n) => izvedba(n)!.f.every((p) => [p.ruke.L, p.ruke.D].every((r) => (r.prsti ?? 1) === 1 && !r.prst)))
  it.each(drzi)('%s: ručje nije prelomljeno, a prsti su obavijeni oko drške', (naziv) => {
    const { zglobovi } = model('telo').kostur
    const z = (ime: string) => [zglobovi[ime][0], zglobovi[ime][1] + 0.035, zglobovi[ime][2]] as [number, number, number]
    const i = izvedba(naziv)!
    const tok = new Tok(kostur, i)
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      kostur.primeni(tok.poza(t), !!i.put)
      for (const s of ['L', 'D'] as const) {
        const na = (kost: string, ime = kost) => kostur.naKosti(kost, s, z(ime))
        const rucje = na('saka')
        const zglavci = na('prst20').add(na('prst30')).multiplyScalar(0.5)
        const ugao = (rucje.clone().sub(na('lakatna')).angleTo(zglavci.sub(rucje)) * 180) / Math.PI
        expect(ugao).toBeLessThan(27)
        const osa = kostur.osaHvata[s].clone().normalize()
        const drska = new Line3(kostur.hvat[s].clone().addScaledVector(osa, -0.1), kostur.hvat[s].clone().addScaledVector(osa, 0.1))
        for (const k of [1, 2, 3, 4])
          for (const c of [1, 2]) {
            const p = na(`prst${k}${c}`)
            const d = p.distanceTo(drska.closestPointToPoint(p, true, new Vector3()))
            // zglob prsta ne ulazi u dršku, a nije ni dalje od nje nego što je prst debeo
            expect(d).toBeGreaterThan(0.0145)
            expect(d).toBeLessThan(0.045)
          }
      }
    }
  })

  // ---- kako pokret teče

  it('ritam prolazi od početka do kraja i nazad, a klizač nastavlja odakle je stao', () => {
    for (const spust of [false, true]) {
      const r = new Ritam(spust)
      const m = Array.from({ length: 60 * 12 }, () => r.korak(1 / 60))
      expect(Math.max(...m.map((x) => x.t))).toBeCloseTo(1, 5)
      expect(Math.min(...m.slice(200).map((x) => x.t))).toBeCloseTo(0, 5)
      for (const x of m) expect(x.dah >= 0 && x.dah <= 1).toBe(true)
      // udahnuto kad se teg spusti, izdahnuto kad se digne
      const naKraju = (t: number) => m.filter((x) => Math.abs(x.t - t) < 0.002 && x.brzina === 0).map((x) => x.dah)
      const [spusteno, dignuto] = spust ? [naKraju(1), naKraju(0)] : [naKraju(0), naKraju(1)]
      expect(Math.max(...spusteno)).toBeGreaterThan(0.95)
      expect(Math.min(...dignuto)).toBeLessThan(0.1)
      for (const t of [0.1, 0.5, 0.9]) {
        r.naMesto(t)
        expect(r.sada.t).toBeCloseTo(t, 3)
      }
    }
  })

  it('zglob koji prednjači ili kasni ipak stiže na oba kraja, i nikad ne ide unazad', () => {
    for (const k of [-2, -1.4, -0.5, 0, 0.7, 1, 2]) {
      expect([pomereno(0, k), pomereno(1, k)]).toEqual([0, 1])
      for (let t = 0.02; t <= 1; t += 0.02) expect(pomereno(t, k)).toBeGreaterThanOrEqual(pomereno(t - 0.02, k) - 1e-9)
    }
  })

  const TACKE: [string, V3][] = [['karlica', [0, 0.93, 0]], ['grudi', [0, 1.3, 0.1]], ['glava', [0, 1.62, 0.1]], ['nadlaktica', [0.24, 1.14, -0.03]], ['saka', [0.28, 0.82, 0.01]], ['butina', [0.087, 0.48, -0.02]], ['stopalo', [0.086, 0.05, -0.05]]]
  it.each(IZVODIVE)('%s: tri ponavljanja bez trzaja, a oslonjena stopala miruju', (naziv) => {
    const i = izvedba(naziv)!
    const tok = new Tok(kostur, i)
    const slika = 1 / 60
    const putanja = Array.from({ length: 60 * 13 }, (_, n) => {
      const m = tok.ritam.korak(slika)
      kostur.primeni(tok.poza(m.t, m, Math.min(1, n * slika), n * slika), !!i.put)
      return TACKE.flatMap(([kost, p]) => STRANE.map((s) => kostur.naKosti(kost, s, p)))
    })
    putanja[0].forEach((_, k) => {
      for (let n = 2; n < putanja.length; n++) {
        const [a, b, c] = [putanja[n - 2][k], putanja[n - 1][k], putanja[n][k]]
        // promena brzine između dve slike: preko ovoga se vidi kao trzaj
        const trzaj = c.clone().sub(b).sub(b.clone().sub(a)).length()
        if (trzaj > 0.0045) expect(`${TACKE[k >> 1][0]} slika ${n}: ${(trzaj * 1000).toFixed(1)} mm`).toBe('')
      }
    })
    // u nožnoj presi stopala guraju ploču, svuda drugde stoje
    const [a, b] = i.f.map((p) => p.noge.L.s)
    if (a && String(a) === String(b)) expect(Math.max(...putanja.map((p) => p[12].distanceTo(putanja[0][12])))).toBeLessThan(0.02)
  })
})
