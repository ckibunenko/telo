/** Vučenja: leđa, trapez i biceps. */
import type { Ruka, V3 } from '../figura/Kostur'
import * as g from './gradja'
import { sipka, V_RUCKA, veslacka } from './gradja'
import type { Mesto, Predmet } from './oprema'

const X: V3 = [1, 0, 0]
const NAZAD: V3 = [0, 0, -1]
const VRATILO = 2.3

/** visi na vratilu: [kukovi, nagib] */
export const visi = (y: number, z: number, nagib: number, o: { kic?: V3; gl?: V3; b?: V3; g?: V3 } = {}): g.Telo => ({
  kuk: [0, y, z], trup: [nagib, 0, 0], kicma: o.kic ?? [0, 0, 0], glava: o.gl ?? [0, 0, 0], noge: g.oba({ b: o.b ?? [0.01, -1, 0.06], g: o.g ?? [-0.03, -1, -0.34], kol: [0.1, 0, 1], sk: 28 }),
})
export const naVratilu = (w: number, lakat: V3, rame: [number, number], dlan: V3 = [0, 0, 1]): Ruka => ({ s: [w, VRATILO, 0.04], lakat, dlan, osa: X, rame })
export const vratilo = () => g.vratilo(VRATILO, 0.04)

const pregibSipka = (ez: boolean): g.Izvedba => ({
  f: g.faze(g.stoj(), { ...g.pregib(0, 'pod'), osa: X }, { ...g.pregib(1, 'pod'), osa: X }), o: [sipka(0.16, ez)],
  nacin: { teret: { kg: 13 }, tempo: [0.4, 1.25, 0.3, 2], zastoj: 0.35, red: { nadlaktica: -1.2 }, napor: { trup: -2 } }, ugao: 36,
})
/** jedna ruka se diže dok se druga spušta */
function naizmenicno(h: 'pod' | 'neut'): g.Izvedba {
  const [dole, gore] = [g.pregib(0, h), g.pregib(1, h)]
  const t = g.stoj()
  return { f: [{ ...t, ruke: { L: dole, D: gore } }, { ...t, ruke: { L: gore, D: dole } }], o: g.bucice(), nacin: { teret: { kg: 12 }, tempo: [0.3, 1.6, 0.3, 1.6], zastoj: 0.25 }, ugao: 32 }
}

export const VUCENJA: Record<string, () => g.Izvedba> = {
  Pullups: () => ({
    f: g.faze([visi(1.13, 0, 0, { gl: [-6, 0, 0] }), visi(1.67, -0.13, -14, { gl: [-4, 0, 0], b: [0.01, -1, 0.1], g: [-0.03, -1, -0.5] })], naVratilu(0.36, [1, 0, -0.2], [8, 0]), naVratilu(0.36, [1, -1, -0.15], [-8, -10])),
    o: vratilo(), put: 'pravo', nacin: { oslonac: true, tempo: [0.45, 1.35, 0.25, 2], zastoj: 0.35, red: { trup: 0.5, rame: 1.3 } }, ugao: 148,
  }),
  'Chin-Up': () => ({
    f: g.faze([visi(1.13, 0, 0, { gl: [-6, 0, 0] }), visi(1.68, -0.15, -12, { gl: [-4, 0, 0], b: [0.01, -1, 0.1], g: [-0.03, -1, -0.5] })], naVratilu(0.19, [0.12, -0.3, 1], [8, 0], NAZAD), naVratilu(0.19, [0.16, -1, 0.6], [-8, -8], NAZAD)),
    o: vratilo(), put: 'pravo', nacin: { oslonac: true, tempo: [0.45, 1.35, 0.25, 2], zastoj: 0.35, red: { trup: 0.5, rame: 1.3 } }, ugao: 40,
  }),
  'Bent Over Barbell Row': () => {
    const t = (nagib: number) => g.stoj({ nagib, spust: 0.1, sir: 0.13, gl: [-26, 0, 0] })
    const [a, b] = [t(58), t(54)]
    const [, y, z] = g.naTrupu(a, [0, 1.414, -0.03])
    const hvat = { dlan: NAZAD, osa: X }
    return { f: g.faze([a, b], { ...hvat, s: [0.27, y - 0.612, z + 0.03], lakat: [1, 0, -0.4], rame: [0, 10] }, { ...hvat, s: g.naTrupu(b, [0.27, 1.1, 0.145]), lakat: [0.55, 0.7, -0.75], rame: [-2, -14] }), o: [sipka(0.2)], put: 'pravo', nacin: { teret: { kg: 9 }, tempo: [0.35, 1.05, 0.25, 1.6], red: { rame: 1.1, trup: 0.5 }, napor: { trup: -2 } }, ugao: 58 }
  },
  'One-Arm Dumbbell Row': () => {
    // desno koleno i desna šaka na klupi, leva ruka vuče
    const t = (okret: number): g.Telo => ({
      kuk: [0, 0.845, -0.3], trup: [73, 0, okret], kicma: [0, 0, 0], glava: [-22, 0, 0],
      noge: { L: { s: [0.25, 0.018, -0.16], okret: 12, kol: [0.15, 0, 1] }, D: { b: [0.05, -0.8, 0.5], g: [0.02, -0.07, -1], kol: [0, 0.3, 1], sk: 52 } },
    })
    const oslonac: Ruka = { s: [0.2, 0.478, 0.26], lakat: [0.5, 0, -1], dlan: [0, -1, 0], prst: [0.1, 0, 1], prsti: -0.4, rame: [4, 4] }
    return {
      f: g.faze([t(0), t(0)], { n: [0.05, -1, 0.1], p: [0, -1, 0.06], dlan: [-1, 0, 0], rame: [0, 12] }, { n: [0.2, 0.22, -1], p: [0, -1, 0.1], dlan: [-1, 0, 0], rame: [-2, -14] }, oslonac),
      o: [...g.ravnaKlupa([-0.13, -0.1], 1.2), { t: 'bucica', na: { ruka: 'L' } }], jedna: true, nacin: { oslonac: true, tempo: [0.4, 1.1, 0.25, 1.8], red: { rame: 1.1 } }, ugao: 72,
    }
  },
  'Reverse Grip Bent-Over Rows': () => {
    const t = (nagib: number) => g.stoj({ nagib, spust: 0.1, sir: 0.13, gl: [-26, 0, 0] })
    const [a, b] = [t(54), t(50)]
    const [, y, z] = g.naTrupu(a, [0, 1.414, -0.03])
    const hvat = { dlan: [0, 0, 1] as V3, osa: X }
    return { f: g.faze([a, b], { ...hvat, s: [0.22, y - 0.62, z + 0.02], lakat: [0.7, 0, -1], rame: [0, 10] }, { ...hvat, s: g.naTrupu(b, [0.22, 1.05, 0.145]), lakat: [0.25, 0.3, -1], rame: [-4, -14] }), o: [sipka(0.2)], put: 'pravo', nacin: { teret: { kg: 9 }, tempo: [0.35, 1.05, 0.25, 1.6], red: { rame: 1.1, trup: 0.5 }, napor: { trup: -2 } }, ugao: 62 }
  },
  'T-Bar Row with Handle': () => {
    // šipka je jednim krajem na podu iza nogu, pa se ručka diže po luku oko tog kraja
    const osa: V3 = [0, 0.06, -1.05]
    const t = (nagib: number) => g.stoj({ nagib, spust: 0.13, sir: 0.2, prsti: 18, gl: [-24, 0, 0] })
    const [a, b] = [t(55), t(50)]
    const [, y, z] = g.naTrupu(a, [0, 1.414, -0.03])
    const [Y, Z] = [y - 0.6, z - 0.01]
    const [, cy, cz] = g.naTrupu(b, [0, 1.16, 0.2])
    const k = Math.hypot(Y - osa[1], Z - osa[2]) / Math.hypot(cy - osa[1], cz - osa[2])
    const hvat = { dlan: [-1, 0, 0] as V3, osa: [0, 0.3, 1] as V3 }
    const naSipci = (za: number): Mesto => ({ ruke: true, ka: osa, za, pom: [0, 0.035, 0] })
    return {
      f: g.faze([a, b], { ...hvat, s: [0.06, Y, Z], lakat: [1, 0, -0.5], rame: [0, 10] }, { ...hvat, s: [0.06, osa[1] + (cy - osa[1]) * k, osa[2] + (cz - osa[2]) * k], lakat: [0.5, 0.2, -1], rame: [-2, -14] }),
      o: [
        { t: 'linija', od: { p: osa }, do: naSipci(-0.44), r: 0.016 }, { t: 'linija', od: naSipci(-0.2), do: naSipci(-0.44), r: 0.024 }, ...[-0.27, -0.32].map((za): Predmet => ({ t: 'ploca', na: { ...naSipci(za), uzKa: true }, r: 0.17 })), ...V_RUCKA(),
        g.kutija([0, 0.03, osa[2] - 0.02], [0.3, 0.06, 0.2]), g.cev([0.06, 0.07, osa[2]], [-0.06, 0.07, osa[2]], 0.03),
      ],
      put: { osovina: [osa[1], osa[2]] }, nacin: { teret: { kg: 9 }, tempo: [0.35, 1.05, 0.25, 1.6], red: { rame: 1.1, trup: 0.5 }, napor: { trup: -2 } }, ugao: 64,
    }
  },
  'Inverted Row': () => {
    // visi ispod šipke, pete na podu; telo ostaje jedna prava i okreće se oko peta
    const t = (ugao: number, gl: number): g.Telo => {
      const a = (ugao * Math.PI) / 180
      const niz: V3 = [0.02, -Math.sin(a), Math.cos(a)]
      return { kuk: [0, 0.07 + 0.853 * Math.sin(a), 0.88 - 0.853 * Math.cos(a)], trup: [ugao - 90, 0, 0], kicma: [0, 0, 0], glava: [gl, 0, 0], noge: g.oba({ b: niz, g: niz, kol: [0.1, 1, 0.2], sk: 4 }) }
    }
    const hvat = { s: [0.29, 0.81, -0.2] as V3, dlan: [0, 0, 1] as V3, osa: X }
    return { f: g.faze([t(7.5, 8), t(28, 2)], { ...hvat, lakat: [1, -0.2, 0], rame: [0, 10] }, { ...hvat, lakat: [0.8, -1, 0.1], rame: [-2, -14] }), o: g.vratilo(0.81, -0.2, 0.66), put: 'pravo', nacin: { oslonac: true, tempo: [0.4, 1.15, 0.3, 1.8], zastoj: 0.3, red: { rame: 1.1 } }, ugao: 64 }
  },
  'Seated Cable Rows': () => {
    const [a, b] = [g.niskoVeslo(12), g.niskoVeslo(-6)]
    const hvat = { dlan: [-1, 0, 0] as V3, osa: [0, 1, 0] as V3 }
    return { f: g.faze([a, b], { ...hvat, s: [0.065, 0.8, 0.735], lakat: [0.6, -1, 0], rame: [0, 12] }, { ...hvat, s: g.naTrupu(b, [0.065, 1.12, 0.155]), lakat: [0.35, -0.35, -1], rame: [-2, -14] }), o: [...veslacka([0, 0.62, 1.5]), ...V_RUCKA()], put: 'pravo', nacin: { tempo: [0.45, 1.2, 0.35, 1.9], red: { trup: 0.7, rame: 1.1 } }, ugao: 112 }
  },
  'Lat Pulldown': () => ({ f: g.faze(g.uLatu, g.vuci(0, 0.375, 'nad'), g.vuci(1, 0.375, 'nad')), o: [...g.latMasina(), g.drska(1.15)], put: { izboci: [0, 0, 0.028] }, nacin: { tempo: [0.45, 1.25, 0.3, 2], red: { trup: 0.8, rame: 1.4 } }, ugao: 140 }),
  'One Arm Lat Pulldown': () => {
    const r = (dole: number): Ruka => ({ prema: 'grudi', s: dole ? [0.21, 1.42, 0.14] : [0.19, 2.07, 0.06], lakat: dole ? [0.35, -1, -0.1] : [0.5, 0, 1], dlan: [-1, 0, 0], osa: [0, dole ? -0.27 : 0, 1], rame: dole ? [-8, -8] : [10, 0] })
    return { f: g.faze(g.uLatu, r(0), r(1), g.NA_BUTINI), o: [...g.latMasina({ ruka: 'L' }), g.rucka('L')], jedna: true, put: { izboci: [0.03, 0, 0.03] }, nacin: { tempo: [0.45, 1.25, 0.3, 2], red: { trup: 0.8, rame: 1.4 } }, ugao: 128 }
  },
  'Underhand Cable Pulldowns': () => {
    const r = (dole: number): Ruka => ({ prema: 'grudi', s: dole ? [0.19, 1.37, 0.18] : [0.19, 2.105, 0.05], lakat: dole ? [0.14, -1, 0.05] : [0.05, -0.3, 1], dlan: [0, 0, -1], osa: X, rame: dole ? [-8, -8] : [8, 0] })
    return { f: g.faze(g.uLatu, r(0), r(1)), o: [...g.latMasina(), g.drska(0.72)], put: { izboci: [0, 0, 0.04] }, nacin: { tempo: [0.45, 1.25, 0.3, 2], red: { trup: 0.8, rame: 1.4 } }, ugao: 130 }
  },
  'Straight-Arm Pulldown': () => {
    const r = (dole: number): Ruka => ({ n: dole ? [0.08, -1, 0.1] : [0.05, 0.42, 1], p: dole ? [0, -1, 0.26] : [0, 0.5, 1], dlan: dole ? [0, 0, -1] : [0, -1, 0.5], osa: X, lakat: [1, 0, -0.3], rame: dole ? [-6, -6] : [6, 6] })
    return { f: g.faze([g.stoj({ nagib: 22, spust: 0.05, gl: [-14, 0, 0] }), g.stoj({ nagib: 15, spust: 0.05 })], r(0), r(1)), o: [...g.sajla([0, 2.12, 1.0], g.RUKE), g.drska(0.62)], nacin: { teret: { kg: 7, od: [0, 2.12, 1.0] }, tempo: [0.4, 1.3, 0.4, 2], red: { trup: 0.5, rame: 0.8 } }, ugao: 76 }
  },
  'Cable Shrugs': () => {
    const r = (gore: number): Ruka => ({ n: [0.13, -1, 0.1], p: [0.06, -1, 0.2], dlan: NAZAD, osa: X, rame: [gore ? 21 : -5, 0] })
    return { f: g.faze(g.stoj({ nagib: 1 }), r(0), r(1)), o: [...g.sajla([0, 0.16, 0.62], g.RUKE), g.drska(0.72)], nacin: { teret: { kg: 20, od: [0, 0.16, 0.62] }, tempo: [0.4, 0.8, 0.5, 1.35], zastoj: 0 }, ugao: 142 }
  },

  // ------------------------------------------------ biceps
  'Barbell Curl': () => pregibSipka(false),
  'EZ-Bar Curl': () => pregibSipka(true),
  'Dumbbell Alternate Bicep Curl': () => naizmenicno('pod'),
  'Alternate Hammer Curl': () => naizmenicno('neut'),
  'Seated Dumbbell Curl': () => {
    const t = g.sed({ h: 0.48, nagib: 1 })
    return { f: g.faze(t, g.pregib(0, 'pod'), g.pregib(1, 'pod')), o: [...g.ravnaKlupa([0, -0.02], 0.9), ...g.bucice()], nacin: { tempo: [0.4, 1.2, 0.3, 1.95], zastoj: 0.35, red: { nadlaktica: -1.2 } }, ugao: 36 }
  },
  'Preacher Curl': () => {
    // nadlaktice leže na kosom jastuku
    const t = g.sed({ h: 0.5, nagib: 14, gl: [6, 0, 0] })
    const kosina: V3 = [0, -0.64, 0.77]
    const r = (gore: number): Ruka => ({ n: [0.02, kosina[1], kosina[2]], p: gore ? [-0.05, 0.98, -0.02] : [-0.02, -0.5, 0.86], dlan: gore ? [0, 0, -1] : [0, 0.86, 0.5], osa: X, rame: [3, 10] })
    return {
      f: g.faze(t, r(0), r(1)), nacin: { oslonac: true, tempo: [0.45, 1.3, 0.3, 2.1], zastoj: 0.35 }, ugao: 58,
      o: [...g.sediste(t, { d: 0.32, napred: 0.02 }), sipka(0.15), g.kutija([0, 0.825, 0.405], [0.56, 0.06, 0.38], 'jastuk', [0, 0.77, 0.64], 0.025), g.cev([0, 0.76, 0.42], [0, 0.05, 0.46], 0.032), g.kutija([0, 0.03, 0.2], [0.08, 0.06, 0.66]), g.kutija([0, 0.03, 0.5], [0.56, 0.06, 0.08])],
    }
  },
  'Reverse Barbell Curl': () => {
    const r = (gore: number): Ruka => ({ prema: 'grudi', n: [0.14, -1, 0.02 + gore * 0.1], p: gore ? [-0.02, 0.7, 0.72] : [0.07, -1, 0.18], dlan: gore ? [0, -0.7, 0.7] : NAZAD, osa: X })
    return { f: g.faze(g.stoj(), r(0), r(1)), o: [sipka(0.14)], nacin: { teret: { kg: 9 }, tempo: [0.4, 1.25, 0.3, 2], zastoj: 0.35, red: { nadlaktica: -1.2 }, napor: { trup: -2 } }, ugao: 36 }
  },
  'Standing Biceps Cable Curl': () => ({
    f: g.faze(g.stoj({ spust: 0.01 }), { ...g.pregib(0, 'pod'), p: [0.02, -1, 0.3], osa: X }, { ...g.pregib(1, 'pod'), osa: X }), o: [...g.sajla([0, 0.16, 0.86], g.RUKE), g.drska(0.56)],
    nacin: { teret: { kg: 6, od: [0, 0.16, 0.86] }, tempo: [0.4, 1.25, 0.35, 1.9], red: { nadlaktica: -1.2 }, napor: { trup: -1 } }, ugao: 52,
  }),
  'Concentration Curls': () => {
    // nadlaktica je oslonjena o unutrašnju stranu butine i miruje
    const t: g.Telo = { ...g.sed({ h: 0.46, nagib: 46, gl: [6, 0, 0] }), noge: g.oba({ s: [0.33, 0.018, 0.4], okret: 30, kol: [0.9, 0.5, 1] }) }
    const n: V3 = [0.1, -1, 0.02]
    return { f: g.faze(t, { n, p: [-0.12, -1, 0.14], dlan: [-0.3, 0, 1] }, { n, p: [-0.42, 0.56, 0.7], dlan: [0.25, 0.72, -0.62] }, { ...g.NA_BUTINI, s: [0.07, 0.53, 0.1], lakat: [1, 0.3, 0] }), o: [...g.ravnaKlupa([0, -0.26], 0.84, 0.3, 0.46), { t: 'bucica', na: { ruka: 'L' } }], jedna: true, nacin: { oslonac: true, tempo: [0.4, 1.2, 0.45, 2], zastoj: 0.3 }, ugao: 20 }
  },
}
