/** Potisci i opružanja: grudi, prednje i srednje rame, triceps. */
import type { Ruka, V3 } from '../figura/Kostur'
import * as g from './gradja'
import { sipka, STRANE } from './gradja'
import type { Predmet } from './oprema'

const ravni = g.ledja()
const kosa = g.ledja(36, 0.46)
const LUK = { izboci: [0, 0, -0.018] as V3 }
const X: V3 = [1, 0, 0]
const NAPRED: V3 = [0, 0, 1]
const KLUPA = { oslonac: true, tempo: [0.6, 2, 0.16, 1.5] as [number, number, number, number], zastoj: 0.4, napor: { sake: [0, 0, -0.018] as V3 } }

/** letenje: lakat ostaje pod istim uglom, okreće se samo rame */
const letenje = (t: g.Telo, klupa: Predmet[]): g.Izvedba => ({
  f: g.faze(t, { n: [0.14, 1, 0.03], p: [-0.36, 1, 0.03], dlan: [-1, 0, 0] }, { n: [1, -0.14, 0.1], p: [0.8, 0.56, 0.06], dlan: [-0.56, 0.8, 0] }),
  spust: true, o: [...klupa, ...g.bucice()], nacin: { oslonac: true, tempo: [0.5, 2.1, 0.2, 1.5], zastoj: 0.3 }, ugao: 40,
})
/** mašina za letenje: poluge se okreću oko uspravne ose iznad ramena; `nazad` = licem ka mašini, za zadnje rame */
function lepeza(nazad = false): g.Izvedba {
  const t = g.sed({ h: 0.48, nagib: nazad ? 4 : -5 })
  const [x, y] = [0.19, 1.74]
  const r = (spoj: number): Ruka => ({ n: spoj ? [0.1, -0.16, 1] : [1, -0.12, -0.1], p: spoj ? [-0.34, 0.02, 1] : [0.84, 0.02, 0.5], dlan: spoj ? [-1, 0, -0.3] : [-0.5, 0, 0.86], osa: [0, 1, 0], lakat: [1, -0.5, -0.3], rame: spoj ? [0, 10] : [0, -12] })
  const sprava = nazad
    ? [g.naslon(t, { ispred: true, d: 0.4, od: 0.33, sir: 0.24 }), g.cev([0, 0.94, 0.26], [0, 0.94, 0.86], 0.03), ...g.toranj(0.92), g.kutija([0, y + 0.05, 0.42], [0.5, 0.06, 1.04])]
    : [g.naslon(t), ...g.toranj(-0.62), g.kutija([0, y + 0.05, -0.3], [0.5, 0.06, 0.66])]
  return {
    f: nazad ? g.faze(t, { ...r(1), rame: [0, 10] }, { ...r(0), n: [1, -0.06, -0.22], p: [0.96, 0.02, 0.1], dlan: [-0.1, 0, 1], rame: [0, -14] }) : g.faze(t, r(0), r(1)),
    nacin: { oslonac: true, tempo: [0.4, 1.25, 0.45, 1.9], red: { rame: nazad ? 1 : 0.5 } }, ugao: nazad ? 152 : 24,
    o: [
      ...g.sediste(t), ...sprava,
      ...STRANE.flatMap(([s, k]): Predmet[] => [
        g.rucka(s, 0.15), { t: 'linija', od: { p: [k * x, y, -0.02] }, do: { ruka: s, naVisini: y }, r: 0.024 }, { t: 'linija', od: { ruka: s, naVisini: y }, do: { ruka: s }, r: 0.016 }, { t: 'valjak', na: { p: [k * x, y, -0.02], o: [0, 1, 0] }, r: 0.04, d: 0.1 },
      ]),
    ],
  }
}
/** sklek: telo je jedna prava, okreće se oko skočnog zgloba; `h` je visina klupe pod šakama */
function sklek(sir: number, laktovi: V3, h = 0): g.Izvedba {
  const t = (ugao: number, gl: number): g.Telo => {
    const a = (ugao * Math.PI) / 180
    return { kuk: [0, 0.157 + 0.82 * Math.sin(a), -0.9 + 0.82 * Math.cos(a)], trup: [90 - ugao, 0, 0], kicma: [0, 0, 0], glava: [gl, 0, 0], noge: g.oba({ s: [0.08, 0.018, -0.9], okret: 0, peta: 66, kol: [0, -1, 0.3] }) }
  }
  const saka = { s: [sir, 0.03 + h, h ? 0.5 : 0.4] as V3, dlan: [0, -1, 0] as V3, prst: [-0.12, 0, 1] as V3, prsti: -0.5 }
  const [gore, dole] = h ? [37.5, 21] : [sir > 0.35 ? 17 : 18.8, 2.2]
  return {
    f: g.faze([t(gore, -12), t(dole, -18)], { ...saka, lakat: [0.5, 0, -1], rame: [0, 8] }, { ...saka, lakat: laktovi, rame: [0, -10] }), spust: true, o: h ? g.ravnaKlupa([0, 0.56], 0.3, 1.1, h) : [g.prostirka(-0.12, 2)],
    put: 'pravo', nacin: { oslonac: true, tempo: [0.4, 1.5, 0.2, 1.1], zastoj: 0.35 }, ugao: h ? 62 : 38,
  }
}
/** razboj: šake stoje, telo se spušta između njih */
function propadanje(nagib: number): g.Izvedba {
  const visina = 1.16
  const t = (ruka: number, n: number): g.Telo => {
    const a = (n * Math.PI) / 180
    // ramena su iznad šaka, a kukovi vise ispod njih
    return { kuk: [0, visina + ruka - 0.511 * Math.cos(a), -0.48 * Math.sin(a) + 0.02], trup: [n, 0, 0], kicma: [0, 0, 0], glava: [-0.4 * n, 0, 0], noge: g.oba({ b: [0.01, -1, 0.02 - 0.3 * Math.sin(a)], g: [-0.02, -0.55, -0.84], kol: [0.05, 0, 1], sk: 26 }) }
  }
  const saka = { s: [0.27, visina, 0] as V3, dlan: [-1, 0, 0] as V3, osa: NAPRED }
  return {
    f: g.faze([t(0.575, 0.6 * nagib), t(0.24, nagib)], { ...saka, lakat: [0.5, 0, -1], rame: [-4, 2] }, { ...saka, lakat: [0.72, 0.5, -0.9], rame: [4, -8] }),
    spust: true, put: 'pravo', nacin: { oslonac: true, tempo: [0.45, 1.7, 0.2, 1.3], zastoj: 0.35, red: { trup: 0.3 } }, ugao: nagib > 25 ? 52 : 118,
    o: STRANE.flatMap(([, k]): Predmet[] => [g.cev([k * 0.27, visina, -0.42], [k * 0.27, visina, 0.36], 0.018), ...[-0.4, 0.34].map((z) => g.kutija([k * 0.27, visina / 2, z], [0.06, visina, 0.06])), g.kutija([k * 0.27, 0.03, -0.03], [0.1, 0.06, 1])]),
  }
}
/** potisak sajle nadole; hvat 1 = odozgo, -1 = odozdo */
function potiskivanje(hvat: 1 | -1): g.Izvedba {
  const r = (dole: number): Ruka => ({ n: [0.06, -1, 0.1], p: dole ? [0.0, -1, 0.14] : [-0.06, 0.4, 0.9], dlan: dole ? [0, 0, -hvat] : [0, -0.9 * hvat, 0.4 * hvat], osa: X })
  return { f: g.faze(g.stoj({ nagib: 9, spust: 0.02 }), r(0), r(1)), o: [...g.sajla([0, 2.02, 0.5], g.RUKE), g.drska(0.5)], nacin: { teret: { kg: 10, od: [0, 2.02, 0.5] }, tempo: [0.35, 1.05, 0.45, 1.7], red: { nadlaktica: -0.6 } }, ugao: 62 }
}
/** bučice u stranu do visine ramena */
const bocno: [Ruka, Ruka] = [{ n: [0.2, -1, 0.06], p: [0.1, -1, 0.22], dlan: [-1, 0, 0] }, { n: [1, -0.05, 0.16], p: [1, 0, 0.34], dlan: [0, -1, 0], lakat: [0, -0.4, -1] }]

export const POTISCI: Record<string, () => g.Izvedba> = {
  'Barbell Bench Press': () => ({ f: g.faze(ravni, g.iznadRamena(ravni, 0.31, 0.655), g.naGrudima(ravni, 0.31, 1.28)), spust: true, o: [...g.klupa(), sipka()], put: LUK, nacin: KLUPA, ugao: 58 }),
  'Close-Grip Barbell Bench Press': () => ({
    f: g.faze(ravni, g.iznadRamena(ravni, 0.19), { ...g.naGrudima(ravni, 0.19, 1.256, 0.175), lakat: [0.35, -1, -0.28] }), spust: true, o: [...g.klupa(), sipka(0.19)], put: LUK, nacin: KLUPA, ugao: 62,
  }),
  'Decline Barbell Bench Press': () => {
    // glava je niže od kukova, noge su zakačene ispod valjka
    const t: g.Telo = { kuk: [0, 0.62, 0], trup: [-106, 0, 0], kicma: [0, 0, 0], glava: [10, 0, 0], noge: g.oba({ b: [0.1, 0.28, 1], g: [0, -1, -0.14], kol: [0.1, 1, 1], sk: 8 }) }
    return {
      f: g.faze(t, g.iznadRamena(t, 0.31, 0.655), g.naGrudima(t, 0.31, 1.25)), spust: true, put: LUK, nacin: KLUPA, ugao: 62,
      o: [
        sipka(), g.naslon(t, { d: 1.1, od: 0.2, sir: 0.28 }), g.cev([0, 0.3, -0.52], [0, 0.05, -0.58], 0.03), g.cev([0, 0.46, 0.16], [0, 0.05, 0.16], 0.03), g.kutija([0, 0.03, -0.05], [0.08, 0.06, 1.1]), g.kutija([0, 0.025, -0.58], [0.48, 0.05, 0.08]), g.kutija([0, 0.025, 0.48], [0.48, 0.05, 0.08]),
        g.cev([0, 0.05, 0.48], [0, 0.66, 0.44], 0.026), { t: 'valjak', na: { kost: 'cevanica', p: [0, 0.13, 0.06], o: X }, r: 0.05, d: 0.42, mat: 'jastuk' },
      ],
    }
  },
  'Smith Machine Bench Press': () => {
    const dole = g.naGrudima(ravni, 0.31, 1.368)
    return { f: g.faze(ravni, { ...g.iznadRamena(ravni, 0.31, 0.65), s: [0.31, dole.s![1] + 0.44, dole.s![2]] }, dole), spust: true, o: [...g.klupa(), sipka(), ...g.smit(dole.s![2], (x) => ({ ruke: true, p: [x, 0, 0] }))], put: 'pravo', nacin: { ...KLUPA, napor: undefined }, ugao: 58 }
  },
  'Straight-Arm Dumbbell Pullover': () => {
    // ruke ostaju skoro opružene, okreće se samo rame: iznad grudi, pa iza glave
    const [, y, z] = g.naTrupu(ravni, [0, 1.414, -0.03])
    return {
      f: g.faze(ravni, { ...g.POD_TANJIROM, dlan: [0, 1, 0.3], prst: [-0.25, 0.3, -1], s: [0.045, y + 0.535, z - 0.06], lakat: [1, 0, 0.2], rame: [0, 6] }, { ...g.POD_TANJIROM, s: [0.045, y + 0.07, z - 0.57], lakat: [1, 0.3, 0], rame: [8, 4] }),
      spust: true, o: [...g.klupa(-0.92), g.uspravnaBucica()], nacin: { oslonac: true, tempo: [0.5, 2, 0.2, 1.5], zastoj: 0.3 }, ugao: 72,
    }
  },
  'Dumbbell Flyes': () => letenje(ravni, g.klupa()),
  'Incline Dumbbell Flyes': () => letenje(kosa, g.kosaKlupa(kosa)),
  'Cable Crossover': () => {
    const t = g.raskorak(g.stoj({ nagib: 16, spust: 0.03, gl: [-4, 0, 0] }))
    const kotur: V3 = [1.15, 2.05, -0.12]
    return {
      f: g.faze(t, { n: [1, 0.1, 0.02], p: [0.92, 0.28, 0.3], dlan: [-0.3, -0.5, 0.85], lakat: [0, -0.5, -1], rame: [0, -12] }, { n: [0.22, -0.72, 0.66], p: [-0.34, -0.7, 0.62], dlan: [-1, 0, 0], rame: [-4, 10] }),
      o: [...g.sajla(kotur, { ruka: 'L' }), ...g.sajla([-kotur[0], kotur[1], kotur[2]], { ruka: 'D' }), ...g.rucke()],
      nacin: { tempo: [0.4, 1.3, 0.4, 1.9], red: { rame: 0.6 } }, ugao: 24,
    }
  },
  'Low Cable Crossover': () => {
    const kotur: V3 = [1.15, 0.16, -0.2]
    return {
      f: g.faze(g.raskorak(g.stoj({ nagib: 5, spust: 0.03 })), { n: [0.52, -1, -0.14], p: [0.6, -1, 0.14], dlan: [-0.5, 0, 0.9], rame: [-2, -10] }, { n: [0.0, -0.1, 1], p: [-0.4, 0.34, 1], dlan: [-0.7, 0.75, -0.2], rame: [3, 10] }),
      o: [...g.sajla(kotur, { ruka: 'L' }), ...g.sajla([-kotur[0], kotur[1], kotur[2]], { ruka: 'D' }), ...g.rucke()], nacin: { tempo: [0.4, 1.3, 0.4, 1.9], red: { rame: 0.6 } }, ugao: 24,
    }
  },
  'Pec Deck': () => lepeza(), Butterfly: () => lepeza(),
  Pushups: () => sklek(0.29, [0.75, 0.5, -1]),
  'Push-Up Wide': () => sklek(0.4, [1, 0.5, -0.5]),
  'Push-Ups - Close Triceps Position': () => sklek(0.15, [0.4, 0.5, -1]),
  'Incline Push-Up': () => sklek(0.29, [0.75, 0.5, -1], 0.45),
  'Dips - Chest Version': () => propadanje(34),
  'Dips - Triceps Version': () => propadanje(9),
  'Parallel Bar Dip': () => propadanje(18),
  'Machine Chest Press': () => {
    const t = g.sed({ h: 0.48, nagib: -8, gl: [4, 0, 0] })
    const [x, y, z] = [0.42, 1.74, 0.3]
    const hvat = { dlan: [0, -1, 0.2] as V3, osa: X }
    return {
      f: g.faze(t, { ...hvat, s: [0.34, 0.97, 0.09], lakat: [1, -0.5, -0.4] }, { ...hvat, s: [0.25, 0.985, 0.525], lakat: [1, -0.5, 0] }), put: { osovina: [y, z] }, nacin: { oslonac: true, zastoj: 0.35, red: { rame: -0.5 } }, ugao: 48,
      o: [
        ...g.sediste(t), g.naslon(t), ...g.toranj(-0.66, 1.8), g.cev([x + 0.03, y, z], [-x - 0.03, y, z], 0.028), ...g.rucke(),
        ...STRANE.flatMap(([s, k]): Predmet[] => [
          { t: 'linija', od: { p: [k * x, y, z] }, do: { ruka: s, p: [0.07, 0, 0] }, r: 0.022 }, g.cev([k * 0.16, 1.78, -0.6], [k * 0.16, y, z], 0.026),
        ]),
      ],
    }
  },

  // ------------------------------------------------ ramena
  'Standing Military Press': () => ({
    f: g.faze([g.stoj({ nagib: -3, gl: [-8, 0, 0] }), g.stoj({ nagib: 1 })], { s: [0.25, 1.455, 0.15], lakat: [0.35, -1, 0.5], dlan: NAPRED, osa: X }, { s: [0.27, 2.085, -0.005], lakat: [1, -0.2, 0.3], dlan: NAPRED, osa: X }),
    o: [sipka()], put: { izboci: [0, 0, 0.055] }, nacin: { teret: { kg: 20 }, tempo: [0.5, 1.35, 0.3, 1.8], zastoj: 0.4, red: { trup: 0.6 }, napor: { trup: -2 } }, ugao: 42,
  }),
  'Standing Dumbbell Press': () => ({
    f: g.faze([g.stoj({ nagib: -2 }), g.stoj()], { s: [0.37, 1.47, 0.03], lakat: [0.55, -1, 0.15], dlan: NAPRED, osa: X }, { s: [0.2, 2.075, -0.02], lakat: [1, -0.3, 0.3], dlan: NAPRED, osa: X }),
    o: g.bucice(), put: { izboci: [0.03, 0, 0] }, nacin: { teret: { kg: 16 }, zastoj: 0.35, red: { rame: -0.4 }, napor: { trup: -2 } }, ugao: 34,
  }),
  'Dumbbell Shoulder Press': () => {
    const t = g.sed({ nagib: -7 })
    return { f: g.faze(t, { s: [0.37, 1.155, 0.02], lakat: [0.55, -1, 0.15], dlan: NAPRED, osa: X }, { s: [0.2, 1.765, -0.04], lakat: [1, -0.3, 0.3], dlan: NAPRED, osa: X }), o: [...g.sediste(t), g.naslon(t, { d: 0.7 }), ...g.bucice()], put: { izboci: [0.03, 0, 0] }, nacin: { oslonac: true, zastoj: 0.35, red: { rame: -0.4 } }, ugao: 34 }
  },
  'Seated Dumbbell Press': () => POTISCI['Dumbbell Shoulder Press'](),
  'Seated Barbell Military Press': () => {
    const t = g.sed({ nagib: -6, gl: [-4, 0, 0] })
    return {
      f: g.faze(t, { s: [0.27, 1.16, 0.17], lakat: [0.4, -1, 0.4], dlan: NAPRED, osa: X }, { s: [0.28, 1.755, -0.03], lakat: [1, -0.2, 0.3], dlan: NAPRED, osa: X }),
      o: [...g.sediste(t), g.naslon(t, { d: 0.66 }), sipka()], put: { izboci: [0, 0, 0.05] }, nacin: { oslonac: true, tempo: [0.5, 1.35, 0.3, 1.8], zastoj: 0.4, red: { rame: -0.4 } }, ugao: 40,
    }
  },
  'Arnold Dumbbell Press': () => {
    const t = g.sed({ nagib: -7 })
    return { f: g.faze(t, { s: [0.15, 1.1, 0.24], lakat: [0.2, -1.5, -0.15], dlan: [-0.3, 0, -1], osa: [1, 0.2, -0.3] }, { s: [0.2, 1.765, -0.04], lakat: [1, -0.3, 0.3], dlan: [-0.45, 0, 1], osa: [-1, 0, -0.45] }), o: [...g.sediste(t), g.naslon(t, { d: 0.7 }), ...g.bucice()], put: { izboci: [0.13, 0, 0.02] }, nacin: { oslonac: true, tempo: [0.45, 1.6, 0.3, 2], zastoj: 0.3, red: { rame: -0.4 } }, ugao: 34 }
  },
  'Dumbbell Lateral Raise': () => ({ f: g.faze(g.stoj({ nagib: 3 }), ...bocno), o: g.bucice(), nacin: { teret: { kg: 7 }, tempo: [0.4, 1.15, 0.3, 1.9], red: { podlaktica: -0.3 }, napor: { trup: -1 } }, ugao: 20 }),
  'Seated Side Lateral Raise': () => {
    const t = g.sed({ h: 0.48, nagib: 3 })
    return { f: g.faze(t, ...bocno), o: [...g.ravnaKlupa([0, -0.02], 0.9), ...g.bucice()], nacin: { tempo: [0.4, 1.15, 0.3, 1.9], red: { podlaktica: -0.3 } }, ugao: 24 }
  },
  'Reverse Pec Deck': () => lepeza(true),
  'Seated Bent-Over Rear Delt Raise': () => {
    const t = g.sed({ h: 0.5, nagib: 64, stopala: 0.38, gl: [-18, 0, 0] })
    return { f: g.faze(t, { n: [0.1, -1, 0.06], p: [0.0, -1, 0.14], dlan: [-1, 0, 0], rame: [0, 8] }, { n: [1, -0.04, 0.02], p: [0.94, -0.12, 0.2], dlan: [-0.1, -1, 0], lakat: [0, 0.6, -1], rame: [0, -10] }), o: [...g.ravnaKlupa([0, -0.28], 0.9, 0.3, 0.5), ...g.bucice()], nacin: { tempo: [0.4, 1.15, 0.35, 1.9], red: { rame: 0.8, podlaktica: -0.3 } }, ugao: 36 }
  },
  'Front Plate Raise': () => ({
    f: g.faze(g.stoj({ nagib: -1 }), { n: [0.03, -1, 0.2], p: [0.02, -1, 0.42], dlan: [-1, 0, 0], osa: [0, 0.5, 0.87] }, { n: [0.03, -0.04, 1], p: [0.02, 0.1, 1], dlan: [-1, 0, 0], osa: [0, 1, 0] }),
    o: [{ t: 'ploca', na: { ruke: true, preko: true }, r: 0.21 }], nacin: { teret: { kg: 7 }, tempo: [0.4, 1.25, 0.35, 1.9], napor: { trup: -1.5 } }, ugao: 48,
  }),
  'Front Dumbbell Raise': () => {
    // jedna ruka se diže dok se druga spušta
    const dole: Ruka = { n: [0.13, -1, 0.1], p: [0, -1, 0.2], dlan: [0, 0, -1] }
    const gore: Ruka = { n: [0.04, -0.02, 1], p: [-0.05, 0.05, 1], dlan: [0, -1, 0], lakat: [0.6, -1, 0] }
    return { f: g.faze(g.stoj({ nagib: -1 }), dole, gore).map((p, i) => ({ ...p, ruke: i ? { L: gore, D: dole } : { L: dole, D: gore } })) as g.Izvedba['f'], o: g.bucice(), nacin: { teret: { kg: 7 }, tempo: [0.35, 1.5, 0.35, 1.5] }, ugao: 42 }
  },

  // ------------------------------------------------ triceps
  'EZ-Bar Skullcrusher': () => {
    const r = (dole: number): Ruka => ({ n: [-0.04, 1, dole ? -0.3 : -0.16], p: dole ? [-0.05, -0.36, -1] : [-0.06, 1, -0.1], dlan: dole ? [0, 1, -0.3] : NAPRED, osa: X })
    return { f: g.faze(ravni, r(0), r(1)), spust: true, o: [...g.klupa(), sipka(0.14, true)], nacin: { oslonac: true, tempo: [0.5, 1.8, 0.2, 1.3], zastoj: 0.3, red: { nadlaktica: 0.4 } }, ugao: 66 }
  },
  'Cable Triceps Pushdown (Bar)': () => potiskivanje(1),
  'Reverse Grip Triceps Pushdown': () => potiskivanje(-1),
  'Standing Dumbbell Triceps Extension': () => {
    // nadlaktice stoje pored glave, bučica se spušta iza potiljka
    return {
      f: g.faze(g.stoj({ nagib: 1, gl: [4, 0, 0] }), { ...g.POD_TANJIROM, s: [0.045, 1.6, -0.27], lakat: [0.35, 1, 0.5], rame: [10, 0] }, { ...g.POD_TANJIROM, s: [0.045, 2.015, -0.05], lakat: [0.5, 0, 1], rame: [10, 0] }),
      o: [g.uspravnaBucica()], nacin: { teret: { kg: 7 }, tempo: [0.35, 1.2, 0.35, 1.9], red: { nadlaktica: -0.5 } }, ugao: 74,
    }
  },
  'Tricep Dumbbell Kickback': () => {
    const n: V3 = [0.14, -0.3, -1]
    return { f: g.faze(g.stoj({ nagib: 60, spust: 0.08, sir: 0.12, gl: [-26, 0, 0] }), { n, p: [0.02, -1, 0.12], dlan: [-1, 0, 0], rame: [0, -6] }, { n, p: [0.06, -0.24, -1], dlan: [-1, 0, 0], rame: [0, -6] }), o: g.bucice(), nacin: { teret: { kg: 4 }, tempo: [0.35, 1, 0.45, 1.6] }, ugao: 68 }
  },
  'Bench Dips': () => {
    // šake na ivici klupe iza leđa, pete na podu; kukovi se spuštaju tik uz klupu
    const t = (y: number, z: number): g.Telo => ({ kuk: [0, y, z], trup: [-2, 0, 0], kicma: [0, 0, 0], glava: [2, 0, 0], noge: g.oba({ s: [0.09, 0.145, 0.87], okret: 6, peta: -55, kol: [0.1, 1, 0.3] }) })
    const saka = { s: [0.21, 0.48, -0.13] as V3, dlan: [0, -1, 0] as V3, prst: [0.1, -0.3, 1] as V3, prsti: 0.1 }
    return { f: g.faze([t(0.492, 0.06), t(0.3, 0.085)], { ...saka, lakat: [0.4, 0, -1], rame: [-4, -4] }, { ...saka, lakat: [0.35, 0.3, -1], rame: [6, -10] }), spust: true, put: 'pravo', o: g.ravnaKlupa([0, -0.23], 0.3, 1.1), nacin: { oslonac: true, tempo: [0.4, 1.5, 0.2, 1.15], zastoj: 0.3 }, ugao: 60 }
  },
}
